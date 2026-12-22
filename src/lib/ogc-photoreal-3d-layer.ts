/**
 * Photorealistic Satellite-Textured 3D Urban & Solar Array CustomLayer (MapLibre GL + Three.js)
 *
 * Renders true 3D volumetric buildings (never flat 2D pancakes and never untextured beige blocks):
 *  1. Stitches a 5×5 Zoom-19 Esri World Imagery satellite atlas (1280×1280 px, ~0.3m/px) and
 *     UV-projects real satellite roof imagery directly onto every 3D building's elevated roof top!
 *  2. Generates high-resolution procedural multi-story architectural facade textures (recessed
 *     glass windows, floor slab ledges every 3.3m, masonry/concrete tones, street-level AO) on all 3D walls.
 *  3. Auto-corrects off-nadir satellite roof parallax on the user's host building so the 3D building
 *     aligns 1:1 underneath the user's traced satellite roof section (zero detached skinny pillar, zero offset box).
 *  4. Mounts exact physical 3D monocrystalline solar modules (matching 2D computePanelLayout() 1:1)
 *     with 6×12 silicon cell matrix, brushed aluminum frames, tilted steel legs, and roof contact shadows
 *     directly on top of the 3D satellite-textured host building roof (no ugly gray pad or red cartoon border!).
 */
import * as maplibregl from "maplibre-gl";
import type { CustomLayerInterface, Map as MapLibreMap } from "maplibre-gl";
import * as THREE from "three";
import { computePanelLayout } from "@/lib/panel-layout";
import type { City3DRenderMode } from "@/lib/ogc-city-3d-style";

export interface PhotorealBuildingSpec {
  /** Closed CCW exterior ring [lng, lat][] at final rendered position */
  ring: number[][];
  /** Optional interior courtyard holes [lng, lat][][] so hollow courtyard buildings preserve open 3D courtyards! */
  holes?: number[][][];
  /** Shift [dLng, dLat] applied from ground footprint to align with satellite roof */
  uvShiftLngLat?: [number, number];
  baseH: number;
  topH: number;
  seed: number;
  isHost: boolean;
}

export interface PhotorealSolarTrace {
  sections: Array<Array<{ lat: number; lng: number }>>;
  exclusions: Array<Array<{ lat: number; lng: number }>>;
  panelTiltDeg: number;
  boundarySetbackM: number;
  maintenanceWalkways: boolean;
  panelType: "compact" | "premium";
  alignment: "roof" | "south";
  orientation: "portrait" | "landscape" | "auto";
}

const ZOOM_19_TILES = 524288; // 2^19
const ATLAS_GRID = 7; // 7×7 tiles = 1792×1792 px (~530m × 530m high-res neighborhood)
const TILE_PX = 256;

function pointInLatLngPoly(lat: number, lng: number, poly: Array<{ lat: number; lng: number }>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].lng, yi = poly[i].lat;
    const xj = poly[j].lng, yj = poly[j].lat;
    const hit = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

/** High-resolution 512×1024 monocrystalline half-cut PV module texture */
function createMonocrystallinePVTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 256, 512);
    g.addColorStop(0, "#091d3a");
    g.addColorStop(0.45, "#0d2b54");
    g.addColorStop(0.55, "#07172e");
    g.addColorStop(1, "#103363");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle diagonal anti-reflective glass sheen
    const sheen = ctx.createLinearGradient(0, 0, 256, 220);
    sheen.addColorStop(0, "rgba(185, 220, 255, 0.16)");
    sheen.addColorStop(0.5, "rgba(185, 220, 255, 0.03)");
    sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 256, 512);

    const cols = 6;
    const rows = 12;
    const cw = 256 / cols;
    const rh = 512 / rows;

    // Cell grid lines
    ctx.strokeStyle = "rgba(175, 205, 238, 0.34)";
    ctx.lineWidth = 1.4;
    for (let i = 1; i < cols; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cw, 0);
      ctx.lineTo(i * cw, 512);
      ctx.stroke();
    }
    for (let j = 1; j < rows; j++) {
      ctx.beginPath();
      ctx.moveTo(0, j * rh);
      ctx.lineTo(256, j * rh);
      ctx.stroke();
    }
    // Center half-cut busbar divider
    ctx.strokeStyle = "rgba(210, 228, 248, 0.52)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 256);
    ctx.lineTo(256, 256);
    ctx.stroke();

    // Fine vertical multi-busbar (MBB) silver filaments inside each cell column
    ctx.strokeStyle = "rgba(200, 220, 245, 0.14)";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < cols; i++) {
      for (const frac of [0.25, 0.5, 0.75]) {
        const x = (i + frac) * cw;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }
    }

    // Monocrystalline chamfered diamond backsheet corners
    ctx.fillStyle = "rgba(215, 230, 248, 0.42)";
    for (let i = 1; i < cols; i++) {
      for (let j = 1; j < rows; j++) {
        const cx = i * cw;
        const cy = j * rh;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 2.3);
        ctx.lineTo(cx + 2.3, cy);
        ctx.lineTo(cx, cy + 2.3);
        ctx.lineTo(cx - 2.3, cy);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Procedural multi-story architectural facade texture (1 tile = 1 bay × 1 story = 3.6m wide × 3.3m high)
 * Gives 3D walls realistic recessed windows, concrete floor slabs, balcony mullions, and shadow depth!
 */
function createArchitecturalFacadeTexture(variant: number, isHeatmap: boolean): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    if (isHeatmap) {
      const palettes = [
        ["#f59e0b", "#d97706", "#7c2d12"],
        ["#fbbf24", "#d97706", "#92400e"],
        ["#ea580c", "#c2410c", "#6c1e0a"],
      ];
      const [wall, slab, win] = palettes[variant % palettes.length];
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = slab;
      ctx.fillRect(0, 0, 128, 14);
      ctx.fillStyle = win;
      ctx.fillRect(18, 28, 38, 72);
      ctx.fillRect(72, 28, 38, 72);
    } else {
      const styles = [
        // 0: Warm Indian sandstone / cream apartment facade with recessed dark-tinted windows & balcony rail
        { wall: "#dfd6c7", slab: "#c2b6a3", reveal: "#a99c89", winTop: "#243242", winBot: "#37495c", frame: "#ede6da" },
        // 1: Crisp modern architectural concrete & slate glass commercial/residential tower
        { wall: "#d4d0c8", slab: "#b5afa4", reveal: "#9c958a", winTop: "#1f2e3d", winBot: "#334a5e", frame: "#e6e2da" },
        // 2: Heritage warm terracotta-sandstone plaster
        { wall: "#d6bea7", slab: "#ba9f86", reveal: "#9e836b", winTop: "#262f38", winBot: "#3a4652", frame: "#e8d7c5" },
        // 3: Contemporary glass-and-spandrel curtain wall for taller towers
        { wall: "#9aa9b8", slab: "#738394", reveal: "#5a6978", winTop: "#1d3044", winBot: "#35506b", frame: "#bcc8d4" },
      ];
      const st = styles[variant % styles.length];

      // Wall plaster body
      ctx.fillStyle = st.wall;
      ctx.fillRect(0, 0, 128, 128);

      // Subtle weathered architectural micro-grain
      ctx.fillStyle = "rgba(0,0,0,0.025)";
      for (let y = 14; y < 128; y += 8) {
        ctx.fillRect(0, y, 128, 2);
      }

      // Horizontal floor slab cornice + drop shadow under slab
      ctx.fillStyle = st.slab;
      ctx.fillRect(0, 0, 128, 13);
      ctx.fillStyle = "rgba(20, 16, 12, 0.16)";
      ctx.fillRect(0, 13, 128, 4);

      // Two recessed window bays per 3.6m horizontal repeat
      const bays = variant % 4 === 3 ? [[10, 22, 48, 88], [70, 22, 48, 88]] : [[16, 26, 40, 68], [72, 26, 40, 68]];
      for (const [wx, wy, ww, wh] of bays) {
        // Recessed masonry shadow frame
        ctx.fillStyle = st.reveal;
        ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

        // Window glass gradient
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        wg.addColorStop(0, st.winTop);
        wg.addColorStop(0.65, st.winBot);
        wg.addColorStop(1, "#1a232e");
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, ww, wh);

        // Subtle sky reflection band on upper glass
        ctx.fillStyle = "rgba(215, 232, 248, 0.15)";
        ctx.fillRect(wx + 2, wy + 2, ww - 4, Math.round(wh * 0.24));

        // Crisp mullion / casement divider & sill
        ctx.fillStyle = st.frame;
        ctx.fillRect(wx + Math.floor(ww / 2) - 1, wy, 2, wh);
        ctx.fillRect(wx - 3, wy + wh, ww + 6, 4);
      }

      // Subtle balcony / spandrel shadow line near floor base
      ctx.fillStyle = "rgba(23, 20, 15, 0.08)";
      ctx.fillRect(0, 114, 128, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export interface Photoreal3DLayerController {
  layer: CustomLayerInterface;
  updateScene: (buildings: PhotorealBuildingSpec[], trace: PhotorealSolarTrace | undefined, mode: City3DRenderMode) => void;
  dispose: () => void;
}

export function createOgcPhotoreal3DLayer(
  mlMap: MapLibreMap,
  originLng: number,
  originLat: number
): Photoreal3DLayerController {
  const mercOrigin = maplibregl.MercatorCoordinate.fromLngLat([originLng, originLat], 0);
  const meterScale = mercOrigin.meterInMercatorCoordinateUnits();

  // Anchor 5×5 Zoom-19 Esri World Imagery satellite atlas around (originLng, originLat)
  const centerTileX = Math.floor(mercOrigin.x * ZOOM_19_TILES);
  const centerTileY = Math.floor(mercOrigin.y * ZOOM_19_TILES);
  const half = Math.floor(ATLAS_GRID / 2);
  const minTileX = centerTileX - half;
  const minTileY = centerTileY - half;

  const atlasCanvas = document.createElement("canvas");
  atlasCanvas.width = ATLAS_GRID * TILE_PX;
  atlasCanvas.height = ATLAS_GRID * TILE_PX;
  const atlasCtx = atlasCanvas.getContext("2d");
  if (atlasCtx) {
    // Neutral weathered concrete fallback before satellite tiles stream in
    atlasCtx.fillStyle = "#8d867c";
    atlasCtx.fillRect(0, 0, atlasCanvas.width, atlasCanvas.height);
  }

  const satelliteAtlasTex = new THREE.CanvasTexture(atlasCanvas);
  satelliteAtlasTex.colorSpace = THREE.SRGBColorSpace;
  satelliteAtlasTex.wrapS = THREE.ClampToEdgeWrapping;
  satelliteAtlasTex.wrapT = THREE.ClampToEdgeWrapping;
  satelliteAtlasTex.anisotropy = 8;

  let disposed = false;

  // Stream all 25 Zoom-19 satellite tiles into the GPU roof texture atlas!
  for (let dy = 0; dy < ATLAS_GRID; dy++) {
    for (let dx = 0; dx < ATLAS_GRID; dx++) {
      const tx = minTileX + dx;
      const ty = minTileY + dy;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        if (disposed || !atlasCtx) return;
        atlasCtx.drawImage(img, dx * TILE_PX, dy * TILE_PX, TILE_PX, TILE_PX);
        satelliteAtlasTex.needsUpdate = true;
        mlMap.triggerRepaint();
      };
      img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/${ty}/${tx}`;
    }
  }

  const camera = new THREE.Camera();
  const scene = new THREE.Scene();
  let renderer: THREE.WebGLRenderer | null = null;

  // Realistic bright daylight illumination (overhead sun so horizontal satellite roofs & angled solar modules are brilliantly lit!)
  const ambient = new THREE.AmbientLight(0xffffff, 0.78);
  scene.add(ambient);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb8ad9e, 1.35);
  hemi.position.set(0, 200, 0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff7e8, 1.65);
  sun.position.set(70, 210, 85);
  scene.add(sun);
  const bounce = new THREE.DirectionalLight(0xd8e8fa, 0.68);
  bounce.position.set(-75, 120, -70);
  scene.add(bounce);

  const buildingsGroup = new THREE.Group();
  const solarGroup = new THREE.Group();
  scene.add(buildingsGroup);
  scene.add(solarGroup);

  // Reusable shared materials & textures
  const pvTex = createMonocrystallinePVTexture();
  const facadeTexturesNormal = [0, 1, 2, 3].map((v) => createArchitecturalFacadeTexture(v, false));
  const facadeTexturesHeatmap = [0, 1, 2].map((v) => createArchitecturalFacadeTexture(v, true));

  const facadeMaterialsNormal = facadeTexturesNormal.map(
    (map) =>
      new THREE.MeshLambertMaterial({
        map,
        side: THREE.DoubleSide,
      })
  );
  const facadeMaterialsHeatmap = facadeTexturesHeatmap.map(
    (map) =>
      new THREE.MeshLambertMaterial({
        map,
        side: THREE.DoubleSide,
      })
  );

  const satelliteRoofMat = new THREE.MeshLambertMaterial({
    map: satelliteAtlasTex,
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveMap: satelliteAtlasTex,
    emissiveIntensity: 0.24,
    side: THREE.DoubleSide,
  });
  const vectorRoofMat = new THREE.MeshLambertMaterial({
    color: 0xcdc5b8,
    side: THREE.DoubleSide,
  });
  const heatmapRoofMat = new THREE.MeshLambertMaterial({
    color: 0xfbb02d,
    emissive: 0xd97706,
    emissiveIntensity: 0.22,
    side: THREE.DoubleSide,
  });
  const parapetMatNormal = new THREE.MeshLambertMaterial({
    color: 0xd8cfc1,
    side: THREE.DoubleSide,
  });
  const parapetMatHeatmap = new THREE.MeshLambertMaterial({
    color: 0xf59e0b,
    side: THREE.DoubleSide,
  });

  // MeshPhongMaterial for PV modules (physically crisp specular sun highlight without requiring an HDRI envMap!)
  const pvGlassMat = new THREE.MeshPhongMaterial({
    map: pvTex,
    color: 0xffffff,
    emissive: 0x0b2548,
    emissiveIntensity: 0.32,
    specular: 0x9ec5f8,
    shininess: 75,
    side: THREE.DoubleSide,
  });
  const pvFrameMat = new THREE.MeshPhongMaterial({
    color: 0xe6edf5,
    specular: 0xffffff,
    shininess: 90,
    side: THREE.DoubleSide,
  });
  const pvRackLegMat = new THREE.MeshLambertMaterial({
    color: 0x526071,
    side: THREE.DoubleSide,
  });
  const pvShadowMat = new THREE.MeshBasicMaterial({
    color: 0x0b0f17,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  /** Convert [lng, lat] to exact Three.js local meters [eastX, southZ] matching MapLibre's WebMercator projection */
  const lngLatToLocalXZ = (lng: number, lat: number): [number, number] => {
    const m = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
    return [(m.x - mercOrigin.x) / meterScale, (m.y - mercOrigin.y) / meterScale];
  };

  /** Convert [lng, lat] to [u, v] in our 5×5 Zoom-19 satellite texture atlas */
  const lngLatToAtlasUV = (lng: number, lat: number): [number, number] => {
    const m = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
    const txf = m.x * ZOOM_19_TILES;
    const tyf = m.y * ZOOM_19_TILES;
    const u = Math.max(0.001, Math.min(0.999, (txf - minTileX) / ATLAS_GRID));
    const v = Math.max(0.001, Math.min(0.999, 1.0 - (tyf - minTileY) / ATLAS_GRID));
    return [u, v];
  };

  const clearGroupGeometries = (grp: THREE.Group) => {
    while (grp.children.length > 0) {
      const child = grp.children.pop() as THREE.Mesh;
      child.geometry?.dispose?.();
    }
  };

  let lastBuildKey = "";

  const updateScene = (
    buildings: PhotorealBuildingSpec[],
    trace: PhotorealSolarTrace | undefined,
    mode: City3DRenderMode
  ) => {
    if (disposed) return;

    const traceSig = trace
      ? `${trace.sections.length}:${trace.panelTiltDeg}:${trace.boundarySetbackM}:${trace.maintenanceWalkways}:${trace.panelType}:${trace.alignment}:${trace.orientation}:${JSON.stringify(trace.sections[0]?.[0] ?? null)}`
      : "no-trace";
    const key = `${buildings.length}:${buildings[0]?.topH ?? 0}:${mode}:${traceSig}`;
    if (key === lastBuildKey) return;
    lastBuildKey = key;

    clearGroupGeometries(buildingsGroup);
    clearGroupGeometries(solarGroup);

    const isHeatmap = mode === "solar-heatmap";
    const isVector = mode === "architectural";
    const facadeMats = isHeatmap ? facadeMaterialsHeatmap : facadeMaterialsNormal;
    const parapetMat = isHeatmap ? parapetMatHeatmap : parapetMatNormal;
    const roofMat = isHeatmap ? heatmapRoofMat : isVector ? vectorRoofMat : satelliteRoofMat;

    // 1. Build 3D Satellite-Textured Roofs + Multi-Story Window Facades + Parapet Rims
    const wallBuckets: Array<{ pos: number[]; norm: number[]; uv: number[] }> = facadeMats.map(() => ({
      pos: [],
      norm: [],
      uv: [],
    }));
    const roofPos: number[] = [];
    const roofNorm: number[] = [];
    const roofUV: number[] = [];

    const parapetPos: number[] = [];
    const parapetNorm: number[] = [];

    const pushQuad = (
      posArr: number[],
      normArr: number[],
      uvArr: number[] | null,
      p0: [number, number, number],
      p1: [number, number, number],
      p2: [number, number, number],
      p3: [number, number, number],
      nx: number,
      ny: number,
      nz: number,
      u0 = 0,
      v0 = 0,
      u1 = 1,
      v1 = 1
    ) => {
      // Tri 1: p0, p1, p2 | Tri 2: p0, p2, p3
      posArr.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
      for (let k = 0; k < 6; k++) normArr.push(nx, ny, nz);
      if (uvArr) {
        uvArr.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
      }
    };

    const hostHeights: number[] = [];

    for (const b of buildings) {
      const ring = b.ring;
      if (!ring || ring.length < 4) continue;
      const n = ring.length - 1;
      const xzPts: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        xzPts.push(lngLatToLocalXZ(ring[i][0], ring[i][1]));
      }

      const bH = Math.max(0, b.baseH);
      const tH = Math.max(bH + 2.6, b.topH);
      if (b.isHost) hostHeights.push(tH);

      const styleIdx = b.topH >= 38 && !isHeatmap ? 3 : b.seed % facadeMats.length;
      const bucket = wallBuckets[styleIdx % wallBuckets.length];
      const storyRepeats = Math.max(1, Math.round((tH - bH) / 3.3));

      // Vertical architectural window walls around polygon perimeter
      for (let i = 0; i < n; i++) {
        const [x0, z0] = xzPts[i];
        const [x1, z1] = xzPts[(i + 1) % n];
        const dx = x1 - x0;
        const dz = z1 - z0;
        const edgeLen = Math.hypot(dx, dz);
        if (edgeLen < 0.25) continue;
        const nx = dz / edgeLen;
        const nz = -dx / edgeLen;
        const bayRepeats = Math.max(1, Math.round(edgeLen / 3.6));

        pushQuad(
          bucket.pos,
          bucket.norm,
          bucket.uv,
          [x0, bH, z0],
          [x1, bH, z1],
          [x1, tH, z1],
          [x0, tH, z0],
          nx,
          0,
          nz,
          0,
          0,
          bayRepeats,
          storyRepeats
        );

        // Low 0.38m concrete roof parapet curb around flat building edges
        const pTop = tH + 0.38;
        const th = 0.22;
        const ix0 = x0 - nx * th;
        const iz0 = z0 - nz * th;
        const ix1 = x1 - nx * th;
        const iz1 = z1 - nz * th;
        // Outer parapet face
        pushQuad(parapetPos, parapetNorm, null, [x0, tH, z0], [x1, tH, z1], [x1, pTop, z1], [x0, pTop, z0], nx, 0, nz);
        // Inner parapet face
        pushQuad(parapetPos, parapetNorm, null, [ix1, tH, iz1], [ix0, tH, iz0], [ix0, pTop, iz0], [ix1, pTop, iz1], -nx, 0, -nz);
        // Top coping cap
        pushQuad(parapetPos, parapetNorm, null, [x0, pTop, z0], [x1, pTop, z1], [ix1, pTop, iz1], [ix0, pTop, iz0], 0, 1, 0);
      }

      // Triangulate horizontal roof cap at y = tH with exact satellite photo UVs (supporting interior courtyard holes)!
      const contour = xzPts.map(([x, z]) => new THREE.Vector2(x, z));
      const allVerticesLngLat: number[][] = ring.slice(0, n);
      const allVerticesXZ: [number, number][] = [...xzPts];
      const holeContours: THREE.Vector2[][] = [];

      if (b.holes && b.holes.length > 0) {
        for (const hRing of b.holes) {
          if (!hRing || hRing.length < 4) continue;
          const hn = hRing.length - 1;
          if (hn < 3) continue;
          const hVecs: THREE.Vector2[] = [];
          const hXZ: [number, number][] = [];
          for (let hi = 0; hi < hn; hi++) {
            const ptXZ = lngLatToLocalXZ(hRing[hi][0], hRing[hi][1]);
            hXZ.push(ptXZ);
            hVecs.push(new THREE.Vector2(ptXZ[0], ptXZ[1]));
            allVerticesLngLat.push(hRing[hi]);
            allVerticesXZ.push(ptXZ);
          }
          holeContours.push(hVecs);

          // Inner courtyard architectural window walls!
          for (let hi = 0; hi < hn; hi++) {
            const [hx0, hz0] = hXZ[hi];
            const [hx1, hz1] = hXZ[(hi + 1) % hn];
            const hdx = hx1 - hx0;
            const hdz = hz1 - hz0;
            const hLen = Math.hypot(hdx, hdz);
            if (hLen < 0.25) continue;
            const hnx = hdz / hLen;
            const hnz = -hdx / hLen;
            const hBays = Math.max(1, Math.round(hLen / 3.6));
            pushQuad(
              bucket.pos,
              bucket.norm,
              bucket.uv,
              [hx0, bH, hz0],
              [hx1, bH, hz1],
              [hx1, tH, hz1],
              [hx0, tH, hz0],
              hnx,
              0,
              hnz,
              0,
              0,
              hBays,
              storyRepeats
            );
          }
        }
      }

      if (contour.length >= 3) {
        const tris = THREE.ShapeUtils.triangulateShape(contour, holeContours);
        for (const [i0, i1, i2] of tris) {
          for (const idx of [i0, i1, i2]) {
            const ptXZ = allVerticesXZ[idx];
            const ptLL = allVerticesLngLat[idx];
            if (!ptXZ || !ptLL) continue;
            roofPos.push(ptXZ[0], tH, ptXZ[1]);
            roofNorm.push(0, 1, 0);
            const [u, v] = lngLatToAtlasUV(ptLL[0], ptLL[1]);
            roofUV.push(u, v);
          }
        }
      }
    }

    // Assemble batched Three.js meshes (only ~6 draw calls for the entire 3D neighborhood!)
    wallBuckets.forEach((bkt, idx) => {
      if (bkt.pos.length === 0) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(bkt.pos, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(bkt.norm, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(bkt.uv, 2));
      buildingsGroup.add(new THREE.Mesh(geo, facadeMats[idx]));
    });

    if (roofPos.length > 0) {
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute("position", new THREE.Float32BufferAttribute(roofPos, 3));
      rGeo.setAttribute("normal", new THREE.Float32BufferAttribute(roofNorm, 3));
      rGeo.setAttribute("uv", new THREE.Float32BufferAttribute(roofUV, 2));
      buildingsGroup.add(new THREE.Mesh(rGeo, roofMat));
    }

    if (parapetPos.length > 0) {
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.Float32BufferAttribute(parapetPos, 3));
      pGeo.setAttribute("normal", new THREE.Float32BufferAttribute(parapetNorm, 3));
      buildingsGroup.add(new THREE.Mesh(pGeo, parapetMat));
    }

    // 2. Mount Exact 2D-Matched Photorealistic 3D Solar Panels on Host Roof!
    if (trace && trace.sections.length > 0) {
      const baseRoofH = hostHeights.length > 0 ? Math.max(...hostHeights) : 12.5;
      const tiltRad = (Math.min(35, Math.max(5, trace.panelTiltDeg || 15)) * Math.PI) / 180;

      for (const sec of trace.sections) {
        if (!sec || sec.length < 3) continue;
        const layout = computePanelLayout(sec, {
          panelType: trace.panelType || "compact",
          alignment: trace.alignment || "roof",
          tiltDeg: trace.panelTiltDeg || 15,
          orientation: trace.orientation || "portrait",
          walkways: Boolean(trace.maintenanceWalkways),
          setbackM: trace.boundarySetbackM ?? 0.5,
        });

        for (const panel of layout.panels) {
          // Exact centroid & orientation from computePanelLayout corners ([lat, lng])
          const cLat = panel.corners.reduce((s, c) => s + c[0], 0) / 4;
          const cLng = panel.corners.reduce((s, c) => s + c[1], 0) / 4;
          const blockedByExclusion = (trace.exclusions ?? []).some(
            (zone) =>
              zone &&
              zone.length >= 3 &&
              (pointInLatLngPoly(cLat, cLng, zone) ||
                panel.corners.some(([plat, plng]) => pointInLatLngPoly(plat, plng, zone)))
          );
          if (blockedByExclusion) continue;

          const [px, pz] = lngLatToLocalXZ(cLng, cLat);

          // Edge 0->1 vector gives exact panel width axis in local (X, Z)
          const [x0, z0] = lngLatToLocalXZ(panel.corners[0][1], panel.corners[0][0]);
          const [x1, z1] = lngLatToLocalXZ(panel.corners[1][1], panel.corners[1][0]);
          const [x3, z3] = lngLatToLocalXZ(panel.corners[3][1], panel.corners[3][0]);
          const wM = Math.max(0.8, Math.hypot(x1 - x0, z1 - z0) * 0.96);
          const flatDepthM = Math.max(0.8, Math.hypot(x3 - x0, z3 - z0) * 0.96);
          const cosTilt = Math.max(0.5, Math.cos(tiltRad));
          const hM = flatDepthM / cosTilt; // True inclined module length before tilt foreshortening!
          const yaw = -Math.atan2(z1 - z0, x1 - x0);

          const frontClearance = 0.22;
          const rise = hM * Math.sin(tiltRad);
          const centerElev = baseRoofH + frontClearance + rise * 0.5;

          const modulePivot = new THREE.Group();
          modulePivot.position.set(px, 0, pz);
          modulePivot.rotation.y = yaw;

          // Subtle soft contact shadow directly on the satellite-textured roof surface
          const shadowGeo = new THREE.PlaneGeometry(wM * 1.02, hM * Math.cos(tiltRad) * 1.02);
          const shadowMesh = new THREE.Mesh(shadowGeo, pvShadowMat);
          shadowMesh.rotation.x = -Math.PI / 2;
          shadowMesh.position.set(0.08, baseRoofH + 0.03, 0.08);
          modulePivot.add(shadowMesh);

          // Brushed anodized aluminum frame + dark monocrystalline silicon glass module
          const tiltedHead = new THREE.Group();
          tiltedHead.position.set(0, centerElev, 0);
          tiltedHead.rotation.x = tiltRad;

          const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(wM + 0.05, 0.042, hM + 0.05), pvFrameMat);
          tiltedHead.add(frameMesh);

          const glassMesh = new THREE.Mesh(new THREE.BoxGeometry(wM, 0.048, hM), pvGlassMat);
          glassMesh.position.y = 0.006;
          tiltedHead.add(glassMesh);
          modulePivot.add(tiltedHead);

          // Galvanized steel front & rear mounting legs
          const zOff = hM * Math.cos(tiltRad) * 0.34;
          const fLegH = frontClearance;
          const rLegH = frontClearance + rise * 0.84;
          for (const xSide of [-wM * 0.32, wM * 0.32]) {
            const fLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, fLegH, 0.05), pvRackLegMat);
            fLeg.position.set(xSide, baseRoofH + fLegH * 0.5, zOff);
            modulePivot.add(fLeg);

            const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, rLegH, 0.05), pvRackLegMat);
            rLeg.position.set(xSide, baseRoofH + rLegH * 0.5, -zOff);
            modulePivot.add(rLeg);
          }

          solarGroup.add(modulePivot);
        }
      }
    }

    mlMap.triggerRepaint();
  };

  const layer: CustomLayerInterface = {
    id: "ogc-photoreal-3d-urban-layer",
    type: "custom",
    renderingMode: "3d",
    onAdd(map, gl) {
      try {
        renderer = new THREE.WebGLRenderer({
          canvas: map.getCanvas(),
          context: gl,
          antialias: true,
        });
        renderer.autoClear = false;
      } catch {
        renderer = null;
      }
    },
    render(gl, args: any) {
      if (!renderer || disposed) return;
      const matrix = args?.defaultProjectionData?.mainMatrix ?? args;
      const rotX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
      const m = new THREE.Matrix4().fromArray(Array.from(matrix));
      const l = new THREE.Matrix4()
        .makeTranslation(mercOrigin.x, mercOrigin.y, mercOrigin.z)
        .scale(new THREE.Vector3(meterScale, -meterScale, meterScale))
        .multiply(rotX);

      camera.projectionMatrix = m.multiply(l);

      renderer.resetState();
      // Clear depth buffer so 3D textured buildings & solar racks depth-sort cleanly with full 24-bit precision
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      renderer.render(scene, camera);
      renderer.resetState();
    },
  };

  return {
    layer,
    updateScene,
    dispose() {
      disposed = true;
      clearGroupGeometries(buildingsGroup);
      clearGroupGeometries(solarGroup);
      satelliteAtlasTex.dispose();
      pvTex.dispose();
      facadeTexturesNormal.forEach((t) => t.dispose());
      facadeTexturesHeatmap.forEach((t) => t.dispose());
    },
  };
}
