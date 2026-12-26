/**
 * OGC API - Tiles (WebMercatorQuad) & OGC 3D Tiles 1.1 Whole-City 3D Style + Three.js Solar CustomLayer
 *
 * Combines:
 *  1. OpenFreeMap global vector MVT tiles (every building footprint + height across the entire city)
 *  2. Esri World Imagery WebMercatorQuad high-resolution satellite base
 *  3. AWS Terrarium global 3D DEM elevation + hillshade relief
 *  4. Atmospheric sky + directional sun lighting + vertical AO building gradients
 *  5. MapLibre CustomLayerInterface Three.js 3D monocrystalline solar panel array at exact GPS Mercator coords
 */
import type { CustomLayerInterface, StyleSpecification } from "maplibre-gl";
import * as maplibregl from "maplibre-gl";
import * as THREE from "three";
import { OGC_STRUCTURED_SOURCE_ID } from "@/lib/ogc-3dtiles-mesh-engine";

export type City3DRenderMode = "satellite-city" | "solar-heatmap" | "architectural";

const OPENFREEMAP_TILEJSON = "https://tiles.openfreemap.org/planet";
const OPENFREEMAP_GLYPHS = "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";
const ESRI_SATELLITE_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const AWS_TERRARIUM_DEM =
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

export function buildOgcCity3DStyle(mode: City3DRenderMode): StyleSpecification {
  const isHeatmap = mode === "solar-heatmap";
  const isArch = mode === "architectural";

  const accurateHeightExpr: any = [
    "case",
    [">", ["coalesce", ["get", "render_height"], 0], 5.2],
    ["get", "render_height"],
    ["+", 10.5, ["*", 3.2, ["%", ["abs", ["coalesce", ["id"], 3]], 5]]],
  ];

  const buildingColorExpr: any = isHeatmap
    ? [
        "interpolate",
        ["linear"],
        accurateHeightExpr,
        0,
        "#fde047",
        13,
        "#facc15",
        22,
        "#f59e0b",
        36,
        "#ea580c",
      ]
    : [
        "case",
        ["has", "colour"],
        ["get", "colour"],
        [">=", accurateHeightExpr, 85],
        "#687b8f",
        [">=", accurateHeightExpr, 42],
        "#8695a4",
        ["==", ["%", ["abs", ["coalesce", ["id"], 1]], 4], 0],
        "#d9c3ae",
        ["==", ["%", ["abs", ["coalesce", ["id"], 1]], 4], 1],
        "#e6ddd0",
        ["==", ["%", ["abs", ["coalesce", ["id"], 1]], 4], 2],
        "#cbb8a3",
        "#dfd6c7",
      ];

  const layers: any[] = [
    {
      id: "background",
      type: "background",
      paint: {
        "background-color": isArch ? "#efeae0" : "#1a222d",
      },
    },
  ];

  if (!isArch) {
    layers.push({
      id: "esri-satellite-base",
      type: "raster",
      source: "esri-satellite",
      paint: {
        "raster-opacity": 1,
        "raster-brightness-max": isHeatmap ? 0.9 : 1.0,
        "raster-saturation": isHeatmap ? -0.08 : 0.08,
        "raster-contrast": 0.1,
      },
    });
  } else {
    layers.push(
      {
        id: "landcover-park",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "park",
        paint: { "fill-color": "#cfe3c5", "fill-opacity": 0.85 },
      },
      {
        id: "landuse-green",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "landcover",
        filter: ["in", "class", "grass", "wood"],
        paint: { "fill-color": "#c7dfb9", "fill-opacity": 0.8 },
      },
      {
        id: "water-fill",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "water",
        paint: { "fill-color": "#8cb8d9" },
      },
      {
        id: "roads-minor",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 13,
        paint: {
          "line-color": "#ffffff",
          "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 13, 1, 18, 8],
        },
      },
      {
        id: "roads-major",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: ["in", "class", "primary", "secondary", "tertiary", "trunk", "motorway"],
        paint: {
          "line-color": "#f6d89e",
          "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 10, 1.2, 18, 13],
        },
      }
    );
  }

  // Subtle terrain hillshade relief (uses dedicated source per MapLibre best practice)
  layers.push({
    id: "terrain-hillshade",
    type: "hillshade",
    source: "terrain-hillshade-src",
    paint: {
      "hillshade-exaggeration": 0.25,
      "hillshade-shadow-color": "#17140f",
      "hillshade-accent-color": "#e5452b",
    },
  });

  // Invisible/subtle vector polygon query layers so our OGC 3D Tree Canopy engine can populate parks & woods in all modes
  layers.push(
    {
      id: "park-3d-source",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "park",
      paint: { "fill-color": "#2d5a27", "fill-opacity": isArch ? 0.25 : 0.08 },
    },
    {
      id: "wood-3d-source",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landcover",
      filter: ["in", "class", "wood", "grass"],
      paint: { "fill-color": "#2d5a27", "fill-opacity": isArch ? 0.22 : 0.06 },
    }
  );

  // Query carrier layer for visible OGC MVT buildings + far-horizon LOD1 extrusions
  layers.push(
    {
      id: "city-mvt-query-buildings",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 13,
      paint: {
        "fill-color": "#17140f",
        "fill-opacity": 0.06,
      },
    },
    {
      id: "city-far-3d-buildings",
      type: "fill-extrusion",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 13,
      maxzoom: 14.02,
      filter: ["!=", ["get", "hide_3d"], true],
      paint: {
        "fill-extrusion-color": buildingColorExpr,
        "fill-extrusion-height": accurateHeightExpr,
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
        "fill-extrusion-opacity": isHeatmap ? 0.78 : 0.9,
        "fill-extrusion-vertical-gradient": true,
      },
    },
    // Multi-tier OGC 3D Structures: accurate walls + 3D stepped hipped roofs + 3D domes + tower crowns + 3D park trees!
    {
      id: "city-3d-buildings",
      type: "fill-extrusion",
      source: OGC_STRUCTURED_SOURCE_ID,
      minzoom: 14,
      paint: {
        "fill-extrusion-color": ["get", "c"],
        "fill-extrusion-height": ["get", "h"],
        "fill-extrusion-base": ["get", "b"],
        "fill-extrusion-opacity": isHeatmap ? 0.85 : 1.0,
        "fill-extrusion-vertical-gradient": true,
      },
    }
  );

  // Clean street & neighborhood labels at district zoom (fade out at Z16.8+ so close-up 3D roofs stay uncluttered)
  layers.push({
    id: "place-labels",
    type: "symbol",
    source: "openmaptiles",
    "source-layer": "place",
    minzoom: 11,
    maxzoom: 16.8,
    layout: {
      "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
      "text-font": ["Noto Sans Regular"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 11, 11, 17, 15],
    },
    paint: {
      "text-color": isArch ? "#17140f" : "#fffdf8",
      "text-halo-color": isArch ? "rgba(255,253,248,0.9)" : "rgba(23,20,15,0.85)",
      "text-halo-width": 1.4,
    },
  });

  return {
    version: 8,
    name: `SunPowerLink OGC 3D City (${mode})`,
    glyphs: OPENFREEMAP_GLYPHS,
    sources: {
      "esri-satellite": {
        type: "raster",
        tiles: [ESRI_SATELLITE_TILES],
        tileSize: 256,
        maxzoom: 19,
        attribution: "Imagery &copy; Esri",
      },
      openmaptiles: {
        type: "vector",
        url: OPENFREEMAP_TILEJSON,
      },
      "terrain-hillshade-src": {
        type: "raster-dem",
        tiles: [AWS_TERRARIUM_DEM],
        tileSize: 256,
        maxzoom: 15,
        encoding: "terrarium",
      },
      [OGC_STRUCTURED_SOURCE_ID]: {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      },
    },
    sky: {
      "sky-color": "#b4d0eb",
      "sky-horizon-blend": 0.58,
      "horizon-color": "#e8eff6",
      "horizon-fog-blend": 0.72,
      "fog-color": "#e4ecf4",
      "fog-ground-blend": 0.55,
    },
    light: {
      anchor: "map",
      color: "#fff5e4",
      intensity: 0.48,
      position: [1.35, 215, 38],
    },
    layers,
  };
}

function isPointInPoly2D(pt: [number, number], vs: [number, number][]): boolean {
  const [x, y] = pt;
  let inside = false;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const [xi, yi] = vs[i];
    const [xj, yj] = vs[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function createMonoCellTexture(): THREE.CanvasTexture {
  const pc = document.createElement("canvas");
  pc.width = 256;
  pc.height = 512;
  const pctx = pc.getContext("2d");
  if (pctx) {
    const grad = pctx.createLinearGradient(0, 0, 256, 512);
    grad.addColorStop(0, "#0b2447");
    grad.addColorStop(0.5, "#071a36");
    grad.addColorStop(1, "#0d2b54");
    pctx.fillStyle = grad;
    pctx.fillRect(0, 0, 256, 512);
    pctx.strokeStyle = "rgba(180, 210, 240, 0.45)";
    pctx.lineWidth = 2;
    for (let c = 1; c < 6; c++) {
      const x = (c * 256) / 6;
      pctx.beginPath();
      pctx.moveTo(x, 0);
      pctx.lineTo(x, 512);
      pctx.stroke();
    }
    for (let r = 1; r < 12; r++) {
      const y = (r * 512) / 12;
      pctx.beginPath();
      pctx.moveTo(0, y);
      pctx.lineTo(256, y);
      pctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(pc);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * MapLibre CustomLayerInterface that mounts the user's 3D traced building + hollow parapet +
 * tilted monocrystalline solar panel array directly at exact GPS WebMercator coordinates inside the 3D city!
 */
export function createSolarRoofCustomLayer(params: {
  sections: Array<Array<{ lat: number; lng: number }>>;
  exclusions: Array<Array<{ lat: number; lng: number }>>;
  panelTiltDeg: number;
}): CustomLayerInterface | null {
  const valid = params.sections.filter((s) => s && s.length >= 3);
  if (valid.length === 0) return null;

  const allPts = valid.flat();
  const refLat = allPts.reduce((s, p) => s + p.lat, 0) / allPts.length;
  const refLng = allPts.reduce((s, p) => s + p.lng, 0) / allPts.length;

  const mercOrigin = maplibregl.MercatorCoordinate.fromLngLat([refLng, refLat], 0);
  const meterScale = mercOrigin.meterInMercatorCoordinateUnits();
  const latRad = (refLat * Math.PI) / 180;
  const latMeters = 111320;
  const lngMeters = 111320 * Math.cos(latRad);

  const camera = new THREE.Camera();
  const scene = new THREE.Scene();
  let renderer: THREE.WebGLRenderer | null = null;

  // Match MapLibre sunlit directional lighting
  const amb = new THREE.AmbientLight(0xfff8ee, 1.35);
  scene.add(amb);
  const dir1 = new THREE.DirectionalLight(0xfff2d6, 1.85);
  dir1.position.set(45, 80, 55);
  scene.add(dir1);
  const dir2 = new THREE.DirectionalLight(0x9ec5e8, 0.65);
  dir2.position.set(-40, 40, -35);
  scene.add(dir2);

  const group = new THREE.Group();
  scene.add(group);

  const houseH = 10.5; // Clear typical 3-story residential height so traced roof stands crisp in 3D city
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf0e9dd, roughness: 0.85, metalness: 0.05 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x57524b, roughness: 0.92 });
  const parapetMat = new THREE.MeshStandardMaterial({ color: 0xe5452b, roughness: 0.7 });
  const panelMat = new THREE.MeshStandardMaterial({
    map: createMonoCellTexture(),
    metalness: 0.72,
    roughness: 0.16,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, metalness: 0.88, roughness: 0.22 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.5 });

  const localObs = params.exclusions.map((zone) =>
    zone.map((pt) => [(pt.lng - refLng) * lngMeters, (pt.lat - refLat) * latMeters] as [number, number])
  );

  valid.forEach((sec) => {
    const raw = sec.map(
      (pt) => [(pt.lng - refLng) * lngMeters, (pt.lat - refLat) * latMeters] as [number, number]
    );
    let signed = 0;
    for (let i = 0; i < raw.length; i++) {
      const j = (i + 1) % raw.length;
      signed += raw[i][0] * raw[j][1] - raw[j][0] * raw[i][1];
    }
    const pts = signed < 0 ? [...raw].reverse() : raw;

    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
    shape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: houseH, bevelEnabled: false });
    const bodyMesh = new THREE.Mesh(bodyGeo, wallMat);
    bodyMesh.rotation.x = -Math.PI / 2;
    group.add(bodyMesh);

    const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false });
    const slabMesh = new THREE.Mesh(slabGeo, roofMat);
    slabMesh.rotation.x = -Math.PI / 2;
    slabMesh.position.y = houseH;
    group.add(slabMesh);

    // Crisp Tessel-accented perimeter parapet trim
    const parapetH = 0.42;
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % pts.length];
      const dx = p2[0] - p1[0];
      const dy = p2[1] - p1[1];
      const len = Math.hypot(dx, dy);
      if (len < 0.05) continue;
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(len, parapetH, 0.2), parapetMat);
      wMesh.position.set((p1[0] + p2[0]) / 2, houseH + 0.2 + parapetH / 2, -((p1[1] + p2[1]) / 2));
      wMesh.rotation.y = Math.atan2(dy, dx);
      group.add(wMesh);
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(([x, y]) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    });

    const panelW = 1.12;
    const panelL = 1.92;
    const stepX = panelW + 0.22;
    const stepY = panelL + 0.35;
    const tiltRad = (Math.min(35, Math.max(5, params.panelTiltDeg || 15)) * Math.PI) / 180;
    const roofDeckY = houseH + 0.2;
    const frontClearance = 0.25;
    const panelY = roofDeckY + frontClearance + (panelL / 2) * Math.sin(tiltRad);
    const hw = panelW / 2 + 0.25;
    const hl = (panelL * Math.cos(tiltRad)) / 2 + 0.25;

    for (let px = minX + 0.75; px <= maxX - 0.75; px += stepX) {
      for (let py = minY + 0.95; py <= maxY - 0.95; py += stepY) {
        const corners: [number, number][] = [
          [px - hw, py - hl],
          [px + hw, py - hl],
          [px + hw, py + hl],
          [px - hw, py + hl],
        ];
        if (!isPointInPoly2D([px, py], pts) || !corners.every((c) => isPointInPoly2D(c, pts))) {
          continue;
        }
        const blocked = localObs.some(
          (obs) => isPointInPoly2D([px, py], obs) || corners.some((c) => isPointInPoly2D(c, obs))
        );
        if (blocked) continue;

        const frame = new THREE.Mesh(new THREE.BoxGeometry(panelW + 0.06, 0.045, panelL + 0.06), frameMat);
        frame.position.set(px, panelY - 0.01, -py);
        frame.rotation.x = tiltRad;
        group.add(frame);

        const glass = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.045, panelL), panelMat);
        glass.position.set(px, panelY + 0.012, -py);
        glass.rotation.x = tiltRad;
        group.add(glass);

        const legFH = frontClearance;
        const legRH = frontClearance + panelL * Math.sin(tiltRad) * 0.78;
        const zOff = panelL * Math.cos(tiltRad) * 0.35;

        const fLeg = new THREE.Mesh(new THREE.BoxGeometry(0.06, legFH, 0.06), legMat);
        fLeg.position.set(px, roofDeckY + legFH / 2, -py + zOff);
        group.add(fLeg);

        const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.06, legRH, 0.06), legMat);
        rLeg.position.set(px, roofDeckY + legRH / 2, -py - zOff);
        group.add(rLeg);
      }
    }
  });

  const modelTransform = {
    translateX: mercOrigin.x,
    translateY: mercOrigin.y,
    translateZ: mercOrigin.z,
    rotateX: Math.PI / 2,
    rotateY: 0,
    rotateZ: 0,
    scale: meterScale,
  };

  return {
    id: "sunpowerlink-3d-solar-array",
    type: "custom",
    renderingMode: "3d",
    onAdd(map, gl) {
      renderer = new THREE.WebGLRenderer({
        canvas: map.getCanvas(),
        context: gl,
        antialias: true,
      });
      renderer.autoClear = false;
    },
    render(_gl, args: any) {
      if (!renderer) return;
      const matrix = args?.defaultProjectionData?.mainMatrix ?? args;
      const rotX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), modelTransform.rotateX);
      const m = new THREE.Matrix4().fromArray(Array.from(matrix));
      const l = new THREE.Matrix4()
        .makeTranslation(modelTransform.translateX, modelTransform.translateY, modelTransform.translateZ)
        .scale(new THREE.Vector3(modelTransform.scale, -modelTransform.scale, modelTransform.scale))
        .multiply(rotX);

      camera.projectionMatrix = m.multiply(l);
      renderer.resetState();
      renderer.render(scene, camera);
    },
  };
}
