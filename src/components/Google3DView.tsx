import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Download, Gauge, Layers, Pause, Play, RotateCcw, RotateCw, Upload } from "lucide-react";
import "maplibre-gl/dist/maplibre-gl.css";
import { localizeRoofPolygons } from "@/components/RooftopARViewer";
import {
  buildOgcCity3DStyle,
  type City3DRenderMode,
} from "@/lib/ogc-city-3d-style";
import { attachOgcStructuredCityEngine } from "@/lib/ogc-3dtiles-mesh-engine";
import {
  computeOgc3DTilesSSE,
  computeWebMercatorResolutionM,
  downloadOgcStandardsBundle,
} from "@/lib/ogc-standards";
import {
  appendTelemetrySample,
  createCalibrationProfiles,
  createTelemetryRow,
  downloadTelemetryRows,
  readTelemetryRows,
  summarizeTelemetryRows,
  uploadTelemetryRows,
} from "@/lib/three-d-telemetry";

type Google3DViewProps = {
  center: { lat: number; lng: number } | null;
  zoom: number;
  roofVertices?: number;
  roofPolygons?: Array<Array<{ lat: number; lng: number }>>;
  exclusionZones?: Array<Array<{ lat: number; lng: number }>>;
  panelTiltDeg?: number;
  boundarySetbackM?: number;
  maintenanceWalkways?: boolean;
  panelType?: "compact" | "premium";
  panelAlignment?: "roof" | "south";
  panelOrientation?: "portrait" | "landscape" | "auto";
  className?: string;
  autoRotate?: boolean;
  onHeadingChange?: (heading: number, isAuto?: boolean) => void;
  onSwitchTo2D?: () => void;
};

const DEFAULT_CENTER = { lat: 20.5937, lng: 78.9629 };
const SAFE_TILT = 45;
const SAFE_MAX_ZOOM = 18;
const MIN_PROFILE_CONFIDENCE = 0.5;

function normalizePoint(p: any): { lat: number; lng: number } | null {
  if (!p) return null;
  if (typeof p.lat === "number" && typeof p.lng === "number" && !isNaN(p.lat) && !isNaN(p.lng)) {
    return { lat: p.lat, lng: p.lng };
  }
  if (Array.isArray(p) && p.length >= 2) {
    const lat = Number(p[0]);
    const lng = Number(p[1]);
    if (!isNaN(lat) && !isNaN(lng)) return { lat, lng };
  }
  return null;
}

function calcShoelaceArea(rawPoints: any[]): number {
  if (!rawPoints || rawPoints.length < 3) return 0;
  const points = rawPoints.map(normalizePoint).filter(Boolean) as Array<{ lat: number; lng: number }>;
  if (points.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].lng * points[j].lat;
    area -= points[j].lng * points[i].lat;
  }
  const midLat = (points[0].lat * Math.PI) / 180;
  const factor = 111320 * (111320 * Math.cos(midLat));
  return Math.abs(area / 2) * factor;
}

function isPointInPolygon(point: [number, number], vs: [number, number][]): boolean {
  const x = point[0], y = point[1];
  let inside = false;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const xi = vs[i][0], yi = vs[i][1];
    const xj = vs[j][0], yj = vs[j][1];
    const intersect = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

async function loadGoogleMaps3D(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("Google Maps requires a browser"));
  if ((window as any).google?.maps?.importLibrary) {
    return (window as any).google.maps.importLibrary("maps3d");
  }
  const envKey = (import.meta as any).env?.VITE_GOOGLE_MAPS_TILE_KEY;
  const hasRealGoogleKey =
    typeof envKey === "string" &&
    envKey.trim().length > 20 &&
    !envKey.includes("your_google_maps");
  if (hasRealGoogleKey && typeof document !== "undefined") {
    await new Promise<void>((resolve, reject) => {
      const existing = document.querySelector('script[data-gmp-3d="1"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("GMP 3D script error")), { once: true });
        return;
      }
      const s = document.createElement("script");
      s.src = `https://maps.googleapis.com/maps/api/js?v=beta&key=${encodeURIComponent(envKey.trim())}&libraries=maps3d`;
      s.async = true;
      s.dataset.gmp3d = "1";
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("GMP 3D script failed"));
      document.head.appendChild(s);
    });
    if ((window as any).google?.maps?.importLibrary) {
      return (window as any).google.maps.importLibrary("maps3d");
    }
  }
  // When no paid Google Maps 3D key is configured, seamlessly use the OGC 3D Tiles 1.1 + Semantic 2D-to-3D Three.js engine.
  return Promise.reject(new Error("Google Maps runtime unavailable; using 3D engine"));
}

export default function Google3DView({
  center,
  zoom,
  roofVertices = 4,
  roofPolygons = [],
  exclusionZones = [],
  panelTiltDeg = 15,
  boundarySetbackM = 0.5,
  maintenanceWalkways = false,
  panelType = "compact",
  panelAlignment = "roof",
  panelOrientation = "portrait",
  className = "",
  autoRotate: initialAutoRotate,
  onHeadingChange,
  onSwitchTo2D,
}: Google3DViewProps) {
  const normalizedSections = (roofPolygons || [])
    .map((section) => {
      if (!section || section.length < 3) return null;
      const pts = section.map(normalizePoint).filter(Boolean) as Array<{ lat: number; lng: number }>;
      if (pts.length < 3) return null;
      const first = pts[0];
      const last = pts[pts.length - 1];
      if (Math.hypot(first.lat - last.lat, first.lng - last.lng) < 0.000005) {
        pts.pop();
      }
      return pts.length >= 3 && calcShoelaceArea(pts) >= 0.5 ? pts : null;
    })
    .filter(Boolean) as Array<Array<{ lat: number; lng: number }>>;

  const normalizedExclusions = (exclusionZones || [])
    .map((section) => {
      if (!section || section.length < 3) return null;
      const pts = section.map(normalizePoint).filter(Boolean) as Array<{ lat: number; lng: number }>;
      return pts.length >= 3 && calcShoelaceArea(pts) >= 0.2 ? pts : null;
    })
    .filter(Boolean) as Array<Array<{ lat: number; lng: number }>>;

  const hasValidRoof = normalizedSections.length > 0;
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRootRef = useRef<HTMLDivElement>(null);
  const threeRootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const threeSceneRef = useRef<any>(null);
  const [heading, setHeading] = useState(0);
  const [autoRotate, setAutoRotate] = useState(() => initialAutoRotate ?? true);
  const [tilt, setTilt] = useState(SAFE_TILT);
  const [maxZoom, setMaxZoom] = useState(SAFE_MAX_ZOOM);
  const [profileConfidence, setProfileConfidence] = useState<number | null>(null);
  const [profileApplied, setProfileApplied] = useState(false);
  const [telemetryCount, setTelemetryCount] = useState(() => readTelemetryRows().length);
  const [telemetrySummary, setTelemetrySummary] = useState(() => summarizeTelemetryRows(readTelemetryRows()));
  const [telemetryUploading, setTelemetryUploading] = useState(false);
  const [calibrationActive, setCalibrationActive] = useState(false);
  const [mapRenderer, setMapRenderer] = useState<"photorealistic-3d" | "three-fallback" | "css-fallback" | "unavailable">("unavailable");
  const [cityMode, setCityMode] = useState<City3DRenderMode>("satellite-city");
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const mapRendererRef = useRef(mapRenderer);
  const headingRef = useRef(0);
  const profileRef = useRef({ tilt: SAFE_TILT, maxZoom: SAFE_MAX_ZOOM });
  const runtimeRef = useRef({ zoom, roofVertices });
  const mapChangeStartedRef = useRef(0);
  const telemetrySamplingRef = useRef(false);
  const telemetrySamplerRef = useRef<(() => void) | null>(null);
  const calibrationActiveRef = useRef(false);
  const calibrationFallbackRef = useRef<number | null>(null);
  const calibrationQueueRef = useRef<Array<{ tilt: number; maxZoom: number }>>([]);
  const calibrationRestoreRef = useRef<{ tilt: number; maxZoom: number } | null>(null);
  runtimeRef.current = { zoom, roofVertices };
  mapRendererRef.current = mapRenderer;

  const setNormalizedHeading = (value: number, isAuto = false) => {
    const next = ((value % 360) + 360) % 360;
    headingRef.current = next;
    setHeading(next);
    onHeadingChange?.(next, isAuto);
  };

  const applyRenderingProfile = (profile: { tilt: number; maxZoom: number }) => {
    profileRef.current = profile;
    setTilt(profile.tilt);
    setMaxZoom(profile.maxZoom);
    if (calibrationActiveRef.current) {
      if (calibrationFallbackRef.current !== null) {
        window.clearTimeout(calibrationFallbackRef.current);
      }
      calibrationFallbackRef.current = window.setTimeout(() => {
        calibrationFallbackRef.current = null;
        telemetrySamplerRef.current?.();
      }, 1500);
    }
  };

  const startCalibration = () => {
    if (!mapReady || calibrationActive) return;
    const restore = { ...profileRef.current };
    const [first, ...remaining] = createCalibrationProfiles(restore.tilt, restore.maxZoom);
    calibrationRestoreRef.current = restore;
    calibrationQueueRef.current = remaining;
    calibrationActiveRef.current = true;
    setCalibrationActive(true);
    profileRef.current = first;
    setTilt(first.tilt);
    setMaxZoom(first.maxZoom);
    calibrationFallbackRef.current = window.setTimeout(() => {
      calibrationFallbackRef.current = null;
      telemetrySamplerRef.current?.();
    }, 1500);
  };

  const rotate = (delta: number) => {
    setAutoRotate(false);
    setNormalizedHeading(headingRef.current + delta, false);
  };

  useEffect(() => {
    const controller = new AbortController();
    const webglAvailable = typeof WebGLRenderingContext !== "undefined";
    fetch("/api/3d-profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        zoom: Math.min(21, Math.max(3, Number(zoom) || 19)),
        roofVertices: Math.min(100, Math.max(3, Number(roofVertices) || 4)),
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        devicePixelRatio: window.devicePixelRatio || 1,
        webglAvailable,
        networkDownlinkMbps: Number((navigator as Navigator & { connection?: { downlink?: number } }).connection?.downlink ?? 10),
      }),
    })
      .then((response) => response.ok ? response.json() : null)
      .then((profile) => {
        if (!profile) return;
        const confidence = Number.isFinite(profile.confidence)
          ? Math.max(0, Math.min(1, profile.confidence))
          : null;
        setProfileConfidence(confidence);
        if (confidence === null || confidence < MIN_PROFILE_CONFIDENCE) {
          profileRef.current = { tilt: SAFE_TILT, maxZoom: SAFE_MAX_ZOOM };
          setTilt(SAFE_TILT);
          setMaxZoom(SAFE_MAX_ZOOM);
          setProfileApplied(false);
          return;
        }
        if (Number.isFinite(profile.tilt)) {
          const nextTilt = Math.max(35, Math.min(67.5, profile.tilt));
          profileRef.current.tilt = nextTilt;
          setTilt(nextTilt);
        }
        if (Number.isFinite(profile.maxZoom)) {
          const nextMaxZoom = Math.max(15, Math.min(21, profile.maxZoom));
          profileRef.current.maxZoom = nextMaxZoom;
          setMaxZoom(nextMaxZoom);
        }
        setProfileApplied(true);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [roofVertices, zoom]);

  useEffect(() => {
    let cancelled = false;
    const fallbackTimer = window.setTimeout(() => {
      if (cancelled || mapRef.current) return;
      setMapError(null);
      setMapRenderer(typeof WebGLRenderingContext === "undefined" ? "css-fallback" : "three-fallback");
      setMapReady(true);
    }, 50);
    loadGoogleMaps3D()
      .then((library) => {
        if (cancelled || !mapRootRef.current || mapRef.current || mapRendererRef.current !== "unavailable") return;
        const Map3DElement = library?.Map3DElement;
        if (!Map3DElement) throw new Error("Map3DElement is unavailable");
        mapChangeStartedRef.current = performance.now();
        const camera = new Map3DElement();
        camera.center = {
          lat: (center || DEFAULT_CENTER).lat,
          lng: (center || DEFAULT_CENTER).lng,
          altitude: 0,
        };
        camera.range = 1200;
        camera.tilt = tilt;
        camera.heading = headingRef.current;
        camera.mode = library?.MapMode?.HYBRID ?? "HYBRID";
        camera.style.width = "100%";
        camera.style.height = "100%";
        camera.style.display = "block";
        camera.setAttribute?.("interactive", "");
        mapRootRef.current.appendChild(camera);
        mapRef.current = camera;
        setMapError(null);
        setMapRenderer("photorealistic-3d");
        setMapReady(true);
        telemetrySamplerRef.current = () => {
          if (cancelled || telemetrySamplingRef.current) return;
          if (calibrationFallbackRef.current !== null) {
            window.clearTimeout(calibrationFallbackRef.current);
            calibrationFallbackRef.current = null;
          }
          telemetrySamplingRef.current = true;
          const mapLoadMs = Math.max(performance.now() - mapChangeStartedRef.current, 1);
          const measuredRuntime = { ...runtimeRef.current };
          const measuredProfile = { ...profileRef.current };
          let previousFrame = performance.now();
          let frameCount = 0;
          let totalFrameTime = 0;
          const sampleFrame = (now: number) => {
            if (cancelled) {
              telemetrySamplingRef.current = false;
              return;
            }
            totalFrameTime += now - previousFrame;
            previousFrame = now;
            frameCount += 1;
            if (frameCount < 30) {
              requestAnimationFrame(sampleFrame);
              return;
            }
            try {
              const row = createTelemetryRow({
                zoom: measuredRuntime.zoom,
                roofVertices: measuredRuntime.roofVertices,
                viewportWidth: window.innerWidth,
                viewportHeight: window.innerHeight,
                devicePixelRatio: window.devicePixelRatio || 1,
                networkDownlinkMbps: Number((navigator as Navigator & { connection?: { downlink?: number } }).connection?.downlink ?? 10),
                webglAvailable: typeof WebGLRenderingContext !== "undefined",
                tilt: measuredProfile.tilt,
                maxZoom: measuredProfile.maxZoom,
                frameTimeMs: totalFrameTime / frameCount,
                mapLoadMs,
              });
              appendTelemetrySample(row);
              const nextRows = readTelemetryRows();
              setTelemetryCount(nextRows.length);
              setTelemetrySummary(summarizeTelemetryRows(nextRows));
              const nextCalibrationProfile = calibrationQueueRef.current.shift();
              if (nextCalibrationProfile) {
                applyRenderingProfile(nextCalibrationProfile);
              } else if (calibrationRestoreRef.current) {
                const restore = calibrationRestoreRef.current;
                calibrationRestoreRef.current = null;
                calibrationActiveRef.current = false;
                applyRenderingProfile(restore);
                setCalibrationActive(false);
              }
            } finally {
              telemetrySamplingRef.current = false;
            }
          };
          requestAnimationFrame(sampleFrame);
        };
        camera.addEventListener?.("gmp-animationend", () => telemetrySamplerRef.current?.());
      })
      .catch((error) => {
        if (cancelled || !mapRootRef.current || mapRendererRef.current !== "unavailable") return;
        telemetrySamplerRef.current = () => {
          if (cancelled || telemetrySamplingRef.current) return;
          telemetrySamplingRef.current = true;
          const measuredRuntime = { ...runtimeRef.current };
          const measuredProfile = { ...profileRef.current };
          const startedAt = performance.now();
          requestAnimationFrame((now) => {
            try {
              appendTelemetrySample(createTelemetryRow({
                zoom: measuredRuntime.zoom,
                roofVertices: measuredRuntime.roofVertices,
                viewportWidth: window.innerWidth,
                viewportHeight: window.innerHeight,
                devicePixelRatio: window.devicePixelRatio || 1,
                networkDownlinkMbps: Number((navigator as Navigator & { connection?: { downlink?: number } }).connection?.downlink ?? 10),
                webglAvailable: typeof WebGLRenderingContext !== "undefined",
                tilt: measuredProfile.tilt,
                maxZoom: measuredProfile.maxZoom,
                frameTimeMs: Math.max(now - startedAt, 1),
                mapLoadMs: Math.max(startedAt - mapChangeStartedRef.current, 1),
              }));
              const nextRows = readTelemetryRows();
              setTelemetryCount(nextRows.length);
              setTelemetrySummary(summarizeTelemetryRows(nextRows));
              const nextCalibrationProfile = calibrationQueueRef.current.shift();
              if (nextCalibrationProfile) {
                applyRenderingProfile(nextCalibrationProfile);
              } else if (calibrationRestoreRef.current) {
                const restore = calibrationRestoreRef.current;
                calibrationRestoreRef.current = null;
                calibrationActiveRef.current = false;
                applyRenderingProfile(restore);
                setCalibrationActive(false);
              }
            } finally {
              telemetrySamplingRef.current = false;
            }
          });
        };
        setMapError(null);
        setMapRenderer(typeof WebGLRenderingContext === "undefined" ? "css-fallback" : "three-fallback");
        setMapReady(true);
      });
    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
      calibrationActiveRef.current = false;
      telemetrySamplerRef.current = null;
      if (calibrationFallbackRef.current !== null) {
        window.clearTimeout(calibrationFallbackRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    mapChangeStartedRef.current = performance.now();
    if (mapRenderer === "photorealistic-3d" && map) {
      map.heading = headingRef.current;
      map.tilt = tilt;
      map.range = Math.max(250, 2400 / Math.max(3, Math.min(maxZoom, Math.round(zoom)) - 2));
      if (center) map.center = { ...center, altitude: 0 };
    } else if (mapRenderer === "three-fallback" && threeSceneRef.current?.mlMap) {
      const mlMap = threeSceneRef.current.mlMap;
      const targetPitch = Math.max(38, Math.min(72, tilt));
      if (
        Math.abs(mlMap.getBearing() - headingRef.current) > 0.4 ||
        Math.abs(mlMap.getPitch() - targetPitch) > 0.4
      ) {
        mlMap.jumpTo({
          bearing: headingRef.current,
          pitch: targetPitch,
        });
      }
    }
  }, [center, zoom, heading, tilt, maxZoom, mapRenderer]);

  useEffect(() => {
    if (mapRenderer === "unavailable" || !autoRotate) return;
    const interval = window.setInterval(() => setNormalizedHeading(headingRef.current + 1, true), 80);
    return () => window.clearInterval(interval);
  }, [autoRotate, mapRenderer]);

  useEffect(() => {
    if (mapRenderer !== "three-fallback" || !threeRootRef.current || className.includes("hidden")) return;
    let disposed = false;
    let observer: ResizeObserver | null = null;

    let detachStructures: (() => void) | null = null;

    import("maplibre-gl")
      .then((mod) => {
        if (disposed || !threeRootRef.current) return;
        const maplibregl = mod.default || mod;
        const root = threeRootRef.current;
        root.replaceChildren();

        const validSections = normalizedSections;
        const hasRoof = validSections.length > 0;
        const isDefaultIndiaCenter =
          !center ||
          (Math.abs(center.lat - DEFAULT_CENTER.lat) < 0.05 &&
            Math.abs(center.lng - DEFAULT_CENTER.lng) < 0.05);

        // Land straight inside a vibrant 3D city skyline when clicked before searching
        const cityDefault = { lat: 18.928, lng: 72.832 };
        const allPts = hasRoof ? validSections.flat() : [isDefaultIndiaCenter ? cityDefault : center!];
        const refLat = allPts.reduce((sum, p) => sum + p.lat, 0) / allPts.length;
        const refLng = allPts.reduce((sum, p) => sum + p.lng, 0) / allPts.length;

        const targetZoom = hasRoof
          ? Math.max(18.6, Math.min(19.3, zoom + 0.35))
          : 15.85;
        const initialPitch = hasRoof
          ? Math.max(46, Math.min(53, tilt || 49))
          : Math.max(56, Math.min(68, tilt || 60));

        const mlMap = new maplibregl.Map({
          container: root,
          style: buildOgcCity3DStyle(cityMode),
          center: [refLng, refLat],
          zoom: targetZoom,
          pitch: initialPitch,
          bearing: headingRef.current,
          maxPitch: 78,
          antialias: true,
          attributionControl: false,
        });

        threeSceneRef.current = { mlMap };

        mlMap.on("style.load", () => {
          if (disposed) return;
          detachStructures = attachOgcStructuredCityEngine(mlMap, cityMode, {
            sections: validSections,
            exclusions: normalizedExclusions,
            panelTiltDeg,
            boundarySetbackM,
            maintenanceWalkways,
            panelType,
            alignment: panelAlignment,
            orientation: panelOrientation,
          });
          setMapReady(true);
        });

        mlMap.on("rotate", () => {
          if (disposed) return;
          const b = ((mlMap.getBearing() % 360) + 360) % 360;
          headingRef.current = b;
          setHeading(Math.round(b));
        });

        observer = new ResizeObserver(() => {
          if (!disposed) mlMap.resize();
        });
        observer.observe(root);
      })
      .catch(() => {
        setMapError("GPU 3D unavailable; CSS 3D scene active.");
        setMapRenderer("css-fallback");
        setMapReady(true);
      });

    return () => {
      disposed = true;
      detachStructures?.();
      observer?.disconnect();
      try {
        threeSceneRef.current?.mlMap?.remove?.();
      } catch {
        // ignore cleanup error
      }
      threeSceneRef.current = null;
    };
  }, [
    mapRenderer,
    cityMode,
    panelTiltDeg,
    boundarySetbackM,
    maintenanceWalkways,
    panelType,
    panelAlignment,
    panelOrientation,
    JSON.stringify(roofPolygons),
    JSON.stringify(exclusionZones),
    center?.lat,
    center?.lng,
    zoom,
    className,
  ]);

  useEffect(() => {
    if (className.includes("hidden") || !threeSceneRef.current?.mlMap) return;
    threeSceneRef.current.mlMap.resize();
  }, [className]);

  const style: CSSProperties = { pointerEvents: (mapRenderer === "photorealistic-3d" || mapRenderer === "three-fallback") ? "auto" : "none", width: "100%", height: "100%" };
  return (
    <div
      ref={rootRef}
      className={`${className} w-full h-full`}
      style={style}
      aria-label="Interactive 3D satellite map"
      data-tour="orbital-globe"
      data-profile-confidence={profileConfidence ?? undefined}
      data-profile-applied={profileApplied}
      data-profile-tilt={tilt}
      data-profile-max-zoom={maxZoom}
      data-map-renderer={mapRenderer}
    >
      <div ref={mapRootRef} className="absolute inset-0 w-full h-full" style={{ width: "100%", height: "100%" }} />
      {mapRenderer === "css-fallback" && (
        <div className="absolute inset-0 z-0 overflow-hidden bg-[#08111d]" style={{ perspective: "900px" }}>
          <div
            data-testid="css-3d-scene"
            className="absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2"
            style={{
              transformStyle: "preserve-3d",
              transform: `translate(-50%, -50%) rotateX(${Math.max(18, Math.min(62, tilt))}deg) rotateZ(${heading}deg)`,
              background: "linear-gradient(90deg, transparent 49%, rgba(96,165,250,.22) 50%, transparent 51%), linear-gradient(0deg, transparent 49%, rgba(96,165,250,.22) 50%, transparent 51%)",
              backgroundSize: "3rem 3rem",
              border: "1px solid rgba(125,211,252,.35)",
              boxShadow: "0 0 80px rgba(14,165,233,.18) inset",
            }}
          >
            {Array.from({ length: 18 }, (_, index) => {
              const x = (index % 6) * 16 + 4;
              const y = Math.floor(index / 6) * 27 + 8;
              const height = 28 + (index % 5) * 10;
              return (
                <div
                  key={index}
                  className="absolute w-12 border border-slate-300/30 bg-slate-400/70 shadow-[0_8px_12px_rgba(0,0,0,.35)]"
                  style={{ left: `${x}%`, top: `${y}%`, height: `${height}px`, transform: `translateZ(${height / 2}px)` }}
                />
              );
            })}
          </div>
        </div>
      )}
      <div ref={threeRootRef} className={mapRenderer === "three-fallback" ? "absolute inset-0 z-[1] w-full h-full" : "hidden"} />
      {mapRenderer === "three-fallback" && (
        <div className="absolute left-4 top-[116px] z-10 flex flex-wrap items-center gap-1 border border-[#17140f]/25 bg-[#fffdf8]/95 p-1 shadow-md backdrop-blur-sm pointer-events-auto">
          {(
            [
              ["satellite-city", "Satellite + 3D City"],
              ["solar-heatmap", "Solar Heatmap 3D"],
              ["architectural", "3D Vector City"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCityMode(id)}
              className={`h-7 px-2.5 font-mono text-[10px] uppercase tracking-[0.08em] transition cursor-pointer ${cityMode === id
                ? "bg-[#e5452b] text-white font-bold"
                : "text-[#6d665a] hover:text-[#17140f]"
                }`}
            >
              {label}
            </button>
          ))}
          {!hasValidRoof && onSwitchTo2D && (
            <button
              type="button"
              onClick={onSwitchTo2D}
              className="ml-1 h-7 bg-[#17140f] px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#fffdf8] hover:bg-[#e5452b] transition cursor-pointer"
            >
              + Trace Roof on 2D
            </button>
          )}
        </div>
      )}
      {mapError && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 max-w-[calc(100%-1.5rem)] rounded border border-amber-300/30 bg-black/75 px-2 py-1 font-mono text-[10px] text-amber-100">
          {mapError}
        </div>
      )}
      <div data-tour="3d-rotation" className="absolute left-4 top-[74px] z-10 flex items-center gap-1 rounded border border-[#17140f]/25 bg-[#17140f]/90 p-1 backdrop-blur-sm pointer-events-auto shadow-lg">
        <button
          type="button"
          aria-label="Rotate 45 degrees counterclockwise"
          title="Rotate counterclockwise"
          onClick={() => rotate(-45)}
          className="inline-flex h-8 w-8 items-center justify-center rounded text-white/80 transition hover:bg-white/15 hover:text-white"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Upload 3D training telemetry"
          title={telemetryUploading ? "Uploading telemetry" : `${telemetryCount} samples · ${telemetrySummary.comparedContexts} compared contexts`}
          onClick={async () => {
            setTelemetryUploading(true);
            await uploadTelemetryRows();
            setTelemetryUploading(false);
          }}
          disabled={telemetryCount === 0 || telemetryUploading}
          className="inline-flex h-8 w-8 items-center justify-center rounded text-white/80 transition hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Upload className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Calibrate 3D rendering profiles"
          title={calibrationActive ? "3D calibration in progress" : "Measure alternative 3D rendering profiles"}
          onClick={startCalibration}
          disabled={!mapReady || calibrationActive}
          className="inline-flex h-8 w-8 items-center justify-center rounded text-white/80 transition hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Gauge className="h-4 w-4" />
        </button>
        <output
          aria-label="OGC 3D Tiles 1.1 screen space error"
          title="Live OGC 3D Tiles 1.1 (22-025r4) Screen-Space Error & WebMercatorQuad TileMatrix level"
          className="hidden sm:inline-block rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300"
        >
          {(() => {
            const resM = computeWebMercatorResolutionM(maxZoom, center?.lat ?? 20.5);
            const geomErr = resM * 16 * (1 + 0.012 * Math.min(roofVertices ?? 4, 48));
            const distM = Math.max(25, resM * 400) / Math.max(Math.cos((tilt * Math.PI) / 180), 0.35);
            const sse = computeOgc3DTilesSSE({
              geometricErrorM: geomErr,
              viewportHeightPx: 800,
              cameraDistanceM: distM,
            });
            return `SSE ${sse}px · Z${Math.round(maxZoom)}`;
          })()}
        </output>
        <output
          aria-label="3D telemetry promotion readiness"
          title={`${telemetrySummary.optimizedContexts}/64 runtime contexts · ${telemetrySummary.comparedContexts}/${telemetrySummary.requiredComparedContexts} compared contexts`}
          className="min-w-9 text-center font-mono text-[10px] text-white/70"
        >
          {telemetrySummary.readyForPromotion ? "READY" : `${telemetrySummary.comparedContexts}/${telemetrySummary.requiredComparedContexts}`}
        </output>
        <output
          aria-label="3D renderer status"
          title={mapRenderer === "photorealistic-3d" ? "Photorealistic 3D camera active" : mapRenderer === "three-fallback" || mapRenderer === "css-fallback" ? "Local interactive 3D scene active" : "3D renderer unavailable"}
          className="sr-only"
        >
          {mapRenderer}
        </output>
        <output aria-label="Map heading" data-heading={heading} className="min-w-10 text-center font-mono text-[10px] text-white/80">
          {Math.round(heading)}°
        </output>
        <button
          type="button"
          aria-label={autoRotate ? "Pause automatic map rotation" : "Resume automatic map rotation"}
          title={autoRotate ? "Pause rotation" : "Resume rotation"}
          onClick={() => setAutoRotate((value) => !value)}
          className="inline-flex h-8 w-8 items-center justify-center rounded text-white/80 transition hover:bg-white/15 hover:text-white"
        >
          {autoRotate ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <button
          type="button"
          aria-label="Rotate 45 degrees clockwise"
          title="Rotate clockwise"
          onClick={() => rotate(45)}
          className="inline-flex h-8 w-8 items-center justify-center rounded text-white/80 transition hover:bg-white/15 hover:text-white"
        >
          <RotateCw className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Reset map rotation"
          title="Reset map rotation"
          onClick={() => { setAutoRotate(false); setNormalizedHeading(0, false); }}
          className="inline-flex h-8 w-8 items-center justify-center rounded text-white/80 transition hover:bg-white/15 hover:text-white"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Export OGC 3D Tiles 1.1 and Features package"
          title="Export OGC 3D Tiles 1.1 (22-025r4) · OGC API Features · Records · Tiles"
          onClick={() => {
            downloadOgcStandardsBundle({
              id: `roof-${Date.now()}`,
              roofPolygons: roofPolygons ?? [],
              obstaclePolygons: exclusionZones ?? [],
              buildingHeightM: 4.5,
              panelCount: Math.max(4, Math.round((roofVertices ?? 4) * 3)),
              tiltDeg: tilt ?? 20,
            });
          }}
          disabled={!hasValidRoof}
          className="inline-flex h-8 items-center justify-center gap-1 rounded border border-[#e5452b]/50 bg-[#e5452b]/20 px-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-white transition hover:bg-[#e5452b] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Layers className="h-3.5 w-3.5" />
          <span>OGC 3D Tiles 1.1</span>
        </button>
        <button
          type="button"
          aria-label="Download 3D training telemetry"
          title={`Download ${telemetryCount} local telemetry sample${telemetryCount === 1 ? "" : "s"}`}
          onClick={() => downloadTelemetryRows()}
          disabled={telemetryCount === 0}
          className="inline-flex h-8 items-center justify-center gap-1 rounded px-2 text-white/80 transition hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          <span className="font-mono text-[10px]">{telemetryCount}</span>
        </button>
      </div>
    </div>
  );
}
