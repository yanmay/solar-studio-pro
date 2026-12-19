import { describe, it, expect } from "vitest";
import {
  buildOgc3DTileset,
  buildOgcFeaturesCollection,
  buildOgcScanRecord,
  buildOgcTilesDescriptor,
  computeOgc3DTilesSSE,
  computeWebMercatorResolutionM,
} from "@/lib/ogc-standards";

const SAMPLE_ROOF = [
  [
    { lat: 18.5204, lng: 73.8567 },
    { lat: 18.5204, lng: 73.8569 },
    { lat: 18.5206, lng: 73.8569 },
    { lat: 18.5206, lng: 73.8567 },
  ],
];

describe("OGC 3D Tiles 1.1 (22-025r4) & OGC API Standards Conformance", () => {
  it("computes WebMercatorQuad ground resolution & 22-025r4 Screen-Space Error", () => {
    const res19 = computeWebMercatorResolutionM(19, 18.52);
    expect(res19).toBeGreaterThan(0.25);
    expect(res19).toBeLessThan(0.32);

    const sse = computeOgc3DTilesSSE({
      geometricErrorM: 4.5,
      viewportHeightPx: 900,
      cameraDistanceM: 320,
      fovDeg: 45,
    });
    expect(sse).toBeGreaterThan(10);
    expect(sse).toBeLessThan(20);
  });

  it("emits valid OGC 3D Tiles 1.1 tileset with region in radians and QUADTREE implicitTiling", () => {
    const tileset = buildOgc3DTileset({
      id: "pune-01",
      roofPolygons: SAMPLE_ROOF,
      buildingHeightM: 4.5,
      panelCount: 12,
      tiltDeg: 20,
    });

    expect(tileset.asset.version).toBe("1.1");
    expect(tileset.root.boundingVolume.region).toHaveLength(6);
    expect(tileset.root.boundingVolume.region[0]).toBeLessThan(Math.PI);
    expect(tileset.root.implicitTiling.subdivisionScheme).toBe("QUADTREE");
    expect(tileset.root.metadata.properties.panelCount).toBe(12);
  });

  it("emits conformant OGC API Features, Records, and Tiles descriptors", () => {
    const fc = buildOgcFeaturesCollection({
      id: "pune-01",
      roofPolygons: SAMPLE_ROOF,
      buildingHeightM: 4.5,
      panelCount: 12,
      tiltDeg: 20,
    });
    expect(fc.type).toBe("FeatureCollection");
    expect(fc.conformsTo).toContain("http://www.opengis.net/spec/ogcapi-features-1/1.0/conf/geojson");
    expect(fc.features[0].geometry.coordinates[0]).toHaveLength(5); // closed ring

    const rec = buildOgcScanRecord({
      id: "pune-01",
      roofPolygons: SAMPLE_ROOF,
      buildingHeightM: 4.5,
      panelCount: 12,
      tiltDeg: 20,
    });
    expect(rec.conformsTo).toContain("http://www.opengis.net/spec/ogcapi-records-1/1.0/req/record-core");

    const tiles = buildOgcTilesDescriptor({ lat: 18.5204, lng: 73.8567 }, 19);
    expect(tiles.tileMatrixSetURI).toBe("http://www.opengis.net/def/tilematrixset/OGC/1.0/WebMercatorQuad");
  });
});
