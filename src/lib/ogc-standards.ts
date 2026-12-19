/**
 * OGC API Standards & OGC 3D Tiles 1.1 (22-025r4) Compliance Layer
 *
 * Contributes client-side geospatial interchange conformant with:
 *  - OGC 3D Tiles 1.1 Community Standard (https://docs.ogc.org/cs/22-025r4/22-025r4.html)
 *  - OGC API - Tiles Part 1 (https://github.com/opengeospatial/ogcapi-tiles)
 *  - OGC API - Features Part 1 (https://github.com/opengeospatial/ogcapi-features)
 *  - OGC API - Records Part 1 (https://github.com/opengeospatial/ogcapi-records)
 */

export interface GeoLatLng {
  lat: number;
  lng: number;
}

export interface OgcRooftopInput {
  id: string;
  label?: string;
  roofPolygons: GeoLatLng[][];
  obstaclePolygons?: GeoLatLng[][];
  buildingHeightM: number;
  panelCount: number;
  tiltDeg: number;
  capacityKw?: number;
  address?: string;
}

const DEG_TO_RAD = Math.PI / 180;
/** OGC API - Tiles: WebMercatorQuad equator ground resolution at tileMatrix 0 (m/px for 256px tile) */
export const WEBMERCATOR_QUAD_RES0_M = 156543.03392804097;
/** OGC 3D Tiles 1.1 (22-025r4): canonical maximumScreenSpaceError budget in pixels */
export const OGC_MAX_SSE_PX = 16;

/** Compute WebMercatorQuad ground resolution (m/px) for a given tileMatrix zoom and latitude */
export function computeWebMercatorResolutionM(tileMatrix: number, latDeg = 20.5): number {
  return (WEBMERCATOR_QUAD_RES0_M * Math.cos(latDeg * DEG_TO_RAD)) / Math.pow(2, tileMatrix);
}

/** OGC 3D Tiles 1.1 (22-025r4) Screen-Space Error (SSE) in pixels */
export function computeOgc3DTilesSSE(params: {
  geometricErrorM: number;
  viewportHeightPx: number;
  cameraDistanceM: number;
  fovDeg?: number;
}): number {
  const fovRad = (params.fovDeg ?? 45) * DEG_TO_RAD;
  const denom = Math.max(2 * params.cameraDistanceM * Math.tan(fovRad / 2), 1e-6);
  return Number(((params.geometricErrorM * params.viewportHeightPx) / denom).toFixed(2));
}

function computeGeoBbox(polygons: GeoLatLng[][]): [number, number, number, number] {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;

  for (const ring of polygons) {
    for (const pt of ring) {
      if (pt.lng < west) west = pt.lng;
      if (pt.lng > east) east = pt.lng;
      if (pt.lat < south) south = pt.lat;
      if (pt.lat > north) north = pt.lat;
    }
  }

  if (!Number.isFinite(west)) {
    return [73.85, 18.51, 73.86, 18.52];
  }
  return [west, south, east, north];
}

function closeRing(ring: GeoLatLng[]): [number, number][] {
  if (ring.length === 0) return [];
  const coords: [number, number][] = ring.map((p) => [p.lng, p.lat]);
  const first = coords[0];
  const last = coords[coords.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    coords.push([first[0], first[1]]);
  }
  return coords;
}

/** OGC API - Tiles: WebMercatorQuad TileSet descriptor */
export function buildOgcTilesDescriptor(center: GeoLatLng, zoom = 19) {
  return {
    title: "SunPowerLink Rooftop Imagery & Street TileSet",
    conformsTo: [
      "http://www.opengis.net/spec/ogcapi-tiles-1/1.0/conf/core",
      "http://www.opengis.net/spec/ogcapi-tiles-1/1.0/conf/tileset",
      "http://www.opengis.net/spec/tms/2.0/conf/tilematrixset",
    ],
    tileMatrixSetURI: "http://www.opengis.net/def/tilematrixset/OGC/1.0/WebMercatorQuad",
    dataType: "map",
    crs: "http://www.opengis.net/def/crs/EPSG/0/3857",
    centerPoint: {
      coordinates: [center.lng, center.lat],
      crs: "http://www.opengis.net/def/crs/OGC/1.3/CRS84",
      tileMatrix: String(zoom),
    },
    links: [
      {
        rel: "item",
        type: "image/jpeg",
        title: "Satellite Imagery Tiles (WebMercatorQuad)",
        href: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{tileMatrix}/{tileRow}/{tileCol}",
        templated: true,
      },
      {
        rel: "item",
        type: "image/jpeg",
        title: "Street Map Tiles (WebMercatorQuad)",
        href: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{tileMatrix}/{tileRow}/{tileCol}",
        templated: true,
      },
    ],
  };
}

/** OGC API - Features Part 1: GeoJSON FeatureCollection in CRS84 */
export function buildOgcFeaturesCollection(input: OgcRooftopInput) {
  const bbox = computeGeoBbox(input.roofPolygons);
  const features = [
    ...input.roofPolygons.map((poly, idx) => ({
      type: "Feature" as const,
      id: `${input.id}-roof-${idx + 1}`,
      geometry: {
        type: "Polygon" as const,
        coordinates: [closeRing(poly)],
      },
      properties: {
        featureClass: "RooftopSolarSurface",
        sectionIndex: idx + 1,
        buildingHeightM: input.buildingHeightM,
        panelCount: input.panelCount,
        tiltDeg: input.tiltDeg,
        capacityKw: input.capacityKw ?? Number((input.panelCount * 0.55).toFixed(2)),
      },
    })),
    ...(input.obstaclePolygons ?? []).map((obs, idx) => ({
      type: "Feature" as const,
      id: `${input.id}-obstacle-${idx + 1}`,
      geometry: {
        type: "Polygon" as const,
        coordinates: [closeRing(obs)],
      },
      properties: {
        featureClass: "RooftopExclusionZone",
        obstacleIndex: idx + 1,
      },
    })),
  ];

  return {
    type: "FeatureCollection" as const,
    conformsTo: [
      "http://www.opengis.net/spec/ogcapi-features-1/1.0/conf/core",
      "http://www.opengis.net/spec/ogcapi-features-1/1.0/conf/geojson",
    ],
    timeStamp: new Date().toISOString(),
    numberMatched: features.length,
    numberReturned: features.length,
    bbox,
    features,
  };
}

/** OGC API - Records Part 1: Catalog Record for the rooftop solar twin */
export function buildOgcScanRecord(input: OgcRooftopInput) {
  const [west, south, east, north] = computeGeoBbox(input.roofPolygons);
  const now = new Date().toISOString();

  return {
    id: `urn:sunpowerlink:scan:${input.id}`,
    type: "Feature" as const,
    conformsTo: [
      "http://www.opengis.net/spec/ogcapi-records-1/1.0/req/record-core",
    ],
    geometry: {
      type: "Polygon" as const,
      coordinates: [[
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
      ]],
    },
    properties: {
      type: "dataset",
      title: input.label || `SolarScan 3D Rooftop Twin — ${input.address || "India"}`,
      description: `OGC 3D Tiles 1.1 rooftop geometry and PV layout (${input.panelCount} panels, ${input.tiltDeg}° tilt, ${input.buildingHeightM}m elevation).`,
      created: now,
      updated: now,
      keywords: ["solar", "rooftop", "3d-tiles", "ogcapi-features", "photovoltaic"],
      themes: [
        {
          scheme: "https://www.opengis.net/def/theme",
          concepts: [{ id: "renewable-energy" }, { id: "buildings-3d" }],
        },
      ],
      providers: [
        {
          name: "SunPowerLink / SolarScan AI",
          roles: ["producer", "processor"],
        },
      ],
    },
    links: [
      {
        rel: "about",
        type: "text/html",
        href: "https://docs.ogc.org/cs/22-025r4/22-025r4.html",
        title: "OGC 3D Tiles 1.1 Community Standard (22-025r4)",
      },
    ],
  };
}

/** OGC 3D Tiles 1.1 (22-025r4): Valid tileset.json generator */
export function buildOgc3DTileset(input: OgcRooftopInput) {
  const [west, south, east, north] = computeGeoBbox(input.roofPolygons);
  const minHeight = 0;
  const maxHeight = Number((input.buildingHeightM + 2.5).toFixed(2));

  return {
    asset: {
      version: "1.1",
      tilesetVersion: "1.0.0",
      generator: "SunPowerLink SolarScan OGC 3D Engine",
    },
    schema: {
      id: "SOLARSCAN_ROOFTOP_SCHEMA_V1",
      name: "SolarScan Rooftop PV 3D Schema",
      classes: {
        RooftopSolarBuilding: {
          name: "Rooftop Solar Building",
          properties: {
            buildingHeightM: { type: "SCALAR", componentType: "FLOAT32" },
            panelCount: { type: "SCALAR", componentType: "UINT32" },
            tiltDeg: { type: "SCALAR", componentType: "FLOAT32" },
            capacityKw: { type: "SCALAR", componentType: "FLOAT32" },
          },
        },
      },
    },
    geometricError: 16.0,
    root: {
      boundingVolume: {
        region: [
          Number((west * DEG_TO_RAD).toFixed(8)),
          Number((south * DEG_TO_RAD).toFixed(8)),
          Number((east * DEG_TO_RAD).toFixed(8)),
          Number((north * DEG_TO_RAD).toFixed(8)),
          minHeight,
          maxHeight,
        ],
      },
      geometricError: 0.5,
      refine: "REPLACE",
      implicitTiling: {
        subdivisionScheme: "QUADTREE",
        subtreeLevels: 4,
        availableLevels: 5,
        subtrees: {
          uri: "subtrees/{level}/{x}/{y}.subtree",
        },
      },
      metadata: {
        class: "RooftopSolarBuilding",
        properties: {
          buildingHeightM: input.buildingHeightM,
          panelCount: input.panelCount,
          tiltDeg: input.tiltDeg,
          capacityKw: input.capacityKw ?? Number((input.panelCount * 0.55).toFixed(2)),
        },
      },
      children: input.roofPolygons.map((poly, idx) => {
        const [cw, cs, ce, cn] = computeGeoBbox([poly]);
        return {
          boundingVolume: {
            region: [
              Number((cw * DEG_TO_RAD).toFixed(8)),
              Number((cs * DEG_TO_RAD).toFixed(8)),
              Number((ce * DEG_TO_RAD).toFixed(8)),
              Number((cn * DEG_TO_RAD).toFixed(8)),
              minHeight,
              maxHeight,
            ],
          },
          geometricError: 0.0,
          content: {
            uri: `tiles/roof_section_${idx + 1}.glb`,
          },
        };
      }),
    },
  };
}

/** Downloads a complete OGC Standards interchange package (3D Tiles 1.1 + Features + Records + Tiles) */
export function downloadOgcStandardsBundle(input: OgcRooftopInput) {
  const firstPt = input.roofPolygons[0]?.[0] ?? { lat: 18.5204, lng: 73.8567 };
  const bundle = {
    standard: "OGC 3D Tiles 1.1 (22-025r4) + OGC API Tiles / Features / Records",
    exportedAt: new Date().toISOString(),
    tileset3d: buildOgc3DTileset(input),
    ogcApiFeatures: buildOgcFeaturesCollection(input),
    ogcApiRecord: buildOgcScanRecord(input),
    ogcApiTiles: buildOgcTilesDescriptor(firstPt),
  };

  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sunpowerlink-ogc-3dtiles-${input.id}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
