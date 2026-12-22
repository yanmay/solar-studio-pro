import { describe, expect, it } from "vitest";
import {
  classifySatellitePixel,
  decontaminateAndSharpenRoofAtlas,
  extract3DRooftopStructures,
} from "@/lib/ogc-semantic-roof-classifier";

describe("2D-to-3D Semantic Roof & Landscape Classifier", () => {
  it("accurately classifies green tree foliage, brown sand/dirt, deep shadows, concrete roof, and bright HVAC equipment", () => {
    expect(classifySatellitePixel(38, 92, 40)).toBe("vegetation_canopy");
    expect(classifySatellitePixel(148, 108, 72)).toBe("bare_soil");
    expect(classifySatellitePixel(18, 22, 20)).toBe("deep_shadow");
    expect(classifySatellitePixel(142, 140, 136)).toBe("roof_concrete");
    expect(classifySatellitePixel(225, 228, 230)).toBe("roof_equipment");
  });

  it("purges green tree canopy and brown sand bleed from inside roof polygons in the GPU atlas", () => {
    const W = 40;
    const H = 40;
    const buf = new Uint8ClampedArray(W * H * 4);
    // Fill left half with green foliage bleed (35,105,38) and right half with brown dirt (155,110,70)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (x < 20) {
          buf[i] = 35;
          buf[i + 1] = 105;
          buf[i + 2] = 38;
        } else {
          buf[i] = 155;
          buf[i + 1] = 110;
          buf[i + 2] = 70;
        }
        buf[i + 3] = 255;
      }
    }
    const mockCtx = {
      canvas: { width: W, height: H },
      getImageData: () => ({ data: buf, width: W, height: H }),
      putImageData: () => {},
    } as unknown as CanvasRenderingContext2D;

    const roofPoly: [number, number][] = [
      [5, 5],
      [35, 5],
      [35, 35],
      [5, 35],
    ];
    decontaminateAndSharpenRoofAtlas({
      ctx: mockCtx,
      buildingRoofPolysAtlasPx: [{ polyPx: roofPoly, seed: 42 }],
    });

    // Check interior pixels at (12, 20) and (28, 20): neither should remain vegetation_canopy or bare_soil!
    for (const [tx, ty] of [
      [12, 20],
      [28, 20],
    ]) {
      const i = (ty * W + tx) * 4;
      const cls = classifySatellitePixel(buf[i], buf[i + 1], buf[i + 2]);
      expect(cls).not.toBe("vegetation_canopy");
      expect(cls).not.toBe("bare_soil");
      expect(cls).not.toBe("deep_shadow");
    }
  });

  it("extracts 3D rooftop mechanical superstructures (penthouse, cooling fans, chillers) while respecting solar keep-out zones", () => {
    const roofXZ: [number, number][] = [
      [-18, -14],
      [18, -14],
      [18, 14],
      [-18, 14],
    ];
    const solarZoneXZ: [number, number][] = [
      [2, -8],
      [15, -8],
      [15, 8],
      [2, 8],
    ];
    const structs = extract3DRooftopStructures({
      xzPoly: roofXZ,
      buildingHeightM: 22,
      areaM2: 36 * 28,
      seed: 7,
      isHost: true,
      solarKeepoutPolysXZ: [solarZoneXZ],
      imgData: null,
      localXZToShiftedAtlasPx: (x, z) => [100 + x * 3, 100 + z * 3],
    });

    expect(structs.length).toBeGreaterThanOrEqual(2);
    expect(structs.some((s) => s.kind === "penthouse")).toBe(true);
    // Every placed mechanical unit must stay strictly outside the solar array keep-out zone [2..15, -8..8]
    for (const s of structs) {
      const insideSolar = s.x >= 2 && s.x <= 15 && s.z >= -8 && s.z <= 8;
      expect(insideSolar).toBe(false);
    }
  });
});
