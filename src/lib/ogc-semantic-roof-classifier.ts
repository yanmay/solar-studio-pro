/**
 * 2D-Imagery Semantic Land-Cover & Rooftop Structure Classifier (OGC 3D Tiles 1.1 / 22-025r4)
 *
 * Solves the root causes of 2D-to-3D satellite reconstruction errors:
 *  1. Off-Nadir Parallax Registration (`estimateRoofParallaxPixelShift`):
 *     Searches around each 3D building's ground footprint on the Zoom-19 satellite image to maximize
 *     actual rooftop concrete/membrane pixels and REJECT green trees (`ExG`) & dark street shadows (`L < 44`)
 *     — so adjacent green trees or brown dirt NEVER bleed onto 3D rooftops!
 *  2. Rooftop Surface Texture De-Contamination & Super-Resolution (`decontaminateAndSharpenRoofAtlas`):
 *     Purges any overhanging tree-canopy green, black street shadow, or brown compound sand/dirt inside
 *     every roof region and synthesizes crisp weathered concrete/tar-membrane expansion seams, drainage
 *     weathering, and aggregate grain (matching aerial photogrammetry rooftops).
 *  3. 2D-Driven 3D Rooftop Mechanical & Structural Sub-Feature Extraction (`extract3DRooftopStructures`):
 *     Scans the registered 2D rooftop pixels for raised equipment/penthouse islands and converts them into
 *     detailed 3D rooftop superstructures matching Google Photorealistic 3D Tiles close-up roofs:
 *       - Elevator/stairwell mechanical penthouses with metal louver vents & roof-access doors
 *       - Cylindrical industrial cooling-tower fan banks with radial fan blades & terracotta/steel cowlings
 *       - Packaged white HVAC chiller skids + raised galvanized steel ductwork conduits across the roof deck
 *       - Open structural steel maintenance pergolas / catwalk frames
 */

export type SemanticSurfaceClass =
  | "roof_concrete"
  | "roof_equipment"
  | "vegetation_canopy"
  | "bare_soil"
  | "paved_asphalt"
  | "deep_shadow";

export interface RooftopMechanicalFeature {
  kind: "penthouse" | "hvac_chiller" | "cooling_fan_bank" | "steel_pergola" | "duct_run";
  /** Local meters [x, z] on the building roof */
  x: number;
  z: number;
  wM: number;
  dM: number;
  hM: number;
  yawRad: number;
  wallColorHex: number;
}

/** Classify a single RGB pixel from Zoom-19 aerial/satellite imagery */
export function classifySatellitePixel(r: number, g: number, b: number): SemanticSurfaceClass {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const exG = 2 * g - r - b;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

  // 1. Deep ground/tree shadow (causes black borders on roofs when unshifted!)
  if (lum < 48) return "deep_shadow";

  // 2. Green tree canopy / foliage (NEVER valid on an unvegetated concrete/membrane roof!)
  if (exG >= 12 && g > r * 1.03 && g > b * 1.05) return "vegetation_canopy";

  // 3. Warm brown/tan bare soil / unpaved dirt compound (high red-to-blue warmth & medium saturation)
  if (r > g + 14 && g > b + 22 && sat > 0.22 && lum < 195) return "bare_soil";

  // 4. High-albedo raised rooftop equipment / white chiller / bright metal penthouse cap
  if (lum >= 188 && sat < 0.22) return "roof_equipment";

  // 5. Low-saturation concrete / tar / weathered membrane / asphalt
  if (sat < 0.22 && lum >= 70) return "roof_concrete";

  return lum < 85 ? "paved_asphalt" : "roof_concrete";
}

function pointInPoly2D(x: number, z: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    const hit = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function distToSegment2D(px: number, pz: number, x0: number, z0: number, x1: number, z1: number): number {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-6) return Math.hypot(px - x0, pz - z0);
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / len2));
  return Math.hypot(px - (x0 + t * dx), pz - (z0 + t * dz));
}

export function minDistToPolyEdge(px: number, pz: number, poly: [number, number][]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [x0, z0] = poly[i];
    const [x1, z1] = poly[(i + 1) % poly.length];
    const d = distToSegment2D(px, pz, x0, z0, x1, z1);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Find the optimal [duPx, dvPx] satellite image shift for a tall 3D building's roof so its UVs
 * lock onto the actual bright concrete roof in the off-nadir satellite photo instead of sampling
 * the dark shadow / green trees / brown dirt next to the building's ground footprint!
 */
export function estimateRoofParallaxPixelShift(params: {
  imgData: ImageData;
  xzPoly: [number, number][];
  buildingHeightM: number;
  localXZToAtlasPx: (x: number, z: number) => [number, number];
}): [number, number] {
  const { imgData, xzPoly, buildingHeightM, localXZToAtlasPx } = params;
  if (xzPoly.length < 3 || buildingHeightM < 5) return [0, 0];

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of xzPoly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  const samplePtsPx: [number, number][] = [];
  const steps = 5;
  for (let ix = 1; ix <= steps; ix++) {
    for (let iz = 1; iz <= steps; iz++) {
      const sx = minX + ((maxX - minX) * ix) / (steps + 1);
      const sz = minZ + ((maxZ - minZ) * iz) / (steps + 1);
      if (pointInPoly2D(sx, sz, xzPoly)) {
        samplePtsPx.push(localXZToAtlasPx(sx, sz));
      }
    }
  }
  if (samplePtsPx.length < 3) return [0, 0];

  const W = imgData.width;
  const H = imgData.height;
  const data = imgData.data;

  const maxShiftPx = Math.min(42, Math.max(8, Math.round(buildingHeightM * 0.95)));
  const stridePx = Math.max(3, Math.round(maxShiftPx / 4));

  let bestScore = -Infinity;
  let bestDx = 0;
  let bestDy = 0;

  for (let dy = -maxShiftPx; dy <= maxShiftPx; dy += stridePx) {
    for (let dx = -maxShiftPx; dx <= maxShiftPx; dx += stridePx) {
      let score = -Math.hypot(dx, dy) * 0.08;
      for (const [bx, by] of samplePtsPx) {
        const px = Math.round(bx + dx);
        const py = Math.round(by + dy);
        if (px < 1 || px >= W - 1 || py < 1 || py >= H - 1) {
          score -= 3;
          continue;
        }
        const idx = (py * W + px) * 4;
        const cls = classifySatellitePixel(data[idx], data[idx + 1], data[idx + 2]);
        if (cls === "roof_concrete" || cls === "roof_equipment") score += 4.0;
        else if (cls === "vegetation_canopy") score -= 9.5;
        else if (cls === "deep_shadow") score -= 7.5;
        else if (cls === "bare_soil") score -= 6.5;
        else score += 0.5;
      }
      if (score > bestScore) {
        bestScore = score;
        bestDx = dx;
        bestDy = dy;
      }
    }
  }

  return [bestDx, bestDy];
}

/**
 * Clean & super-resolve the satellite roof atlas in-place inside every mapped building roof polygon:
 *  - Purges 100% of green tree canopy, black ground shadows, and brown street sand/dirt from roof pixels!
 *  - Synthesizes crisp weathered architectural concrete / tar-membrane seam lines, drainage weathering,
 *    and aggregate micro-detail so close-up roofs look like high-res aerial photogrammetry (never blurry mud!).
 */
export function decontaminateAndSharpenRoofAtlas(params: {
  ctx: CanvasRenderingContext2D;
  buildingRoofPolysAtlasPx: Array<{ polyPx: [number, number][]; seed: number }>;
}): void {
  const { ctx, buildingRoofPolysAtlasPx } = params;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  if (W === 0 || H === 0 || buildingRoofPolysAtlasPx.length === 0) return;

  let imgData: ImageData;
  try {
    imgData = ctx.getImageData(0, 0, W, H);
  } catch {
    return;
  }
  const d = imgData.data;

  for (const { polyPx, seed } of buildingRoofPolysAtlasPx) {
    if (polyPx.length < 3) continue;
    let minX = W, maxX = 0, minY = H, maxY = 0;
    for (const [px, py] of polyPx) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    minX = Math.max(1, Math.floor(minX));
    maxX = Math.min(W - 2, Math.ceil(maxX));
    minY = Math.max(1, Math.floor(minY));
    maxY = Math.min(H - 2, Math.ceil(maxY));
    if (maxX <= minX || maxY <= minY) continue;

    // 1. Compute clean median concrete roof tone from valid neutral `roof_concrete` pixels inside this building
    let sumR = 0, sumG = 0, sumB = 0, validCnt = 0;
    for (let y = minY; y <= maxY; y += 2) {
      for (let x = minX; x <= maxX; x += 2) {
        if (!pointInPoly2D(x, y, polyPx)) continue;
        const i = (y * W + x) * 4;
        const cls = classifySatellitePixel(d[i], d[i + 1], d[i + 2]);
        if (cls === "roof_concrete") {
          sumR += d[i];
          sumG += d[i + 1];
          sumB += d[i + 2];
          validCnt++;
        }
      }
    }

    const fallbackPalettes: [number, number, number][] = [
      [144, 142, 138], // weathered concrete slab
      [126, 126, 124], // commercial tar & gravel membrane
      [156, 153, 147], // warm cementitious waterproofing
      [118, 121, 125], // industrial slate bitumen deck
    ];
    const fb = fallbackPalettes[seed % fallbackPalettes.length];
    const rawR = validCnt >= 12 ? Math.round(sumR / validCnt) : fb[0];
    const rawG = validCnt >= 12 ? Math.round(sumG / validCnt) : fb[1];
    const rawB = validCnt >= 12 ? Math.round(sumB / validCnt) : fb[2];

    // Enforce low architectural concrete chromaticity so sandy brown or greenish cast can NEVER taint a roof!
    const avgLum = Math.max(108, Math.min(168, Math.round(0.299 * rawR + 0.587 * rawG + 0.114 * rawB)));
    const cleanR = Math.round(rawR * 0.25 + avgLum * 0.75 + 2);
    const cleanG = Math.round(rawG * 0.25 + avgLum * 0.75);
    const cleanB = Math.round(rawB * 0.25 + avgLum * 0.75 - 2);

    // Dilate 2px beyond polyPx border so bilinear GPU texture filtering at roof edges never bleeds green/black pixels!
    const padMinX = Math.max(1, minX - 2);
    const padMaxX = Math.min(W - 2, maxX + 2);
    const padMinY = Math.max(1, minY - 2);
    const padMaxY = Math.min(H - 2, maxY + 2);

    for (let y = padMinY; y <= padMaxY; y++) {
      for (let x = padMinX; x <= padMaxX; x++) {
        const inside = pointInPoly2D(x, y, polyPx);
        if (!inside && minDistToPolyEdge(x, y, polyPx) > 2.2) continue;

        const i = (y * W + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const cls = classifySatellitePixel(r, g, b);

        // Crisp architectural roof membrane seams every 12px (~3.6m bay grid) + subtle drainage weathering
        const hash = (((x * 374761393) ^ (y * 668265263) ^ seed) >>> 0) % 100;
        const grain = ((hash % 15) - 7) * 1.1;
        const isMajorSeam = (x - minX) % 12 === 0 || (y - minY) % 12 === 0;
        const isPerimeterFlashing = inside && minDistToPolyEdge(x, y, polyPx) < 2.6;
        const seamDelta = isPerimeterFlashing ? -16 : isMajorSeam ? -10 : 0;

        if (cls === "vegetation_canopy" || cls === "deep_shadow" || cls === "bare_soil") {
          // 100% replace green trees, black shadows, and brown sand with crisp weathered concrete/membrane!
          d[i] = Math.max(62, Math.min(228, Math.round(cleanR + grain + seamDelta)));
          d[i + 1] = Math.max(62, Math.min(228, Math.round(cleanG + grain + seamDelta)));
          d[i + 2] = Math.max(62, Math.min(228, Math.round(cleanB + grain + seamDelta)));
        } else {
          // Keep real roof structural brightness variation from satellite photo while stripping muddy brown/green tint!
          const pLum = Math.max(76, Math.min(232, 0.299 * r + 0.587 * g + 0.114 * b));
          const nr = pLum * 0.62 + cleanR * 0.26 + r * 0.12 + grain * 0.7 + seamDelta * 0.85;
          const ng = pLum * 0.62 + cleanG * 0.26 + g * 0.12 + grain * 0.7 + seamDelta * 0.85;
          const nb = pLum * 0.62 + cleanB * 0.26 + b * 0.12 + grain * 0.7 + seamDelta * 0.85;
          d[i] = Math.max(60, Math.min(240, Math.round(nr)));
          d[i + 1] = Math.max(60, Math.min(240, Math.round(ng)));
          d[i + 2] = Math.max(60, Math.min(240, Math.round(nb)));
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Extract realistic 3D rooftop mechanical & architectural sub-structures (elevator/stairwell penthouses,
 * industrial cooling-tower fan banks, packaged HVAC chillers, steel maintenance pergolas, and conduit duct runs)
 * driven by bright equipment clusters on the 2D roof & building morphology — strictly avoiding the user's solar array!
 */
export function extract3DRooftopStructures(params: {
  xzPoly: [number, number][];
  buildingHeightM: number;
  areaM2: number;
  seed: number;
  isHost: boolean;
  solarKeepoutPolysXZ: [number, number][][];
  imgData: ImageData | null;
  localXZToShiftedAtlasPx: (x: number, z: number) => [number, number];
}): RooftopMechanicalFeature[] {
  const {
    xzPoly,
    buildingHeightM,
    areaM2,
    seed,
    isHost,
    solarKeepoutPolysXZ,
    imgData,
    localXZToShiftedAtlasPx,
  } = params;
  const out: RooftopMechanicalFeature[] = [];
  if (xzPoly.length < 3 || areaM2 < 95 || buildingHeightM < 7.5) return out;

  let bestEdgeLen = 0;
  let dominantYaw = 0;
  for (let i = 0; i < xzPoly.length; i++) {
    const [x0, z0] = xzPoly[i];
    const [x1, z1] = xzPoly[(i + 1) % xzPoly.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len > bestEdgeLen) {
      bestEdgeLen = len;
      dominantYaw = -Math.atan2(z1 - z0, x1 - x0);
    }
  }

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of xzPoly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  const hitsSolarOrOutside = (cx: number, cz: number, radiusM: number): boolean => {
    if (!pointInPoly2D(cx, cz, xzPoly)) return true;
    if (minDistToPolyEdge(cx, cz, xzPoly) < radiusM + 1.1) return true;
    for (const kp of solarKeepoutPolysXZ) {
      if (pointInPoly2D(cx, cz, kp) || minDistToPolyEdge(cx, cz, kp) < radiusM + 1.9) {
        return true;
      }
    }
    for (const existing of out) {
      const minSep = Math.max(existing.wM, existing.dM) * 0.55 + radiusM + 1.2;
      if (Math.hypot(existing.x - cx, existing.z - cz) < minSep) return true;
    }
    return false;
  };

  const candidates: Array<{ x: number; z: number; brightness: number }> = [];
  const stepM = Math.max(3.5, Math.min(7.5, Math.sqrt(areaM2) / 6));
  for (let gx = minX + 2.5; gx <= maxX - 2.5; gx += stepM) {
    for (let gz = minZ + 2.5; gz <= maxZ - 2.5; gz += stepM) {
      if (!pointInPoly2D(gx, gz, xzPoly) || minDistToPolyEdge(gx, gz, xzPoly) < 2.4) continue;
      let bright = ((seed ^ Math.round(gx * 17) ^ Math.round(gz * 31)) >>> 0) % 40;
      if (imgData) {
        const [px, py] = localXZToShiftedAtlasPx(gx, gz);
        const ix = Math.round(px);
        const iy = Math.round(py);
        if (ix >= 0 && ix < imgData.width && iy >= 0 && iy < imgData.height) {
          const k = (iy * imgData.width + ix) * 4;
          const r = imgData.data[k], g = imgData.data[k + 1], b = imgData.data[k + 2];
          const cls = classifySatellitePixel(r, g, b);
          if (cls === "roof_equipment") bright += 140;
          else if (cls === "roof_concrete") bright += Math.round((r + g + b) / 9);
        }
      }
      candidates.push({ x: gx, z: gz, brightness: bright });
    }
  }
  candidates.sort((a, b) => b.brightness - a.brightness);

  const penthouseColors = [0x8b8780, 0x9e988e, 0x767470, 0xa8a196];

  // 1. Primary Elevator / Stairwell Mechanical Penthouse (now ALSO placed on unblocked zones of the host building!)
  for (const c of candidates) {
    const pw = areaM2 > 600 ? 5.6 : 3.8;
    const pd = areaM2 > 600 ? 4.2 : 3.1;
    const ph = areaM2 > 600 ? 3.4 : 2.75;
    if (!hitsSolarOrOutside(c.x, c.z, Math.max(pw, pd) * 0.56)) {
      out.push({
        kind: "penthouse",
        x: c.x,
        z: c.z,
        wM: pw,
        dM: pd,
        hM: ph,
        yawRad: dominantYaw,
        wallColorHex: penthouseColors[seed % penthouseColors.length],
      });
      break;
    }
  }

  // 2. Industrial Cooling-Tower Fan Bank ONLY on tall/large commercial towers (area >= 680 m² and height >= 20m — never on small residential apartments!)
  if (areaM2 >= 680 && buildingHeightM >= 20) {
    for (const c of candidates) {
      const fw = areaM2 >= 800 ? 6.6 : 3.5;
      const fd = 3.5;
      if (!hitsSolarOrOutside(c.x, c.z, Math.max(fw, fd) * 0.56)) {
        out.push({
          kind: "cooling_fan_bank",
          x: c.x,
          z: c.z,
          wM: fw,
          dM: fd,
          hM: 1.55,
          yawRad: dominantYaw,
          wallColorHex: 0xb6604e, // weathered industrial oxide/terracotta cooling-fan cowling like reference image 4!
        });

        if (out.length >= 2) {
          const p0 = out[0];
          const mx = (p0.x + c.x) * 0.5;
          const mz = (p0.z + c.z) * 0.5;
          const span = Math.hypot(c.x - p0.x, c.z - p0.z);
          if (span > 3.5 && span < 26 && pointInPoly2D(mx, mz, xzPoly) && !hitsSolarOrOutside(mx, mz, 1.2)) {
            out.push({
              kind: "duct_run",
              x: mx,
              z: mz,
              wM: Math.max(1.5, span - 2.4),
              dM: 0.66,
              hM: 1.1,
              yawRad: -Math.atan2(c.z - p0.z, c.x - p0.x),
              wallColorHex: 0xc2c8ce,
            });
          }
        }
        break;
      }
    }
  }

  // 3. Packaged Rooftop HVAC Chiller Skids (weathered light-concrete/galvanized grey, 1 on medium roofs, 2 on large commercial roofs)
  const maxChillers = areaM2 >= 680 ? 2 : areaM2 >= 260 ? 1 : 0;
  let chillersPlaced = 0;
  for (const c of candidates) {
    if (chillersPlaced >= maxChillers) break;
    const cw = 2.1 + ((seed + chillersPlaced) % 2) * 0.55;
    const cd = 1.45;
    if (!hitsSolarOrOutside(c.x, c.z, 1.5)) {
      out.push({
        kind: "hvac_chiller",
        x: c.x,
        z: c.z,
        wM: cw,
        dM: cd,
        hM: 1.08,
        yawRad: dominantYaw + (chillersPlaced % 2 === 1 ? Math.PI * 0.5 : 0),
        wallColorHex: 0xc8ccd0,
      });
      chillersPlaced++;
    }
  }

  // 4. Open Structural Steel Maintenance Pergola Frame on larger towers (matching reference image 3!)
  if (areaM2 >= 500 && seed % 2 === 0) {
    for (const c of candidates) {
      if (!hitsSolarOrOutside(c.x, c.z, 3.1)) {
        out.push({
          kind: "steel_pergola",
          x: c.x,
          z: c.z,
          wM: 5.2,
          dM: 3.6,
          hM: 2.75,
          yawRad: dominantYaw,
          wallColorHex: 0x555c65,
        });
        break;
      }
    }
  }

  return out;
}
