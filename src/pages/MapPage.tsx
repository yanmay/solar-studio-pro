// TODO: extract to separate components — this file is 3,054 lines and should be split into
// step sub-components (FindRoof, TraceBoundary, TuneLayout, RunModel) and map utilities.
// Do NOT refactor in this pass; tracked in Phase 0 report.
import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { polygon as turfPolygon } from "@turf/helpers";
import turfArea from "@turf/area";
import {
  Search,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  AlertTriangle,
  MapPin,
  MousePointerClick,
  Cpu,
  Sliders,
  Info,
  Sun,
  Compass,
  HelpCircle,
  Check,
  Home,
  Monitor,
  Trash2,
  X,
  LocateFixed,
  Sparkles,
  Mic,
  MicOff
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "react-i18next";
import { useToast } from "@/hooks/use-toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from "@/components/ui/alert-dialog";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from "@/components/ui/breadcrumb";
import { fetchSolarIrradiance } from "@/lib/nasa-power";
import { useScanStore } from "@/hooks/use-scan-store";
import { useGeocode } from "@/hooks/use-geocode";
import { runFullCalculation, type SolarAnalysis, SolarCalcError } from "@/lib/solar-calc";
import { computePanelLayout, type PanelRect } from "@/lib/panel-layout";
import { validateRoofPolygon } from "@/lib/obstruction-geometry";
import type { RooftopAnalysis } from "@/types/scan";
import { Map, Globe as GlobeIcon } from "lucide-react";
import { fetchLocationSuggestions, type LocationSuggestion } from "@/lib/location-suggestions";
import { BASEMAP_OPTIONS, type BasemapId } from "@/lib/map-basemaps";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useIsMobile } from "@/hooks/use-mobile";
import { encodeScanToUrl } from "@/lib/scan-url";
import { trackPolygonCompleted, trackConfigStepCompleted } from "@/lib/analytics";
import { getDiscomTariff } from "@/lib/india-grid";
import { detectDiscom, type DiscomInfo } from "@/lib/discom-rates";
import { detectBuildingAt, nearbyBuildings, nearbyOsmBuildings } from "@/lib/osm-buildings";
import { calcHorizonShadingLoss } from "@/lib/horizon-shading";
import { recommendBattery, type BackupMode } from "@/lib/battery-calc";
import { calcTiltAzimuthFactor, type Azimuth, AZIMUTH_LABELS } from "@/lib/tilt-azimuth";
import PhotoRoofEstimator from "@/components/PhotoRoofEstimator";
import { ProgressiveFluxLoader } from "@/components/ui/progressive-flux-loader";
import { useVoiceSearch } from "@/hooks/use-voice-search";
import { driver, type Driver } from "driver.js";
import "driver.js/dist/driver.css";
import Google3DView from "@/components/Google3DView";
import { GisGuide } from "@/components/ui/gis-guide";
import {
  getRooftopTourPhase,
  getRooftopTourSteps,
  ROOFTOP_TOUR_DURATION,
  type RooftopTourPhase,
} from "@/lib/rooftop-tour";
import {
  ELECTRICITY_RATE_INR,
  MIN_ELECTRICITY_RATE,
  MAX_ELECTRICITY_RATE,
  USABLE_AREA_FACTOR,
  MIN_AREA_M2,
  MAX_AREA_M2,
} from "@/lib/solar-defaults";

type LatLng = { lat: number; lng: number };
type DrawState = "IDLE" | "DRAWING" | "COMPLETE" | "EXCLUSION_IDLE" | "EXCLUSION_DRAWING";

const CLOSE_SNAP_PX = 20;
const GLOBE_DISMISS_DISTANCE = 250;

const POLYGON_COLORS = [
  "#3B82F6", // Blue
  "#10B981", // Emerald
  "#F59E0B", // Amber
  "#EC4899", // Pink
  "#8B5CF6", // Purple
];

type NominatimSuggestion = LocationSuggestion;

const vertexIcon = L.divIcon({
  className: "",
  html: `<div style="width:10px;height:10px;background:#fff;border:2px solid #3B82F6;border-radius:2px;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>`,
  iconSize: [10, 10],
  iconAnchor: [5, 5],
});

const firstVertexIcon = L.divIcon({
  className: "",
  html: `
    <div style="position:relative;width:18px;height:18px;">
      <div style="position:absolute;inset:0;background:#22C55E;border-radius:50%;opacity:0.3;animation:startPulse 1.5s ease-in-out infinite;"></div>
      <div style="position:absolute;inset:3px;background:#22C55E;border:2px solid #fff;border-radius:50%;box-shadow:0 1px 6px rgba(0,0,0,0.3);"></div>
    </div>
  `,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const exclusionVertexIcon = L.divIcon({
  className: "",
  html: `<div style="width:10px;height:10px;background:#fff;border:2px solid #EF4444;border-radius:2px;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>`,
  iconSize: [10, 10],
  iconAnchor: [5, 5],
});

const exclusionFirstVertexIcon = L.divIcon({
  className: "",
  html: `
    <div style="position:relative;width:18px;height:18px;">
      <div style="position:absolute;inset:0;background:#EF4444;border-radius:50%;opacity:0.3;animation:startPulse 1.5s ease-in-out infinite;"></div>
      <div style="position:absolute;inset:3px;background:#EF4444;border:2px solid #fff;border-radius:50%;box-shadow:0 1px 6px rgba(0,0,0,0.3);"></div>
    </div>
  `,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const locationDotIcon = L.divIcon({
  className: "",
  html: `
    <style>
      @keyframes locPulse {
        0%   { transform: scale(1);   opacity: 0.8; }
        70%  { transform: scale(2.2); opacity: 0; }
        100% { transform: scale(1);   opacity: 0; }
      }
    </style>
    <div style="position:relative;width:20px;height:20px;">
      <div style="position:absolute;inset:0;background:#3B82F6;border-radius:50%;animation:locPulse 2s ease-out infinite;"></div>
      <div style="position:absolute;inset:4px;background:#3B82F6;border:2.5px solid #fff;border-radius:50%;box-shadow:0 0 8px rgba(59,130,246,0.7);"></div>
    </div>
  `,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function calcAreaM2(latlngs: LatLng[]): number {
  if (latlngs.length < 3) return 0;
  const coords = latlngs.map((p) => [p.lng, p.lat] as [number, number]);
  coords.push(coords[0]);
  const poly = turfPolygon([coords]);
  return Math.round(turfArea(poly) * 10) / 10;
}

function calcCentroid(latlngs: LatLng[]): LatLng {
  if (latlngs.length === 0) return { lat: 20.5937, lng: 78.9629 };
  const lat = latlngs.reduce((sum, p) => sum + p.lat, 0) / latlngs.length;
  const lng = latlngs.reduce((sum, p) => sum + p.lng, 0) / latlngs.length;
  return { lat, lng };
}

// â”€â”€ Geocode helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

// Fallback forward geocoder â€” queries Nominatim directly, biased to the
// current map bounds when available. Used when the primary geocoder fails.
async function geocodeAddress(
  address: string,
  bounds?: L.LatLngBounds | null
): Promise<{ lat: number; lng: number; label: string }> {
  try {
    let url = `/api/geocode?q=${encodeURIComponent(address.trim())}`;
    if (bounds) {
      const viewbox = `${bounds.getWest()},${bounds.getSouth()},${bounds.getEast()},${bounds.getNorth()}`;
      url += `&viewbox=${viewbox}`;
    }
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (data && !Array.isArray(data) && data.lat != null) {
        return {
          lat: parseFloat(data.lat),
          lng: parseFloat(data.lng),
          label: data.formatted_address || address,
        };
      }
      if (Array.isArray(data) && data.length > 0) {
        const first = data[0];
        return {
          lat: parseFloat(first.lat),
          lng: parseFloat(first.lon),
          label: first.display_name,
        };
      }
    }
  } catch {
    // Ignore backend proxy error and fall back to Photon API
  }

  try {
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(address.trim())}&limit=1`;
    const pRes = await fetch(photonUrl);
    if (pRes.ok) {
      const pData = await pRes.json();
      if (pData?.features && pData.features.length > 0) {
        const feat = pData.features[0];
        const coords = feat.geometry?.coordinates;
        if (coords && coords.length >= 2) {
          const props = feat.properties || {};
          const labelParts = [props.name, props.city, props.state, props.country].filter(Boolean);
          return {
            lat: coords[1],
            lng: coords[0],
            label: labelParts.join(", ") || address,
          };
        }
      }
    }
  } catch {
    // Ignore
  }

  throw new Error("Location not found. Try adding details like city or state name.");
}

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const nomUrl = `/api/geocode?lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}`;
    const res = await fetch(nomUrl);
    if (res.ok) {
      const data = await res.json();
      if (data.display_name) {
        return data.display_name;
      }
    }
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  } catch {
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  }
}

function formatSuggestion(s: NominatimSuggestion): { main: string; secondary: string } {
  const parts = s.display_name.split(", ");
  if (parts.length >= 3) {
    return {
      main: parts.slice(0, 2).join(", "),
      secondary: parts.slice(2, 5).join(", "),
    };
  }
  return { main: s.display_name, secondary: "" };
}

// â”€â”€ MapPage Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const MapPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { t, i18n } = useTranslation();
  const { user, signOut } = useAuth();

  const mapRef = useRef<L.Map | null>(null);
  const basemapLayersRef = useRef<Record<BasemapId, L.TileLayer> | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const geocodeMutation = useGeocode();
  const { mutateAsync: geocodeAsync } = geocodeMutation;
  const [mapReady, setMapReady] = useState(false);
  const [basemap, setBasemap] = useState<BasemapId>("satellite");

  // â”€â”€ Search state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [suggestions, setSuggestions] = useState<NominatimSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const suggestionsAbortRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // â”€â”€ Drawing state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [drawState, setDrawState] = useState<DrawState>("IDLE");
  const [vertexCount, setVertexCount] = useState(0);
  const [area, setArea] = useState<number | null>(null);
  const [areaWarning, setAreaWarning] = useState<string | null>(null);
  const [calculating, setCalculating] = useState(false);
  const showLegacyCalculationOverlay = false;
  const [calcError, setCalcError] = useState<string | null>(null);
  const [isOfflineFallback, setIsOfflineFallback] = useState(false);
  const [electricityRate, setElectricityRate] = useState(ELECTRICITY_RATE_INR);
  const [showRateInput, setShowRateInput] = useState(false);
  const [locationLabel, setLocationLabel] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [panelCount, setPanelCount] = useState(0);

  // â”€â”€ Live location state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [locationDotMarker, setLocationDotMarker] = useState<L.Marker | null>(null);

  // â”€â”€ Loading Interstitial state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [showLoadingOverlay, setShowLoadingOverlay] = useState(false);
  const [loaderProgress, setLoaderProgress] = useState(0);
  const [pendingNavigationUrl, setPendingNavigationUrl] = useState("");
  const calculationDoneRef = useRef(false);

  // â”€â”€ Loading Interstitial Simulation â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (!showLoadingOverlay) {
      setLoaderProgress(0);
      return;
    }

    const intervalId = setInterval(() => {
      setLoaderProgress((prev) => {
        const isDone = calculationDoneRef.current;

        if (prev >= 100) {
          clearInterval(intervalId);
          return 100;
        }

        if (prev >= 95 && !isDone) {
          return 95;
        }

        // Increment size: slower normal progress, faster once calculation completes
        let increment = 1;
        if (isDone) {
          increment = 3;
        } else {
          increment = Math.random() > 0.55 ? 1 : 2;
        }

        return Math.min(100, prev + increment);
      });
    }, 150);

    return () => clearInterval(intervalId);
  }, [showLoadingOverlay]);

  useEffect(() => {
    if (loaderProgress >= 100 && pendingNavigationUrl) {
      const delay = setTimeout(() => {
        setShowLoadingOverlay(false);
        navigate(pendingNavigationUrl);
      }, 800);
      return () => clearTimeout(delay);
    }
  }, [loaderProgress, pendingNavigationUrl, navigate]);

  // â”€â”€ SCN-014: Distinct colors for multi-roof polygons â”€â”€â”€
  const [polygons, setPolygons] = useState<{ id: string; vertices: LatLng[]; area: number; polygonLayer: L.Polygon }[]>([]);
  const [exclusionZones, setExclusionZones] = useState<{ id: string; vertices: LatLng[]; area: number; polygonLayer: L.Polygon }[]>([]);
  const [activeStep, setActiveStep] = useState<number>(1);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const tourRef = useRef<Driver | null>(null);
  const touredPhasesRef = useRef<Set<RooftopTourPhase>>(new Set());
  const [detectedState, setDetectedState] = useState<string | null>(null);
  const [discomName, setDiscomName] = useState<string | null>(null);

  // â”€â”€ Remote yield states & BESS settings â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [tiltDeg, setTiltDeg] = useState(20);             // degrees, 0-45
  const [openHint, setOpenHint] = useState<string | null>(null);
  const [azimuth, setAzimuth] = useState<Azimuth>("S");
  const [backupMode, setBackupMode] = useState<BackupMode>("none");
  const [photoEstOpen, setPhotoEstOpen] = useState(false);
  const [autoDetecting, setAutoDetecting] = useState(false);
  const [shadingNote, setShadingNote] = useState<string | null>(null);

  // â”€â”€ Layout settings â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [orientation, setOrientation] = useState<"portrait" | "landscape" | "auto">("auto");
  const [alignment, setAlignment] = useState<"roof" | "south">("roof");
  const [walkways, setWalkways] = useState(false);
  const [setbackM, setSetbackM] = useState(0.5);
  const [panelType, setPanelType] = useState<"compact" | "premium">("compact");
  const [shading, setShading] = useState<"none" | "partial" | "heavy" | "auto">("auto");
  const [footprintSource, setFootprintSource] = useState<'manual' | 'osm' | 'photo' | 'none'>('none');
  const [pitchDegrees, setPitchDegrees] = useState<number>(0);
  const [isExplicitlyFlat, setIsExplicitlyFlat] = useState<boolean>(false);

  // â”€â”€ Voice search â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const voice = useVoiceSearch();
  useEffect(() => {
    if (voice.transcript) {
      setQuery(voice.transcript);
    }
  }, [voice.transcript]);

  // â”€â”€ Globe state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const { viewMode, setViewMode } = useScanStore();
  const scanInput = useScanStore((s) => s.scanInput);
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(
    scanInput ? { lat: scanInput.lat, lng: scanInput.lng } : null
  );

  const [zoom, setZoom] = useState(() => {
    if (scanInput) return 19;
    return 19;
  });

  // Ensure rooftop editor starts in 2D satellite mode so user can trace their roof
  useEffect(() => {
    setViewMode("2d");
  }, [setViewMode]);

  useEffect(() => {
    if (!mapRef.current || !selectedCoords) return;

    if (zoom > 3) {
      const currentCenter = mapRef.current.getCenter();
      const dist = currentCenter.distanceTo(L.latLng(selectedCoords.lat, selectedCoords.lng));
      if (dist > 10) {
        const targetZoom = mapRef.current.getZoom() < 10 ? 19 : mapRef.current.getZoom();
        mapRef.current.setView([selectedCoords.lat, selectedCoords.lng], targetZoom);
      }
    } else {
      mapRef.current.setView([selectedCoords.lat, selectedCoords.lng], mapRef.current.getZoom());
    }
  }, [selectedCoords]);

  // Keep Leaflet interaction available for roof drawing beneath the 3D surface.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.dragging.enable();
    map.scrollWheelZoom.enable();
    map.doubleClickZoom.enable();
  }, [mapReady]);

  const isMobile = useIsMobile();
  const [mobileWarningDismissed, setMobileWarningDismissed] = useState(false);
  const dismissMobileWarning = () => setMobileWarningDismissed(true);

  // â”€â”€ Drawing refs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const verticesRef = useRef<LatLng[]>([]);
  const markersRef = useRef<L.Marker[]>([]);
  const polylineRef = useRef<L.Polyline | null>(null);
  const previewLineRef = useRef<L.Polyline | null>(null);
  const closingLineRef = useRef<L.Polyline | null>(null);
  const polygonRef = useRef<L.Polygon | null>(null);
  const panelLayerRef = useRef<L.LayerGroup | null>(null);
  const drawStateRef = useRef<DrawState>("IDLE");
  const dblClickGuardRef = useRef(false);

  useEffect(() => { drawStateRef.current = drawState; }, [drawState]);

  const guideStep =
    drawState === "COMPLETE" ? 4 :
      drawState === "DRAWING" ? 3 :
        hasSearched ? 2 : 1;

  const startTour = useCallback((phase: RooftopTourPhase, force = false) => {
    if (!force && touredPhasesRef.current.has(phase)) return;
    tourRef.current?.destroy();
    if (phase !== "intro") setSidebarExpanded(true);
    if (phase === "configuration") setActiveStep(1);
    const steps = getRooftopTourSteps(phase).map((step, index) => phase === "configuration" && index < 2 ? {
      ...step,
      onNextClick: (_element: Element | undefined, _step: typeof step, opts: { driver: Driver }) => {
        setActiveStep(index + 2);
        window.setTimeout(() => opts.driver.moveNext(), 300);
      },
    } : step);

    const tour = driver({
      animate: true,
      duration: ROOFTOP_TOUR_DURATION,
      showProgress: true,
      smoothScroll: true,
      allowClose: true,
      allowKeyboardControl: true,
      overlayOpacity: 0.68,
      stagePadding: 10,
      stageRadius: 14,
      popoverClass: "solar-tour-popover",
      nextBtnText: "Next",
      prevBtnText: "Back",
      doneBtnText: "Finish",
      steps,
      onHighlighted: (_element, step, opts) => {
        const index = opts.index ?? 0;
        if (phase === "configuration") setActiveStep(index + 1);
      },
      onDestroyed: () => {
        if (tourRef.current === tour) tourRef.current = null;
      },
    });
    tourRef.current = tour;
    touredPhasesRef.current.add(phase);
    requestAnimationFrame(() => tour.drive());
  }, []);

  // Guided tour is launched on-demand via the bottom-right Help (?) button
  // so first-time visitors land directly on an unobstructed, interactive map.
  useEffect(() => () => tourRef.current?.destroy(), []);

  // â”€â”€ Close suggestions on outside click â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // â”€â”€ Autocomplete: debounced fetch on query change â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    if (suggestionsAbortRef.current) suggestionsAbortRef.current.abort();

    if (query.trim().length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    debounceTimerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      suggestionsAbortRef.current = controller;

      try {
        const center = mapRef.current?.getCenter();
        const mapCenter = center ? { lat: center.lat, lng: center.lng } : undefined;
        const results = await fetchLocationSuggestions(query, controller.signal, mapCenter);
        if (!controller.signal.aborted) {
          setSuggestions(results);
          setShowSuggestions(results.length > 0 && document.activeElement?.id === "location-search");
          setActiveSuggestion(-1);
        }
      } catch {
        // Aborted or network error â€” ignore
      }
    }, 300);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [query]);

  // â”€â”€ Init map â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [20.5937, 78.9629],
      zoom: 5,
      maxZoom: 21,
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: true,
      dragging: true,
      doubleClickZoom: false,
    });

    const esriSat = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { attribution: "Tiles &copy; Esri", maxNativeZoom: 19, maxZoom: 21, updateWhenZooming: false }
    );
    const street = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri",
        maxNativeZoom: 19,
        maxZoom: 21,
        updateWhenZooming: false,
      },
    );
    basemapLayersRef.current = { satellite: esriSat, street };
    esriSat.addTo(map);

    // â”€â”€ Click handler â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const handleMapClick = (e: L.LeafletMouseEvent) => {
      const state = drawStateRef.current;
      if (state === "COMPLETE" || state === "EXCLUSION_IDLE") return;
      if (dblClickGuardRef.current) { dblClickGuardRef.current = false; return; }

      const clickLatLng: LatLng = { lat: e.latlng.lat, lng: e.latlng.lng };

      // AUTO-CLOSE near first vertex
      if ((state === "DRAWING" || state === "EXCLUSION_DRAWING") && verticesRef.current.length >= 3) {
        const first = verticesRef.current[0];
        const firstPx = map.latLngToContainerPoint(L.latLng(first.lat, first.lng));
        const clickPx = map.latLngToContainerPoint(e.latlng);
        if (firstPx.distanceTo(clickPx) <= CLOSE_SNAP_PX) {
          if (state === "EXCLUSION_DRAWING") {
            finishExclusionPolygon(map);
          } else {
            finishPolygon(map);
          }
          return;
        }
      }

      verticesRef.current = [...verticesRef.current, clickLatLng];
      setVertexCount(verticesRef.current.length);

      const isFirst = verticesRef.current.length === 1;
      const markerIcon = state === "EXCLUSION_DRAWING"
        ? (isFirst ? exclusionFirstVertexIcon : exclusionVertexIcon)
        : (isFirst ? firstVertexIcon : vertexIcon);

      const marker = L.marker([clickLatLng.lat, clickLatLng.lng], { icon: markerIcon }).addTo(map);
      markersRef.current.push(marker);

      const coords = verticesRef.current.map((v) => [v.lat, v.lng] as [number, number]);
      if (polylineRef.current) {
        polylineRef.current.setLatLngs(coords);
      } else {
        const color = state === "EXCLUSION_DRAWING" ? "#EF4444" : "#3B82F6";
        polylineRef.current = L.polyline(coords, { color, weight: 2 }).addTo(map);
      }

      if (drawStateRef.current === "IDLE") setDrawState("DRAWING");
    };

    map.on("click", handleMapClick);

    // â”€â”€ Mousemove: rubber-band + closing preview â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    map.on("mousemove", (e: L.LeafletMouseEvent) => {
      const state = drawStateRef.current;
      if ((state !== "DRAWING" && state !== "EXCLUSION_DRAWING") || verticesRef.current.length === 0) {
        previewLineRef.current?.remove(); previewLineRef.current = null;
        closingLineRef.current?.remove(); closingLineRef.current = null;
        return;
      }

      const lastV = verticesRef.current[verticesRef.current.length - 1];
      const previewCoords: [number, number][] = [[lastV.lat, lastV.lng], [e.latlng.lat, e.latlng.lng]];

      if (previewLineRef.current) previewLineRef.current.setLatLngs(previewCoords);
      else {
        const color = state === "EXCLUSION_DRAWING" ? "#EF4444" : "#3B82F6";
        previewLineRef.current = L.polyline(previewCoords, { color, weight: 2, dashArray: "6, 8", opacity: 0.5 }).addTo(map);
      }

      if (verticesRef.current.length >= 3) {
        const firstV = verticesRef.current[0];
        const closingCoords: [number, number][] = [[e.latlng.lat, e.latlng.lng], [firstV.lat, firstV.lng]];
        if (closingLineRef.current) closingLineRef.current.setLatLngs(closingCoords);
        else {
          const color = state === "EXCLUSION_DRAWING" ? "#EF4444" : "#22C55E";
          closingLineRef.current = L.polyline(closingCoords, { color, weight: 2, dashArray: "4, 6", opacity: 0.4 }).addTo(map);
        }

        const firstPx = map.latLngToContainerPoint(L.latLng(firstV.lat, firstV.lng));
        const cursorPx = map.latLngToContainerPoint(e.latlng);
        if (firstPx.distanceTo(cursorPx) <= CLOSE_SNAP_PX) {
          closingLineRef.current?.setStyle({ opacity: 0.8, weight: 3 });
          map.getContainer().style.cursor = "pointer";
        } else {
          closingLineRef.current?.setStyle({ opacity: 0.4, weight: 2 });
          map.getContainer().style.cursor = "crosshair";
        }
      } else {
        map.getContainer().style.cursor = "crosshair";
      }
    });

    // Sync Leaflet events back to React state when interactive
    map.on("zoomend", () => {
      const currentZoom = map.getZoom();
      if (currentZoom > 3) {
        setZoom(currentZoom);
      }
    });

    map.on("moveend", () => {
      const center = map.getCenter();
      const currentZoom = map.getZoom();
      if (currentZoom > 3) {
        setSelectedCoords({ lat: center.lat, lng: center.lng });
      }
    });

    mapRef.current = map;
    setMapReady(true);
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layers = basemapLayersRef.current;
    if (!map || !layers) return;
    Object.values(layers).forEach((layer) => {
      if (map.hasLayer(layer)) map.removeLayer(layer);
    });
    layers[basemap].addTo(map);
  }, [basemap, mapReady]);

  // â”€â”€ Search & Pan â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const flyToLocation = useCallback((lat: number, lng: number, label: string) => {
    setHasSearched(true);
    setSidebarExpanded(true);
    setLocationLabel(label);
    setSelectedCoords({ lat, lng });
    setZoom(19);
    setViewMode("2d");

    // Clear any pending in-progress drawing points when navigating to a new place
    if (verticesRef.current.length > 0 && drawStateRef.current === "DRAWING") {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      verticesRef.current = [];
      setVertexCount(0);
      polylineRef.current?.remove(); polylineRef.current = null;
      previewLineRef.current?.remove(); previewLineRef.current = null;
      closingLineRef.current?.remove(); closingLineRef.current = null;
      setDrawState("IDLE");
    }

    const map = mapRef.current;
    if (map) {
      map.setView([lat, lng], 19);
    }
  }, [setViewMode]);

  // SCN-016: Pre-fill tariff when entering Step 3
  useEffect(() => {
    if (activeStep === 3 && detectedState) {
      const info = getDiscomTariff(detectedState);
      if (info) {
        setElectricityRate(info.defaultTariff);
        setDiscomName(info.discom);
      }
    }
  }, [activeStep, detectedState]);

  // â”€â”€ Geocoder lookup on query submit â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setSearchError("");
    setShowSuggestions(false);
    try {
      const { lat, lng, formatted_address, state } = await geocodeMutation.mutateAsync(query);
      flyToLocation(lat, lng, formatted_address);
      setDetectedState(state || null);
    } catch (error) {
      // Fallback geocoder lookup
      try {
        const bounds = mapRef.current?.getBounds();
        const fallbackRes = await geocodeAddress(query, bounds);
        flyToLocation(fallbackRes.lat, fallbackRes.lng, fallbackRes.label);

        // Reverse geocode fallback state detection
        const fullGeo = await reverseGeocode(fallbackRes.lat, fallbackRes.lng);
        if (fullGeo) {
          const stateMatch = fullGeo.split(", ").find(s => s.toLowerCase().includes("india") === false && s.match(/^[a-zA-Z\s]+$/));
          if (stateMatch) setDetectedState(stateMatch);
        }
      } catch (errFallback) {
        const msg = (error as Error).message || "Location not found. Try adding details like city or state name.";
        setSearchError(msg);
        toast({ title: "Search Failed", description: msg, variant: "destructive" });
      }
    } finally {
      setSearching(false);
    }
  };

  const handleSuggestionClick = (s: NominatimSuggestion) => {
    const lat = parseFloat(s.lat);
    const lng = parseFloat(s.lon);
    setQuery(s.display_name.split(", ").slice(0, 3).join(", "));

    // Attempt state extraction from address
    if (s.address?.state) {
      setDetectedState(s.address.state);
    } else {
      const stateMatch = s.display_name.split(", ").find(part => part.match(/^[a-zA-Z\s]+$/) && !part.toLowerCase().includes("india"));
      if (stateMatch) setDetectedState(stateMatch);
    }

    flyToLocation(lat, lng, s.display_name);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || suggestions.length === 0) {
      if (e.key === "Enter") handleSearch();
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSuggestion((prev) => Math.min(prev + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSuggestion((prev) => Math.max(prev - 1, -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeSuggestion >= 0 && activeSuggestion < suggestions.length) {
        handleSuggestionClick(suggestions[activeSuggestion]);
      } else {
        handleSearch();
      }
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
    }
  };

  // â”€â”€ Navigation Wizard steps handler â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const changeStep = (targetStep: number) => {
    if (targetStep > activeStep) {
      if (activeStep === 1) {
        if (polygons.length === 0) {
          toast({ title: "Outline Required", description: "Please outline your rooftop boundary first.", variant: "destructive" });
          return;
        }
      } else if (activeStep === 2) {
        if (panelCount === 0) {
          toast({ title: "No Panels Placed", description: "Rooftop settings cleared panel grids. Readjust setbacks or mounting properties.", variant: "destructive" });
          return;
        }
      }
    }
    setActiveStep(targetStep);
  };

  // â”€â”€ Layout rendering logic (Cell grid & busbars) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const redrawAllPanels = useCallback(() => {
    const map = mapRef.current;
    if (!map || polygons.length === 0) {
      if (panelLayerRef.current) {
        panelLayerRef.current.remove();
        panelLayerRef.current = null;
      }
      setPanelCount(0);
      return;
    }

    if (panelLayerRef.current) {
      panelLayerRef.current.remove();
      panelLayerRef.current = null;
    }

    const panelGroup = L.layerGroup();
    let totalPanels = 0;

    polygons.forEach((poly) => {
      const layout = computePanelLayout(poly.vertices, {
        panelType,
        alignment,
        tiltDeg,
        orientation,
        walkways,
        setbackM,
      });
      totalPanels += layout.panelCount;

      layout.panels.forEach((panel: PanelRect) => {
        // Outer panel body
        const panelPoly = L.polygon(panel.corners, {
          color: "#0F1F3D",
          fillColor: "#1a3a6e",
          fillOpacity: 0.82,
          weight: 1,
        });
        panelGroup.addLayer(panelPoly);

        // Internal cell grid lines (throttled on very large arrays to keep map buttery smooth)
        if (layout.panels.length <= 250) {
          const [tl, tr, br, bl] = panel.corners;
          const COLS = panel.isLandscape ? 10 : 3;
          const ROWS = panel.isLandscape ? 3 : 10;

          const lerp = (
            a: [number, number], b: [number, number], t: number,
          ): [number, number] => [
              a[0] + (b[0] - a[0]) * t,
              a[1] + (b[1] - a[1]) * t,
            ];

          // Vertical lines
          for (let c = 1; c < COLS; c++) {
            const t = c / COLS;
            const top = lerp(tl, tr, t);
            const bot = lerp(bl, br, t);
            panelGroup.addLayer(L.polyline([top, bot], {
              color: "#5b8fc9", weight: 0.5, opacity: 0.6,
            }));
          }

          // Horizontal lines
          for (let r = 1; r < ROWS; r++) {
            const t = r / ROWS;
            const left = lerp(tl, bl, t);
            const right = lerp(tr, br, t);
            panelGroup.addLayer(L.polyline([left, right], {
              color: "#5b8fc9", weight: 0.5, opacity: 0.6,
            }));
          }

          // Mid line busbar
          if (panel.isLandscape) {
            const midTop = lerp(tl, tr, 0.5);
            const midBot = lerp(bl, br, 0.5);
            panelGroup.addLayer(L.polyline([midTop, midBot], {
              color: "#a8c8f0", weight: 1, opacity: 0.8,
            }));
          } else {
            const midLeft = lerp(tl, bl, 0.5);
            const midRight = lerp(tr, br, 0.5);
            panelGroup.addLayer(L.polyline([midLeft, midRight], {
              color: "#a8c8f0", weight: 1, opacity: 0.8,
            }));
          }
        }
      });
    });

    panelGroup.addTo(map);
    panelLayerRef.current = panelGroup;
    setPanelCount(totalPanels);
  }, [polygons, panelType, alignment, tiltDeg, orientation, walkways, setbackM]);

  // Redraw panels reactive to settings and polygons
  useEffect(() => {
    redrawAllPanels();
  }, [redrawAllPanels]);

  // â”€â”€ Drawing controllers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleDeleteLast = useCallback(() => {
    if (verticesRef.current.length === 0) return;
    verticesRef.current = verticesRef.current.slice(0, -1);
    setVertexCount(verticesRef.current.length);
    markersRef.current.pop()?.remove();

    if (verticesRef.current.length > 0) {
      const coords = verticesRef.current.map((v) => [v.lat, v.lng] as [number, number]);
      polylineRef.current?.setLatLngs(coords);
    } else {
      polylineRef.current?.remove(); polylineRef.current = null;
      previewLineRef.current?.remove(); previewLineRef.current = null;
      closingLineRef.current?.remove(); closingLineRef.current = null;
      setDrawState("IDLE");
    }
  }, []);

  const clearDrawing = useCallback(() => {
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    verticesRef.current = [];
    setVertexCount(0);
    polylineRef.current?.remove(); polylineRef.current = null;
    previewLineRef.current?.remove(); previewLineRef.current = null;
    closingLineRef.current?.remove(); closingLineRef.current = null;
    polygonRef.current?.remove(); polygonRef.current = null;

    // Clear completed polygons
    polygons.forEach((p) => p.polygonLayer.remove());
    setPolygons([]);

    // Clear exclusion zones
    exclusionZones.forEach((ez) => ez.polygonLayer.remove());
    setExclusionZones([]);

    setArea(null);
    setAreaWarning(null);
    setDrawState("IDLE");
    setFootprintSource("none");

    if (panelLayerRef.current) {
      panelLayerRef.current.remove();
      panelLayerRef.current = null;
    }
    setPanelCount(0);
    setShadingNote(null);
  }, [polygons, exclusionZones]);

  const removePolygon = (id: string) => {
    setPolygons((prev) => {
      const match = prev.find((p) => p.id === id);
      match?.polygonLayer.remove();
      const next = prev.filter((p) => p.id !== id);
      const totalArea = next.reduce((sum, p) => sum + p.area, 0);
      setArea(next.length > 0 ? totalArea : null);
      if (next.length > 0 && totalArea < MIN_AREA_M2) {
        setAreaWarning(`Total area is only ${totalArea} m². Minimum is ${MIN_AREA_M2} m² for accurate analysis.`);
      } else {
        setAreaWarning(null);
      }
      if (next.length === 0) {
        panelLayerRef.current?.remove();
        panelLayerRef.current = null;
        setPanelCount(0);
        setDrawState("IDLE");
      }
      return next;
    });
  };

  const finishPolygon = useCallback((map?: L.Map) => {
    const m = map || mapRef.current;
    if (!m || verticesRef.current.length < 3) return;

    polylineRef.current?.remove(); polylineRef.current = null;
    previewLineRef.current?.remove(); previewLineRef.current = null;
    closingLineRef.current?.remove(); closingLineRef.current = null;
    m.getContainer().style.cursor = "";

    const coords = verticesRef.current.map((v) => [v.lat, v.lng] as [number, number]);

    setPolygons((prev) => {
      const color = POLYGON_COLORS[prev.length % POLYGON_COLORS.length];
      const polygonLayer = L.polygon(coords, {
        color, fillColor: color, fillOpacity: 0.15, weight: 2.5,
      }).addTo(m);

      const calculatedArea = calcAreaM2(verticesRef.current);

      const newPoly = {
        id: `poly_${Date.now()}`,
        vertices: [...verticesRef.current],
        area: calculatedArea,
        polygonLayer,
      };

      const next = [...prev, newPoly];
      const totalArea = next.reduce((sum, p) => sum + p.area, 0);
      setArea(totalArea);
      setFootprintSource((src) => (src === "none" ? "manual" : src));
      if (totalArea < MIN_AREA_M2) {
        setAreaWarning(`Total area is only ${totalArea} mÂ². Minimum is ${MIN_AREA_M2} mÂ² for accurate analysis.`);
      } else {
        setAreaWarning(null);
      }
      return next;
    });

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];
    verticesRef.current = [];
    setVertexCount(0);
    setDrawState("IDLE");
  }, []);

  const handleSwitchTo3D = useCallback(() => {
    if (drawStateRef.current === "DRAWING") {
      if (verticesRef.current.length >= 3) {
        finishPolygon();
      } else {
        markersRef.current.forEach((m) => m.remove());
        markersRef.current = [];
        verticesRef.current = [];
        setVertexCount(0);
        polylineRef.current?.remove(); polylineRef.current = null;
        previewLineRef.current?.remove(); previewLineRef.current = null;
        closingLineRef.current?.remove(); closingLineRef.current = null;
        setDrawState("IDLE");
      }
    }
    setViewMode("3d");
  }, [finishPolygon, setViewMode]);

  const finishExclusionPolygon = useCallback((map?: L.Map) => {
    const m = map || mapRef.current;
    if (!m || verticesRef.current.length < 3) return;

    polylineRef.current?.remove(); polylineRef.current = null;
    previewLineRef.current?.remove(); previewLineRef.current = null;
    closingLineRef.current?.remove(); closingLineRef.current = null;
    m.getContainer().style.cursor = "";

    const coords = verticesRef.current.map((v) => [v.lat, v.lng] as [number, number]);
    const calculatedArea = calcAreaM2(verticesRef.current);
    const id = `exclusion_${Date.now()}`;

    setExclusionZones((prev) => {
      const polygonLayer = L.polygon(coords, {
        color: "#EF4444", fillColor: "#EF4444", fillOpacity: 0.4, weight: 2.5,
      }).addTo(m);

      polygonLayer.on("click", (e) => {
        L.popup()
          .setLatLng(e.latlng)
          .setContent(() => {
            const btn = document.createElement("button");
            btn.innerHTML = "âŒ Remove Obstacle";
            btn.style.cssText = "padding: 6px 12px; background: #ef4444; color: white; border: none; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 11px;";
            btn.onclick = () => {
              polygonLayer.remove();
              setExclusionZones((old) => old.filter((ez) => ez.id !== id));
              m.closePopup();
            };
            return btn;
          })
          .openOn(m);
      });

      const newEx = {
        id,
        vertices: [...verticesRef.current],
        area: calculatedArea,
        polygonLayer,
      };
      return [...prev, newEx];
    });

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];
    verticesRef.current = [];
    setVertexCount(0);
    setDrawState("EXCLUSION_IDLE");
  }, []);

  const handleDoneDrawing = () => {
    if (polygons.length === 0) return;
    const totalArea = polygons.reduce((sum, p) => sum + p.area, 0);
    const totalExclusionArea = exclusionZones.reduce((sum, p) => sum + p.area, 0);
    const centroid = calcCentroid(polygons.flatMap((p) => p.vertices));

    reverseGeocode(centroid.lat, centroid.lng).then((label) => {
      setLocationLabel(label);
      nearbyOsmBuildings(centroid.lat, centroid.lng, 50)
        .then((others) => {
          const AZIMUTH_DEGREES: Record<Azimuth, number> = {
            N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315
          };
          const roofAzimuthDeg = AZIMUTH_DEGREES[azimuth] ?? 180;
          const loss = calcHorizonShadingLoss(centroid.lat, centroid.lng, others, roofAzimuthDeg);

          useScanStore.getState().setComputedShadingLoss(loss);
          useScanStore.getState().setNearbyStructuresCount(others.length);

          const pct = (loss * 100).toFixed(1);
          if (others.length === 0) {
            setShadingNote("Open exposure — no nearby buildings detected.");
          } else if (loss > 0) {
            setShadingNote(`Computed Shading Loss: ${pct}% based on ${others.length} nearby structures.`);
          } else {
            setShadingNote(`Minimal shading expected (0.0% calculated) from ${others.length} nearby structures.`);
          }

          useScanStore.getState().setScanInput({
            address: label,
            lat: centroid.lat,
            lng: centroid.lng,
            roofPolygon: polygons.map((p) => ({
              type: "Polygon" as const,
              coordinates: [p.vertices.map((v) => [v.lng, v.lat] as [number, number])],
            })),
            roofAreaM2: totalArea,
            exclusionAreaM2: totalExclusionArea,
            exclusionZones: exclusionZones.map((ez) => ez.vertices),
            computedShadingLoss: loss,
            nearbyStructuresCount: others.length,
            source: footprintSource,
            isExplicitlyFlat,
          });
        })
        .catch(() => {
          useScanStore.getState().setScanInput({
            address: label,
            lat: centroid.lat,
            lng: centroid.lng,
            roofPolygon: polygons.map((p) => ({
              type: "Polygon" as const,
              coordinates: [p.vertices.map((v) => [v.lng, v.lat] as [number, number])],
            })),
            roofAreaM2: totalArea,
            exclusionAreaM2: totalExclusionArea,
            exclusionZones: exclusionZones.map((ez) => ez.vertices),
            computedShadingLoss: useScanStore.getState().computedShadingLoss,
            nearbyStructuresCount: useScanStore.getState().nearbyStructuresCount,
            source: footprintSource,
            isExplicitlyFlat,
          });
        });

      useScanStore.getState().setExclusionZones(exclusionZones.map((ez) => ez.vertices));
      useScanStore.getState().setExclusionAreaM2(totalExclusionArea);
    });

    setDrawState("COMPLETE");
    setActiveStep(1);
  };

  const handleDoneExclusion = () => {
    const totalArea = polygons.reduce((sum, p) => sum + p.area, 0);
    const totalExclusionArea = exclusionZones.reduce((sum, p) => sum + p.area, 0);
    const centroid = calcCentroid(polygons.flatMap((p) => p.vertices));

    reverseGeocode(centroid.lat, centroid.lng).then((label) => {
      setLocationLabel(label);

      // Auto-detect shading from nearby buildings when confirming manual/other drawings
      nearbyOsmBuildings(centroid.lat, centroid.lng, 50)
        .then((others) => {
          const AZIMUTH_DEGREES: Record<Azimuth, number> = {
            N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315
          };
          const roofAzimuthDeg = AZIMUTH_DEGREES[azimuth] ?? 180;
          const loss = calcHorizonShadingLoss(centroid.lat, centroid.lng, others, roofAzimuthDeg);

          useScanStore.getState().setComputedShadingLoss(loss);
          useScanStore.getState().setNearbyStructuresCount(others.length);

          const pct = (loss * 100).toFixed(1);
          if (others.length === 0) {
            setShadingNote("Open exposure â€” no nearby buildings detected.");
          } else if (loss > 0) {
            setShadingNote(`Computed Shading Loss: ${pct}% based on ${others.length} nearby structures.`);
          } else {
            setShadingNote(`Minimal shading expected (0.0% calculated) from ${others.length} nearby structures.`);
          }

          useScanStore.getState().setScanInput({
            address: label,
            lat: centroid.lat,
            lng: centroid.lng,
            roofPolygon: polygons.map((p) => ({
              type: "Polygon" as const,
              coordinates: [p.vertices.map((v) => [v.lng, v.lat] as [number, number])],
            })),
            roofAreaM2: totalArea,
            exclusionAreaM2: totalExclusionArea,
            exclusionZones: exclusionZones.map((ez) => ez.vertices),
            computedShadingLoss: loss,
            nearbyStructuresCount: others.length,
            source: footprintSource,
            isExplicitlyFlat,
          });
        })
        .catch(() => {
          useScanStore.getState().setScanInput({
            address: label,
            lat: centroid.lat,
            lng: centroid.lng,
            roofPolygon: polygons.map((p) => ({
              type: "Polygon" as const,
              coordinates: [p.vertices.map((v) => [v.lng, v.lat] as [number, number])],
            })),
            roofAreaM2: totalArea,
            exclusionAreaM2: totalExclusionArea,
            exclusionZones: exclusionZones.map((ez) => ez.vertices),
            computedShadingLoss: useScanStore.getState().computedShadingLoss,
            nearbyStructuresCount: useScanStore.getState().nearbyStructuresCount,
            source: footprintSource,
            isExplicitlyFlat,
          });
        });

      useScanStore.getState().setExclusionZones(exclusionZones.map((ez) => ez.vertices));
      useScanStore.getState().setExclusionAreaM2(totalExclusionArea);
    });

    setDrawState("COMPLETE");
    setActiveStep(1);
  };

  // â”€â”€ Trigger URL Search on Mount â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    const qParam = searchParams.get("q");
    if (qParam && mapRef.current) {
      setQuery(qParam);
      setSearching(true);
      setSearchError("");
      geocodeAsync(qParam)
        .then(({ lat, lng, formatted_address, state }) => {
          flyToLocation(lat, lng, formatted_address);
          setDetectedState(state || null);
        })
        .catch(() => {
          // Fallback geocoder lookup
          geocodeAddress(qParam, mapRef.current?.getBounds())
            .then((res) => {
              flyToLocation(res.lat, res.lng, res.label);
              reverseGeocode(res.lat, res.lng).then((fullGeo) => {
                const stateMatch = fullGeo.split(", ").find(s => !s.toLowerCase().includes("india") && s.match(/^[a-zA-Z\s]+$/));
                if (stateMatch) setDetectedState(stateMatch);
              });
            })
            .catch((err) => {
              setSearchError(err.message || "Location not found.");
            });
        })
        .finally(() => {
          setSearching(false);
        });
    }
  }, [searchParams, flyToLocation, geocodeAsync, mapReady]);

  // â”€â”€ Photo Estimator import area â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handlePhotoAreaAccept = useCallback((areaM2: number) => {
    const map = mapRef.current;
    if (!map) return;
    clearDrawing();
    setFootprintSource("photo");
    const center = map.getCenter();
    const side = Math.sqrt(areaM2);
    const halfLat = (side / 2) / 110540;
    const halfLng = (side / 2) / (111320 * Math.cos(center.lat * Math.PI / 180));
    const corners: LatLng[] = [
      { lat: center.lat + halfLat, lng: center.lng - halfLng },
      { lat: center.lat + halfLat, lng: center.lng + halfLng },
      { lat: center.lat - halfLat, lng: center.lng + halfLng },
      { lat: center.lat - halfLat, lng: center.lng - halfLng },
    ];
    verticesRef.current = corners;
    setVertexCount(4);
    corners.forEach((v, i) => {
      const marker = L.marker([v.lat, v.lng], { icon: i === 0 ? firstVertexIcon : vertexIcon }).addTo(map);
      markersRef.current.push(marker);
    });
    finishPolygon(map);
    trackPolygonCompleted(areaM2);
    toast({ title: "Area imported", description: `${areaM2} mÂ² from your photo.` });
  }, [clearDrawing, finishPolygon, toast]);

  // â”€â”€ OSM building boundary detector â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleAutoDetect = useCallback(async () => {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    setAutoDetecting(true);
    try {
      const result = await detectBuildingAt(center.lat, center.lng, 30);
      if (!result || result.polygon.length < 3) {
        toast({
          title: "No building found",
          description: "Zoom in closer to a roof, then try again â€” or trace it manually.",
          variant: "destructive",
        });
        return;
      }
      clearDrawing();
      setFootprintSource("osm");
      const ring = result.polygon[0].lat === result.polygon[result.polygon.length - 1].lat
        && result.polygon[0].lng === result.polygon[result.polygon.length - 1].lng
        ? result.polygon.slice(0, -1)
        : result.polygon;
      verticesRef.current = ring.map((p) => ({ lat: p.lat, lng: p.lng }));
      setVertexCount(verticesRef.current.length);
      verticesRef.current.forEach((v, i) => {
        const marker = L.marker([v.lat, v.lng], { icon: i === 0 ? firstVertexIcon : vertexIcon }).addTo(map);
        markersRef.current.push(marker);
      });
      finishPolygon(map);

      nearbyOsmBuildings(center.lat, center.lng, 50)
        .then((others) => {
          const AZIMUTH_DEGREES: Record<Azimuth, number> = {
            N: 0,
            NE: 45,
            E: 90,
            SE: 135,
            S: 180,
            SW: 225,
            W: 270,
            NW: 315
          };
          const roofAzimuthDeg = AZIMUTH_DEGREES[azimuth] ?? 180;
          const loss = calcHorizonShadingLoss(center.lat, center.lng, others, roofAzimuthDeg);
          useScanStore.getState().setComputedShadingLoss(loss);
          useScanStore.getState().setNearbyStructuresCount(others.length);

          if (others.length === 0) {
            setShadingNote("Open exposure â€” no nearby buildings detected.");
            return;
          }

          const pct = (loss * 100).toFixed(1);
          if (loss > 0) {
            setShadingNote(`Computed Shading Loss: ${pct}% based on ${others.length} nearby structures.`);
          } else {
            setShadingNote(`Minimal shading expected (0.0% calculated) from ${others.length} nearby structures.`);
          }
        })
        .catch(() => { });

      toast({
        title: "Roof detected",
        description: `${ring.length}-vertex outline from OpenStreetMap.`,
      });
    } catch (err) {
      toast({
        title: "Auto-detect failed",
        description: (err as Error).message || "Try zooming closer or tracing manually.",
        variant: "destructive",
      });
    } finally {
      setAutoDetecting(false);
    }
  }, [clearDrawing, finishPolygon, toast]);

  // â”€â”€ GPS Geolocation finder â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleLocateMe = useCallback(() => {
    if (!("geolocation" in navigator)) {
      toast({ title: "Location not supported", description: "Your browser doesn't support geolocation.", variant: "destructive" });
      return;
    }
    setLocating(true);
    setLocationError("");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        let label = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

        const map = mapRef.current;
        if (map) {
          if (locationDotMarker) locationDotMarker.remove();
          const mark = L.marker([lat, lng], { icon: locationDotIcon }).addTo(map);
          setLocationDotMarker(mark);
        }

        try { label = await reverseGeocode(lat, lng); } catch { /* ignore */ }

        // Detect state for discom rates
        const stateMatch = label.split(", ").find(s => !s.toLowerCase().includes("india") && s.match(/^[a-zA-Z\s]+$/));
        if (stateMatch) setDetectedState(stateMatch);

        flyToLocation(lat, lng, label);
        toast({ title: "Location found", description: label });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        const msg = err.code === 1
          ? "Permission denied. Allow location access in browser settings."
          : err.code === 2
            ? "Location unavailable. Search for your address instead."
            : "Location request timed out.";
        setLocationError(msg);
        toast({ title: "Geolocation Failed", description: msg, variant: "destructive" });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, [flyToLocation, locationDotMarker, toast]);

  // â”€â”€ Calculation execution â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleCalculate = async () => {
    const totalArea = polygons.reduce((sum, p) => sum + p.area, 0);
    if (polygons.length === 0 || totalArea < MIN_AREA_M2) {
      setCalcError(`Area is too small (${totalArea} mÂ²). Please draw a larger rooftop (minimum ${MIN_AREA_M2} mÂ²).`);
      return;
    }
    setShowLoadingOverlay(true);
    setLoaderProgress(0);
    calculationDoneRef.current = false;
    setPendingNavigationUrl("");
    setCalculating(true);
    setCalcError(null);

    try {
      const centroid = calcCentroid(polygons.flatMap((p) => p.vertices));
      trackPolygonCompleted(totalArea);
      trackConfigStepCompleted(3);
      const primaryPolygon = polygons[0].vertices;
      const polygonValidation = validateRoofPolygon(primaryPolygon);
      if (!polygonValidation.valid) throw new Error(polygonValidation.reason);
      let rooftopAnalysis: RooftopAnalysis;
      try {
        const response = await fetch("/api/rooftop-analysis", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ polygon: primaryPolygon }),
        });
        const payload = await response.json();
        if (!response.ok && response.status !== 503) throw new Error(payload.error || "Rooftop obstruction analysis failed");
        rooftopAnalysis = payload;
      } catch (error) {
        rooftopAnalysis = {
          status: "failed", provider: null, obstructions: [], assumptions: [],
          message: error instanceof Error ? error.message : "Rooftop obstruction analysis failed",
        };
      }

      const irradiance = await fetchSolarIrradiance(centroid.lat, centroid.lng);
      setIsOfflineFallback(irradiance.source === "REGIONAL_FALLBACK");

      // Tilt + azimuth correction applied to PSH
      const tiltFactor = calcTiltAzimuthFactor(tiltDeg, azimuth);
      const correctedPsh = irradiance.peakSunHours * tiltFactor;

      const panelWattage = panelType === "premium" ? 550 : 450;
      const customCapacityKw = panelCount > 0
        ? Math.round((panelCount * panelWattage / 1000) * 100) / 100
        : undefined;

      const totalExclusionArea = exclusionZones.reduce((sum, p) => sum + p.area, 0);

      const analysis: SolarAnalysis = runFullCalculation(totalArea, correctedPsh, {
        electricityRate,
        irradianceSource: irradiance.source,
        monthlyIrradiance: irradiance.monthlyValues,
        customCapacityKw,
        panelCount: panelCount > 0 ? panelCount : undefined,
        panelType,
        alignment,
        tiltDeg,
        orientation,
        walkways,
        setbackM,
        pitchDegrees,
        exclusionAreaM2: totalExclusionArea,
        shading,
        computedShadingLoss: useScanStore.getState().computedShadingLoss,
        ws10m: irradiance.ws10m,
        t2m: irradiance.t2m,
      });

      // Battery BESS recommendation sized against daily generation output
      const battery = recommendBattery(analysis.energy.dailyKwh, backupMode);

      // Discom detection
      const discomInfo = detectedState ? getDiscomTariff(detectedState) : null;

      const fullResult = {
        ...analysis,
        location: {
          lat: centroid.lat,
          lng: centroid.lng,
          label: locationLabel || `${centroid.lat.toFixed(4)}, ${centroid.lng.toFixed(4)}`,
        },
        panelCount,
        roof: {
          tilt: tiltDeg,
          azimuth,
          tiltFactor,
          sectionsCount: polygons.length,
          totalAreaM2: totalArea,
        },
        discom: discomInfo ? { name: discomInfo.discom, autoDetectedRate: discomInfo.defaultTariff } : undefined,
        battery,
        source: footprintSource,
        isExplicitlyFlat,
        rooftopAnalysis,
      };

      const panelWattageValue = (panelType === "premium" ? 550 : 450) as 450 | 550;

      const scanInput = {
        address: locationLabel || `${centroid.lat.toFixed(4)}, ${centroid.lng.toFixed(4)}`,
        lat: centroid.lat,
        lng: centroid.lng,
        roofPolygon: polygons.map((p) => ({
          type: "Polygon" as const,
          coordinates: [p.vertices.map((v) => [v.lng, v.lat] as [number, number])],
        })),
        roofAreaM2: totalArea,
        pitchDegrees,
        exclusionAreaM2: totalExclusionArea,
        exclusionZones: exclusionZones.map((ez) => ez.vertices),
        computedShadingLoss: useScanStore.getState().computedShadingLoss,
        nearbyStructuresCount: useScanStore.getState().nearbyStructuresCount,
        source: footprintSource,
        isExplicitlyFlat,
      };

      const panelConfig = {
        tiltAngle: tiltDeg,
        setbackM,
        walkwayM: walkways ? 0.8 : 0,
        panelWattage: panelWattageValue,
        orientation: orientation === "auto" ? "portrait" : orientation,
        rowAlignment: (alignment === "south" ? "geographical_south" : "roof_perimeter") as "geographical_south" | "roof_perimeter",
        panelCount,
        systemKwp: analysis.energy.installedCapacityKw,
        shading,
      };

      const tariff = { tariffPerKwh: electricityRate };

      // Calculate shading loss to store based on selection
      let shadingLossVal = 0;
      let shadingSourceVal: 'auto' | 'manual' = 'auto';
      if (shading === 'auto') {
        shadingLossVal = useScanStore.getState().computedShadingLoss ?? 0;
        shadingSourceVal = 'auto';
      } else {
        shadingSourceVal = 'manual';
        if (shading === 'none') shadingLossVal = 0.0;
        else if (shading === 'partial') shadingLossVal = 0.15;
        else if (shading === 'heavy') shadingLossVal = 0.30;
      }
      useScanStore.getState().setShadingSource(shadingSourceVal);
      useScanStore.getState().setShadingLoss(shadingLossVal);

      useScanStore.getState().setScanInput(scanInput);
      useScanStore.getState().setPanelConfig(panelConfig);
      useScanStore.getState().setTariff(tariff);
      useScanStore.getState().setPitchDegrees(pitchDegrees);
      useScanStore.getState().setFullAnalysis(fullResult);

      // Hydrate sessionStorage for remote i18n & AR pages
      sessionStorage.setItem("sunpower-results", JSON.stringify(fullResult));

      setCalculating(false);

      // Encode scan configuration URL payload
      const encoded = encodeScanToUrl(scanInput, panelConfig, tariff);
      setPendingNavigationUrl(`/results?scan=${encoded}`);
      calculationDoneRef.current = true;
    } catch (error) {
      setShowLoadingOverlay(false);
      setCalculating(false);
      let errorMsg = "Something went wrong. Please try again.";
      if (error instanceof SolarCalcError) errorMsg = error.message;
      else if ((error as Error).message) errorMsg = (error as Error).message;
      setCalcError(errorMsg);
      toast({ title: "Calculation Failed", description: errorMsg, variant: "destructive" });
    }
  };

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();

  const handleHeadingChange = useCallback((headingDeg: number, isAuto?: boolean) => {
    // True 3D camera (Map3DElement) renders genuine 3D perspective, tilt, and heading natively.
    if (mapContainerRef.current) {
      mapContainerRef.current.style.transform = "";
    }
  }, []);

  return (
    <TooltipProvider>
      <div className="professional-product-ui relative w-full h-[calc(100dvh-2*clamp(6px,1.1vw,14px))] flex flex-col overflow-hidden bg-[#f5f1e8]" role="main" aria-label="Rooftop Solar Map">
        {/* SCN-009: Mobile Interstitial warning banner */}
        {isMobile && !mobileWarningDismissed && (
          <Alert className="rounded-none border-b border-border bg-amber-500/10 dark:bg-amber-500/5 text-foreground px-4 py-3 shrink-0 flex items-start justify-between gap-3 animate-in slide-in-from-top-full duration-300 z-[3000]">
            <div className="flex gap-3 items-start">
              <Monitor className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <AlertTitle className="text-xs font-extrabold uppercase tracking-wide">Best experienced on desktop</AlertTitle>
                <AlertDescription className="text-[11px] leading-normal text-muted-foreground mt-0.5">
                  The map editor works best on a desktop or tablet. You can still continue, but tracing your roof may be harder on a small screen.
                </AlertDescription>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 rounded-lg text-muted-foreground hover:text-foreground shrink-0 hover:bg-muted"
              onClick={dismissMobileWarning}
              type="button"
              aria-label="Dismiss warning"
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          </Alert>
        )}

        {/* Map layout wrapper */}
        <div className="relative flex-1 w-full h-full overflow-hidden">



          {/* â”€â”€ Floating Controls Bar (Home & Logo Branding) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
          <div className="absolute top-5 left-4 z-[1000] flex items-center gap-1.5">
            <button
              onClick={() => navigate("/")}
              className="flex items-center gap-2.5 h-10 px-3.5 bg-[#fffdf8]/95 backdrop-blur-md border border-[#17140f]/22 shadow-[0_14px_30px_-16px_rgba(60,30,10,0.35)] hover:border-[#e5452b] active:scale-[0.98] transition-all cursor-pointer text-[#17140f]"
              aria-label="Back to Home"
            >
              <svg width="24" height="19" viewBox="18 26 64 45" fill="none" aria-hidden="true" className="shrink-0">
                <path d="M 21.5 67 L 58.5 30 L 76.5 48 L 67.1 48 L 58.5 39.4 L 30.9 67 Z" fill="#17140f" />
                <polygon points="55,49 65.5,49 57.5,57 47,57" fill="#FF6600" />
                <polygon points="67.5,49 78,49 70,57 59.5,57" fill="#FF6600" />
                <polygon points="47,59 57.5,59 49.5,67 39,67" fill="#FF6600" />
              </svg>
              <span className="hidden sm:inline text-[14px] font-semibold tracking-[-0.015em] text-[#17140f]">
                SolarScan <span className="text-[#e5452b]">AI</span>
              </span>
            </button>
          </div>

          {/* ── Floating Auth Controls (Tessel Style) ─── */}
          <div className="hidden sm:flex absolute top-5 right-4 z-[1000] items-center gap-2">
            {user ? (
              <div className="flex items-center gap-1 bg-[#fffdf8]/95 backdrop-blur-md border border-[#17140f]/22 p-1 shadow-[0_14px_30px_-16px_rgba(60,30,10,0.3)]">
                <button
                  onClick={() => navigate("/my-scans")}
                  className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6d665a] hover:text-[#17140f] bg-transparent border-none cursor-pointer transition-colors"
                >
                  My Scans
                </button>
                <button
                  onClick={() => navigate("/settings")}
                  className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6d665a] hover:text-[#17140f] bg-transparent border-none cursor-pointer transition-colors"
                >
                  Settings
                </button>
                <button
                  onClick={signOut}
                  className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6d665a] hover:text-[#c9341c] bg-transparent border-none cursor-pointer transition-colors"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigate("/auth/signin")}
                  className="flex items-center justify-center h-[38px] px-4 bg-[#fffdf8]/95 backdrop-blur-md border border-[#17140f]/22 shadow-[0_14px_30px_-16px_rgba(60,30,10,0.3)] hover:border-[#e5452b] hover:text-[#17140f] text-[#6d665a] font-mono text-[10.5px] uppercase tracking-[0.14em] active:scale-95 transition-all cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  onClick={() => navigate("/contact")}
                  className="ts-split-btn shadow-[0_14px_30px_-16px_rgba(60,30,10,0.3)]"
                >
                  <span className="ts-split-btn__l">Talk to us</span>
                  <span className="ts-split-btn__a">→</span>
                </button>
              </div>
            )}
          </div>

          {/* ── Breadcrumbs (Tessel Mono) ── */}
          <div className="absolute top-5 left-[190px] z-[1000] hidden xl:flex items-center h-[38px] bg-[#fffdf8]/95 backdrop-blur-md border border-[#17140f]/22 px-3.5 shadow-[0_14px_30px_-16px_rgba(60,30,10,0.28)]">
            <Breadcrumb>
              <BreadcrumbList className="font-mono text-[10px] uppercase tracking-[0.14em]">
                <BreadcrumbItem>
                  <BreadcrumbLink onClick={() => navigate("/")} className="cursor-pointer text-[#6d665a] hover:text-[#e5452b] transition-colors">Home</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage className="text-[#17140f] font-semibold">Rooftop Desk</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          {/* â”€â”€ Leaflet map satellite layer â”€â”€ */}
          <div
            ref={mapContainerRef}
            className="absolute inset-0 z-[2]"
            data-tour="map-canvas"
            role="application"
            aria-label="Interactive satellite map"
          />

          <Google3DView
            center={
              polygons.length > 0
                ? calcCentroid(polygons.flatMap((p) => p.vertices))
                : verticesRef.current.length > 0
                  ? calcCentroid(verticesRef.current)
                  : selectedCoords ||
                    (mapRef.current
                      ? { lat: mapRef.current.getCenter().lat, lng: mapRef.current.getCenter().lng }
                      : null)
            }
            zoom={zoom > 3 ? zoom : 19}
            roofVertices={Math.max(
              3,
              polygons.reduce((total, polygon) => total + polygon.vertices.length, 0) ||
                verticesRef.current.length ||
                4
            )}
            roofPolygons={
              polygons.length > 0
                ? polygons.map((p) => p.vertices)
                : verticesRef.current.length >= 3
                  ? [verticesRef.current]
                  : []
            }
            exclusionZones={exclusionZones.map((ez) => ez.vertices)}
            panelTiltDeg={tiltDeg}
            boundarySetbackM={setbackM}
            maintenanceWalkways={walkways}
            panelType={panelType}
            panelAlignment={alignment}
            panelOrientation={orientation}
            className={viewMode === "3d" ? "absolute inset-0 z-[3]" : "hidden"}
            autoRotate={false}
            onHeadingChange={handleHeadingChange}
            onSwitchTo2D={() => setViewMode("2d")}
          />

          {/* ── 3D Globe View Overlay ── */}
          {/* ── Search Bar with Autocomplete suggestions ── */}
          <div
            ref={searchContainerRef}
            data-tour="location-search"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-[max(1rem,env(safe-area-inset-top))] sm:top-6 left-14 sm:left-1/2 right-3 sm:right-auto sm:-translate-x-1/2 sm:w-[560px] z-[1000]"
          >
            <div
              className={`flex items-center p-1 transition-all duration-200 ease-out border border-[#17140f]/25 bg-[#fffdf8] backdrop-blur-md shadow-[0_18px_40px_-18px_rgba(60,30,10,0.35)] overflow-hidden ${searchError ? "ring-2 ring-destructive" : ""
                }`}
              role="search"
              aria-label="Location search"
            >
              <div className="pl-3 text-[#6d665a]" aria-hidden="true">
                <Search className="w-4 h-4" />
              </div>
              <input
                id="location-search"
                type="text"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setSearchError(""); }}
                onKeyDown={handleSearchKeyDown}
                onFocus={() => { if (suggestions.length > 0 && query.length >= 2) setShowSuggestions(true); }}
                placeholder={t("map.searchPlaceholder", "Search address, landmark or city...")}
                className="flex-1 bg-transparent border-0 outline-none ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 px-3 py-2 text-[13.5px] font-normal text-[#17140f] placeholder:text-[#8c8374]"
                aria-label="Search for a location"
                autoComplete="off"
                role="combobox"
                aria-expanded={showSuggestions}
                aria-controls="search-suggestions"
                aria-activedescendant={activeSuggestion >= 0 ? `suggestion-${activeSuggestion}` : undefined}
              />
              {voice.supported && (
                <button
                  type="button"
                  onClick={() => {
                    if (voice.listening) voice.stop();
                    else {
                      const lang = i18n.language.startsWith("hi") ? "hi-IN"
                        : i18n.language.startsWith("mr") ? "mr-IN"
                          : i18n.language.startsWith("ta") ? "ta-IN"
                            : i18n.language.startsWith("bn") ? "bn-IN"
                              : "en-IN";
                      voice.start(lang);
                    }
                  }}
                  className={`w-9 h-9 mr-1 flex items-center justify-center shrink-0 transition-colors ${voice.listening
                    ? "text-[#e5452b] bg-[#e5452b]/10 animate-pulse"
                    : "text-[#6d665a] hover:text-[#17140f] hover:bg-[#f5f1e8]"
                    }`}
                  aria-label={voice.listening ? "Stop voice input" : "Start voice input"}
                  title={voice.listening ? "Listening… tap to stop" : "Voice search"}
                >
                  {voice.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-[#6d665a]" />}
                </button>
              )}
              <button
                type="button"
                onClick={handleSearch}
                disabled={searching}
                className="ts-split-btn disabled:opacity-70 shrink-0"
                aria-label="Search"
              >
                <span className="ts-split-btn__l">
                  {searching ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <span>{t("map.search", "Search")}</span>
                  )}
                </span>
                <span className="ts-split-btn__a">→</span>
              </button>
            </div>

            {/* Suggestions dropdown list */}
            {showSuggestions && suggestions.length > 0 && (
              <div
                id="search-suggestions"
                className="border-x border-b border-[#17140f]/22 shadow-[0_24px_48px_-20px_rgba(60,30,10,0.34)] overflow-hidden bg-[#fffdf8] text-[#17140f]"
                role="listbox"
                aria-label="Location suggestions"
              >
                {suggestions.map((s, index) => {
                  const { main, secondary } = formatSuggestion(s);
                  return (
                    <button
                      key={s.place_id}
                      id={`suggestion-${index}`}
                      onClick={() => handleSuggestionClick(s)}
                      className={`w-full text-left px-4 py-2.5 border-b flex items-start gap-3 transition-colors border-[#17140f]/10 hover:bg-[#f5f1e8] text-[#17140f] ${activeSuggestion === index ? "bg-[#f5f1e8]" : ""
                        }`}
                      role="option"
                      aria-selected={activeSuggestion === index}
                    >
                      <MapPin className="w-4 h-4 text-[#e5452b] shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-medium truncate text-[#17140f]">{main}</div>
                        {secondary && (
                          <div className="text-[10.5px] truncate mt-0.5 text-[#6d665a]">{secondary}</div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            {/* Listening notification */}
            {voice.listening && (
              <div className="mt-2 text-xs text-primary bg-card/65 border border-border/85 rounded-xl px-4 py-2.5 shadow-card flex items-center gap-2 animate-in fade-in duration-300">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
                </span>
                <span className="truncate">
                  Listening{voice.interim ? ` Â· ${voice.interim}` : "â€¦"}
                </span>
              </div>
            )}
            {voice.error && !voice.listening && (
              <div className="mt-2 text-xs text-destructive bg-card/65 border border-border/85 rounded-xl px-4 py-2.5 shadow-card">
                {voice.error}
              </div>
            )}
          </div>

          {/* ── Bottom-right floating controls bar (Tessel Cream & Ink) ── */}
          <div className="absolute bottom-20 right-3 sm:bottom-6 sm:right-4 z-[1005] flex flex-col sm:flex-row items-center gap-1.5">
            <button
              type="button"
              onClick={() => startTour(getRooftopTourPhase({ hasSearched, drawState }), true)}
              className="grid h-10 w-10 place-items-center border border-[#17140f]/22 bg-[#fffdf8]/95 text-[#17140f] shadow-[0_14px_30px_-16px_rgba(60,30,10,0.3)] backdrop-blur-md transition hover:border-[#e5452b] hover:text-[#e5452b] active:scale-[0.97] cursor-pointer"
              aria-label="Open guided tour"
              title="Open guided tour"
            >
              <HelpCircle className="h-4 w-4 text-[#e5452b]" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarExpanded((open) => !open)}
              data-tour="workspace-toggle"
              className="flex h-10 items-center gap-2 border border-[#17140f]/22 bg-[#fffdf8]/95 px-3.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#17140f] shadow-[0_14px_30px_-16px_rgba(60,30,10,0.3)] backdrop-blur-md transition hover:border-[#e5452b] active:scale-[0.97] cursor-pointer"
              aria-label={sidebarExpanded ? "Close mapping controls" : "Open mapping controls"}
            >
              <Sliders className="h-3.5 w-3.5 text-[#e5452b]" />
              <span className="hidden md:inline">{sidebarExpanded ? "Hide controls" : "Map controls"}</span>
            </button>

            <button
              onClick={handleLocateMe}
              disabled={locating}
              className="w-10 h-10 bg-[#fffdf8]/95 backdrop-blur-md border border-[#17140f]/22 shadow-[0_14px_30px_-16px_rgba(60,30,10,0.3)] flex items-center justify-center hover:border-[#e5452b] hover:text-[#e5452b] active:scale-95 transition-all disabled:opacity-60 cursor-pointer"
              aria-label="Find my location"
              title="Find my location"
            >
              {locating ? (
                <Loader2 className="w-4 h-4 text-[#e5452b] animate-spin" />
              ) : (
                <LocateFixed className="w-4 h-4 text-[#17140f] hover:text-[#e5452b] transition-colors" />
              )}
            </button>
          </div>

          {/* ── Right workspace sidebar config panel ── */}
          {!sidebarExpanded && (
            <div className="absolute bottom-20 right-4 z-[1000] hidden sm:block">
              <GisGuide
                currentStep={guideStep as 1 | 2 | 3 | 4}
                compact
                onOpenWorkspace={() => setSidebarExpanded(true)}
              />
            </div>
          )}

          <Card
            data-tour="drawing-workspace"
            className={`absolute top-[82px] bottom-[68px] right-4 w-[360px] z-[1000] border border-[#17140f]/25 shadow-[0_28px_60px_-24px_rgba(60,30,10,0.4)] flex flex-col overflow-hidden transition-[opacity,transform] duration-240 ease-out bg-[#fffdf8]/90 text-[#17140f] backdrop-blur-xl ${sidebarExpanded ? "opacity-100 translate-x-0" : "opacity-0 translate-x-[40px] pointer-events-none"
              }`}
            onMouseDown={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sidebar header */}
            <CardHeader className="px-5 py-3.5 border-b border-[#17140f]/14 bg-[#f5f1e8]/80 shrink-0">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <div className="text-[10px] font-extrabold text-[#FF6600] uppercase tracking-widest flex items-center gap-1 font-mono">
                    <Sliders className="w-3.5 h-3.5" /> Workspace Config
                  </div>
                  <CardTitle className="text-base font-extrabold text-foreground leading-tight">
                    {drawState === "COMPLETE"
                      ? `Configure Potential`
                      : drawState === "EXCLUSION_IDLE" || drawState === "EXCLUSION_DRAWING"
                        ? `Mark Obstacles (Optional)`
                        : `Trace Rooftop Boundary`}
                  </CardTitle>
                </div>
                {drawState === "COMPLETE" && (
                  <Badge variant="secondary" className="text-[9px] font-bold tracking-wider font-mono">
                    STEP {activeStep}/3
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed mt-1">
                {drawState === "COMPLETE"
                  ? `Adjust panel orientation, mounting angles, and localized rates to simulate your yield.`
                  : drawState === "EXCLUSION_IDLE" || drawState === "EXCLUSION_DRAWING"
                    ? `Mark chimneys, staircase rooms, AC units, or water tanks to subtract them from usable solar area.`
                    : `Draw the unshaded borders of your roof. Double-click the map or close the shape to finish.`}
              </p>
            </CardHeader>

            {/* Config panel body */}
            <CardContent className="px-5 py-4 flex-1 overflow-y-auto space-y-3.5 scrollbar-thin">
              {(drawState === "IDLE" || drawState === "DRAWING") && (
                <div className="space-y-4">
                  {/* Auto-detect & Photo Area — redesigned (#7) */}
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleAutoDetect}
                      disabled={autoDetecting}
                      className="w-full h-9 flex items-center justify-center gap-2 text-[11px] font-semibold rounded-xl border border-primary/30 bg-primary/5 text-primary hover:bg-primary/10 active:scale-[0.98] transition-all duration-150 disabled:opacity-50 cursor-pointer"
                    >
                      {autoDetecting ? (
                        <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Detecting your roof...</>
                      ) : (
                        <><Sparkles className="w-3.5 h-3.5" /> Auto-detect roof outline</>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoEstOpen(true)}
                      className="w-full h-9 flex items-center justify-center gap-2 text-[11px] font-semibold rounded-xl border border-border/50 bg-muted/30 text-muted-foreground hover:text-foreground hover:border-border active:scale-[0.98] transition-all duration-150 cursor-pointer"
                    >
                      <Sun className="w-3.5 h-3.5" />
                      Estimate from photo
                    </button>
                  </div>

                  {shadingNote && (
                    <div className="text-[9px] text-muted-foreground bg-muted/40 p-2.5 rounded-xl border border-border/40 leading-normal">
                      {shadingNote}
                    </div>
                  )}

                  <div className="flex gap-2 items-center text-xs text-muted-foreground border-b border-border/30 pb-2">
                    <MousePointerClick className="w-4 h-4 text-primary shrink-0" />
                    <span>Left-click on map satellite view to drop vertices.</span>
                  </div>

                  {/* Polygons drawing lists */}
                  {polygons.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex justify-between items-center text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                        <span>Rooftop Sections</span>
                        <span className="font-mono text-foreground font-bold">
                          {polygons.length} {polygons.length === 1 ? 'section' : 'sections'}
                        </span>
                      </div>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {polygons.map((poly, index) => {
                          const col = POLYGON_COLORS[index % POLYGON_COLORS.length];
                          return (
                            <div key={poly.id} className="flex justify-between items-center bg-muted/40 px-3 py-2 rounded-xl border border-border/40 animate-in fade-in duration-200">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: col }} />
                                <span className="text-xs font-semibold text-foreground truncate">Section {index + 1}</span>
                                <span className="text-[10px] text-muted-foreground font-mono">({poly.area} m²)</span>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-muted-foreground hover:text-destructive rounded-lg"
                                onClick={() => removePolygon(poly.id)}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-border/30">
                        <span className="text-xs text-muted-foreground font-medium">Accumulated Usable Area</span>
                        <span className="font-mono text-primary font-bold">
                          {polygons.reduce((sum, p) => sum + p.area, 0).toFixed(1)} m²
                        </span>
                      </div>
                    </div>
                  )}

                  {hasSearched && drawState === "IDLE" && polygons.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-6 text-center text-muted-foreground bg-muted/20 border border-dashed border-border/60 rounded-2xl">
                      <Sun className="w-8 h-8 text-primary/40 mb-2 animate-pulse" />
                      <p className="text-xs font-bold text-foreground">Awaiting Rooftop Tracing</p>
                      <p className="text-[10px] px-4 mt-0.5 leading-normal">
                        Click on your roof perimeter to place structure points. Connect them to calculate capacity.
                      </p>
                    </div>
                  )}

                  {hasSearched && drawState === "IDLE" && polygons.length > 0 && (
                    <Button
                      type="button"
                      className="w-full text-xs h-10 rounded-xl bg-foreground text-background hover:bg-foreground/90 font-bold hover:scale-[1.01] active:scale-[0.99] transition-all"
                      onClick={handleDoneDrawing}
                    >
                      Done Drawing · Proceed to Specs
                    </Button>
                  )}
                </div>
              )}

              {(drawState === "EXCLUSION_IDLE" || drawState === "EXCLUSION_DRAWING") && (
                <div className="space-y-4">
                  <div className="flex gap-2 items-center text-xs text-muted-foreground border-b border-border/30 pb-2">
                    <Info className="w-4 h-4 text-primary shrink-0" />
                    <span>Click on map to draw obstacle shapes to exclude. Click the first point to close shape.</span>
                  </div>

                  <div className="space-y-2">
                    {drawState === "EXCLUSION_IDLE" && exclusionZones.length < 6 && (
                      <Button
                        type="button"
                        className="w-full text-xs h-9 rounded-xl font-bold bg-primary text-black flex items-center justify-center gap-1.5"
                        onClick={() => {
                          setDrawState("EXCLUSION_DRAWING");
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Obstacle Zone ({exclusionZones.length}/6)
                      </Button>
                    )}
                    {drawState === "EXCLUSION_DRAWING" && (
                      <div className="text-center p-3 bg-muted/40 border border-border/40 rounded-xl">
                        <Loader2 className="w-4 h-4 animate-spin mx-auto mb-1.5 text-primary" />
                        <p className="text-xs font-bold text-foreground">Obstacle Drawing Mode Active</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">Click vertices on map. Connect back to start point to complete.</p>
                      </div>
                    )}
                  </div>

                  {exclusionZones.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex justify-between items-center text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                        <span>Obstacle Zones</span>
                        <span className="font-mono text-foreground font-bold">
                          {exclusionZones.length}/6
                        </span>
                      </div>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {exclusionZones.map((ex, index) => (
                          <div key={ex.id} className="flex justify-between items-center bg-red-500/5 px-3 py-2 rounded-xl border border-red-500/25 animate-in fade-in duration-200">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-2.5 h-2.5 rounded-sm shrink-0 bg-red-500" />
                              <span className="text-xs font-semibold text-foreground truncate">Obstacle {index + 1}</span>
                              <span className="text-[10px] text-muted-foreground font-mono">({ex.area} m²)</span>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-muted-foreground hover:text-destructive rounded-lg"
                              onClick={() => {
                                ex.polygonLayer.remove();
                                setExclusionZones((prev) => prev.filter((ez) => ez.id !== ex.id));
                              }}
                            >
                              <X className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-border/30">
                        <span className="text-xs text-muted-foreground font-medium">Total Obstacle Area</span>
                        <span className="font-mono text-red-400 font-bold">
                          {exclusionZones.reduce((sum, p) => sum + p.area, 0).toFixed(1)} m²
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Stepper Header — unlocked when rooftop is mapped */}
              <div className={`border-t border-border mt-3 pt-4 pb-2 transition-all duration-300 ${polygons.length === 0 ? "opacity-40 pointer-events-none" : ""
                }`}>
                {polygons.length === 0 && (
                  <p className="text-[9px] text-muted-foreground text-center mb-3 font-medium">
                    🔒 Map your rooftop to unlock configuration
                  </p>
                )}
                <div className="flex items-center justify-between px-1">
                  {[
                    { num: 1, label: "Surface" },
                    { num: 2, label: "Panels" },
                    { num: 3, label: "Tariff" }
                  ].map((step) => {
                    const isActive = activeStep === step.num;
                    const isCompleted = activeStep > step.num;
                    return (
                      <button
                        key={step.num}
                        onClick={() => polygons.length > 0 && changeStep(step.num)}
                        className="flex flex-col items-center gap-1 group focus:outline-none flex-1 relative"
                        type="button"
                        disabled={polygons.length === 0}
                      >
                        <div className="flex items-center w-full justify-center relative">
                          <div className="h-[2px] absolute left-0 right-0 top-1/2 -translate-y-1/2 z-0" style={{
                            left: step.num === 1 ? '50%' : '0%',
                            right: step.num === 3 ? '50%' : '0%',
                            backgroundColor: isCompleted ? '#22C55E' : 'rgba(120, 120, 120, 0.2)'
                          }} />
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold transition-all duration-300 relative z-10 ${isActive && polygons.length > 0
                              ? "bg-gradient-to-br from-primary to-amber-500 text-black shadow-[0_0_12px_rgba(255,107,0,0.4)] ring-4 ring-primary/25 scale-110"
                              : isCompleted
                                ? "bg-emerald-500 text-white shadow-[0_0_10px_rgba(34,197,94,0.3)]"
                                : "bg-muted text-muted-foreground group-hover:bg-muted/80"
                              }`}
                          >
                            {isCompleted ? <Check className="w-3.5 h-3.5" /> : step.num}
                          </div>
                        </div>
                        <span
                          className={`text-[9px] font-extrabold uppercase tracking-wider transition-colors duration-300 mt-1.5 ${isActive && polygons.length > 0 ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                            }`}
                        >
                          {step.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Stepper Active Content */}
              <div className="mt-3">
                {/* Step 1: Surface Geometry */}
                {activeStep === 1 && (drawState === "COMPLETE" || polygons.length > 0) && (
                  <div data-tour="surface-config" className="space-y-4 pt-1 pb-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    {/* Tilt Slider */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px]">
                        <button
                          type="button"
                          onMouseEnter={() => setOpenHint("tilt")}
                          onMouseLeave={() => setOpenHint((cur) => (cur === "tilt" ? null : cur))}
                          onClick={() => setOpenHint((cur) => (cur === "tilt" ? null : "tilt"))}
                          className="text-[#17140f] font-semibold cursor-pointer hover:text-[#e5452b] transition-colors flex items-center gap-1.5 bg-transparent border-0 p-0 text-left"
                          aria-expanded={openHint === "tilt"}
                        >
                          Structure Tilt <Info className="w-3.5 h-3.5 text-[#e5452b]" />
                        </button>
                        <span className="font-mono font-bold text-[#e5452b]">{tiltDeg}°</span>
                      </div>
                      {openHint === "tilt" && (
                        <div className="bg-[#fffdf8] border border-[#17140f]/20 border-l-[3px] border-l-[#e5452b] px-3 py-2 text-[11px] leading-relaxed text-[#17140f] shadow-sm">
                          <strong className="font-semibold">In simple terms:</strong> How slanted your solar panels sit. Just like tilting your face toward the sun, a gentle 15°–20° slant catches maximum sunlight all year and lets rainwater naturally wash dust off the glass.
                        </div>
                      )}
                      <Slider
                        value={[tiltDeg]}
                        min={0}
                        max={45}
                        step={5}
                        onValueChange={(val) => setTiltDeg(val[0])}
                        className="py-1 cursor-pointer"
                      />
                    </div>

                    {/* Setback Slider */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px]">
                        <button
                          type="button"
                          onMouseEnter={() => setOpenHint("setback")}
                          onMouseLeave={() => setOpenHint((cur) => (cur === "setback" ? null : cur))}
                          onClick={() => setOpenHint((cur) => (cur === "setback" ? null : "setback"))}
                          className="text-[#17140f] font-semibold cursor-pointer hover:text-[#e5452b] transition-colors flex items-center gap-1.5 bg-transparent border-0 p-0 text-left"
                          aria-expanded={openHint === "setback"}
                        >
                          Boundary Setback <Info className="w-3.5 h-3.5 text-[#e5452b]" />
                        </button>
                        <span className="font-mono font-bold text-[#e5452b]">{setbackM} m</span>
                      </div>
                      {openHint === "setback" && (
                        <div className="bg-[#fffdf8] border border-[#17140f]/20 border-l-[3px] border-l-[#e5452b] px-3 py-2 text-[11px] leading-relaxed text-[#17140f] shadow-sm">
                          <strong className="font-semibold">In simple terms:</strong> The safe empty space left around the outer parapet wall of your terrace. Leaving 0.5m–1m keeps panels safe from strong wind gusts, avoids parapet wall shadows, and lets you walk safely around the roof edges.
                        </div>
                      )}
                      <Slider
                        value={[setbackM]}
                        min={0.2}
                        max={1.5}
                        step={0.1}
                        onValueChange={(val) => setSetbackM(val[0])}
                        className="py-1 cursor-pointer"
                      />
                    </div>

                    {/* Walkways Toggle */}
                    <div className="space-y-1.5 pt-0.5 pb-0.5">
                      <div className="flex justify-between items-center">
                        <button
                          type="button"
                          onMouseEnter={() => setOpenHint("walkways")}
                          onMouseLeave={() => setOpenHint((cur) => (cur === "walkways" ? null : cur))}
                          onClick={() => setOpenHint((cur) => (cur === "walkways" ? null : "walkways"))}
                          className="text-[#17140f] font-semibold cursor-pointer hover:text-[#e5452b] transition-colors flex items-center gap-1.5 text-[11px] bg-transparent border-0 p-0 text-left"
                          aria-expanded={openHint === "walkways"}
                        >
                          Maintenance Walkways <Info className="w-3.5 h-3.5 text-[#e5452b]" />
                        </button>
                        <Switch
                          checked={walkways}
                          onCheckedChange={setWalkways}
                        />
                      </div>
                      {openHint === "walkways" && (
                        <div className="bg-[#fffdf8] border border-[#17140f]/20 border-l-[3px] border-l-[#e5452b] px-3 py-2 text-[11px] leading-relaxed text-[#17140f] shadow-sm">
                          <strong className="font-semibold">In simple terms:</strong> Narrow walking paths left between panel rows so you or a cleaner can easily hose off dust and check wiring without ever stepping on a panel.
                        </div>
                      )}
                    </div>

                    {/* Roof Shading Dropdown */}
                    <div className="space-y-1.5 pt-0.5 pb-0.5">
                      <div className="flex justify-between items-center gap-2">
                        <button
                          type="button"
                          onMouseEnter={() => setOpenHint("shading")}
                          onMouseLeave={() => setOpenHint((cur) => (cur === "shading" ? null : cur))}
                          onClick={() => setOpenHint((cur) => (cur === "shading" ? null : "shading"))}
                          className="text-[#17140f] font-semibold cursor-pointer hover:text-[#e5452b] transition-colors flex items-center gap-1.5 text-[11px] bg-transparent border-0 p-0 text-left"
                          aria-expanded={openHint === "shading"}
                        >
                          Shading Estimate <Info className="w-3.5 h-3.5 text-[#e5452b]" />
                        </button>
                        <select
                          value={shading}
                          onChange={(e) => setShading(e.target.value as any)}
                          className="bg-[#fffdf8] text-[#17140f] text-[10px] font-bold px-2 py-0.5 rounded border border-[#17140f]/20 focus:outline-none focus:ring-1 focus:ring-[#e5452b] h-7 w-28 cursor-pointer"
                        >
                          <option value="auto">Auto-detected from nearby buildings</option>
                          <option value="none">None — full sun</option>
                          <option value="partial">Partial — moderate shade</option>
                          <option value="heavy">Heavy — significant shade</option>
                        </select>
                      </div>
                      {openHint === "shading" && (
                        <div className="bg-[#fffdf8] border border-[#17140f]/20 border-l-[3px] border-l-[#e5452b] px-3 py-2 text-[11px] leading-relaxed text-[#17140f] shadow-sm">
                          <strong className="font-semibold">In simple terms:</strong> Whether nearby tall trees, water tanks, or taller neighbouring buildings block sunlight on your roof during the day. Leave on Auto unless you know your roof stays shaded.
                        </div>
                      )}
                    </div>

                    {/* Roof Pitch Selector */}
                    <div className="space-y-1.5 pt-0.5 pb-0.5">
                      <div className="flex justify-between items-center gap-2">
                        <button
                          type="button"
                          onMouseEnter={() => setOpenHint("pitch")}
                          onMouseLeave={() => setOpenHint((cur) => (cur === "pitch" ? null : cur))}
                          onClick={() => setOpenHint((cur) => (cur === "pitch" ? null : "pitch"))}
                          className="text-[#17140f] font-semibold cursor-pointer hover:text-[#e5452b] transition-colors flex items-center gap-1.5 text-[11px] bg-transparent border-0 p-0 text-left"
                          aria-expanded={openHint === "pitch"}
                        >
                          Roof Pitch <Info className="w-3.5 h-3.5 text-[#e5452b]" />
                        </button>
                        <select
                          value={pitchDegrees}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setPitchDegrees(val);
                            if (val === 0) setIsExplicitlyFlat(true);
                          }}
                          className="bg-[#fffdf8] text-[#17140f] text-[10px] font-bold px-2 py-0.5 rounded border border-[#17140f]/20 focus:outline-none focus:ring-1 focus:ring-[#e5452b] h-7 w-28 cursor-pointer"
                        >
                          <option value="0">Flat roof (0°)</option>
                          <option value="15">Gently pitched (15°)</option>
                          <option value="30">Steeply pitched (30°)</option>
                        </select>
                      </div>
                      {openHint === "pitch" && (
                        <div className="bg-[#fffdf8] border border-[#17140f]/20 border-l-[3px] border-l-[#e5452b] px-3 py-2 text-[11px] leading-relaxed text-[#17140f] shadow-sm">
                          <strong className="font-semibold">In simple terms:</strong> Whether your terrace is flat concrete (0°) or a sloped metal/tile shed. Sloped roofs actually have slightly more usable area than a top-down satellite photo shows.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Step 2: Panel Specs */}
                {activeStep === 2 && (drawState === "COMPLETE" || polygons.length > 0) && (
                  <div data-tour="panel-config" className="space-y-4 pt-1 pb-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    {/* Panel Wattage Selector */}
                    <div className="flex justify-between items-center gap-2">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="text-muted-foreground font-medium cursor-help hover:text-foreground transition-colors flex items-center gap-1 text-[11px]">
                            Panel Wattage <Info className="w-3.5 h-3.5 text-muted-foreground/60" />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="left" className="max-w-[200px] text-[10px]">
                          Choose solar panel rating. Premium 550W panels occupy less space per kW.
                        </TooltipContent>
                      </Tooltip>
                      <ToggleGroup
                        type="single"
                        value={panelType}
                        onValueChange={(val) => { if (val) setPanelType(val as "compact" | "premium"); }}
                        className="bg-muted p-0.5 rounded-xl border border-border/50 h-7"
                      >
                        <ToggleGroupItem
                          value="compact"
                          className="px-2.5 h-6 text-[10px] font-bold rounded-lg data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm"
                        >
                          450W
                        </ToggleGroupItem>
                        <ToggleGroupItem
                          value="premium"
                          className="px-2.5 h-6 text-[10px] font-bold rounded-lg data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm"
                        >
                          550W
                        </ToggleGroupItem>
                      </ToggleGroup>
                    </div>

                    {/* Alignment Selector */}
                    <div className="flex justify-between items-center gap-2">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="text-muted-foreground font-medium cursor-help hover:text-foreground transition-colors flex items-center gap-1 text-[11px]">
                            Alignment <Info className="w-3.5 h-3.5 text-muted-foreground/60" />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="left" className="max-w-[200px] text-[10px]">
                          Roof aligns layout with the drawn perimeter. South aligns panel rows toward the geographical south for maximum solar harvest in India.
                        </TooltipContent>
                      </Tooltip>
                      <ToggleGroup
                        type="single"
                        value={alignment}
                        onValueChange={(val) => { if (val) setAlignment(val as "roof" | "south"); }}
                        className="bg-muted p-0.5 rounded-xl border border-border/50 h-7"
                      >
                        <ToggleGroupItem
                          value="roof"
                          className="px-2.5 h-6 text-[10px] font-bold rounded-lg data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm"
                        >
                          Roof
                        </ToggleGroupItem>
                        <ToggleGroupItem
                          value="south"
                          className="px-2.5 h-6 text-[10px] font-bold rounded-lg data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm"
                        >
                          South
                        </ToggleGroupItem>
                      </ToggleGroup>
                    </div>

                    {/* Orientation Selector */}
                    <div className="flex justify-between items-center gap-2">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="text-muted-foreground font-medium cursor-help hover:text-foreground transition-colors flex items-center gap-1 text-[11px]">
                            Orientation <Info className="w-3.5 h-3.5 text-muted-foreground/60" />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="left" className="max-w-[200px] text-[10px]">
                          Layout panels either vertically (Portrait), horizontally (Landscape), or calculate maximum coverage (Auto).
                        </TooltipContent>
                      </Tooltip>
                      <ToggleGroup
                        type="single"
                        value={orientation}
                        onValueChange={(val) => { if (val) setOrientation(val as "portrait" | "landscape" | "auto"); }}
                        className="bg-muted p-0.5 rounded-xl border border-border/50 h-7"
                      >
                        <ToggleGroupItem
                          value="portrait"
                          className="px-2 h-6 text-[10px] font-bold rounded-lg data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm"
                        >
                          Portrait
                        </ToggleGroupItem>
                        <ToggleGroupItem
                          value="landscape"
                          className="px-2 h-6 text-[10px] font-bold rounded-lg data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm"
                        >
                          Landscape
                        </ToggleGroupItem>
                        <ToggleGroupItem
                          value="auto"
                          className="px-2 h-6 text-[10px] font-bold rounded-lg data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm"
                          title="Fits maximum panels"
                        >
                          Auto
                        </ToggleGroupItem>
                      </ToggleGroup>
                    </div>

                    {/* Panel Azimuth direction button grid */}
                    <div className="space-y-1.5 pt-1 border-t border-border/40">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="text-muted-foreground font-medium cursor-help hover:text-foreground transition-colors flex items-center gap-1 text-[11px]">
                            Panel Azimuth <Info className="w-3.5 h-3.5 text-muted-foreground/60" />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="left" className="max-w-[200px] text-[10px]">
                          Cardinal direction panels are facing. South (180°) is optimal for India.
                        </TooltipContent>
                      </Tooltip>
                      <div className="grid grid-cols-4 gap-1">
                        {(["S", "SE", "SW", "E", "W", "NE", "NW", "N"] as Azimuth[]).map((a) => (
                          <button
                            key={a}
                            type="button"
                            onClick={() => setAzimuth(a)}
                            className={`py-1 text-[10px] font-bold rounded-lg transition-all ${azimuth === a
                              ? "bg-primary text-black shadow-sm"
                              : "bg-muted text-muted-foreground hover:bg-muted/80"
                              }`}
                          >
                            {AZIMUTH_LABELS[a]}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* BESS Battery recommendation selector */}
                    <div className="space-y-1.5 pt-1 border-t border-border/40">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="text-muted-foreground font-medium cursor-help hover:text-foreground transition-colors flex items-center gap-1 text-[11px]">
                            Battery Storage <Info className="w-3.5 h-3.5 text-muted-foreground/60" />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="left" className="max-w-[200px] text-[10px]">
                          Choose BESS configuration for backup power during grid outages.
                        </TooltipContent>
                      </Tooltip>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          { v: "none", label: "Grid-tied", sub: "No battery" },
                          { v: "evening", label: "Evening", sub: "4 hr backup" },
                          { v: "offgrid", label: "Off-grid", sub: "Full day" },
                        ] as { v: BackupMode; label: string; sub: string }[]).map((o) => (
                          <button
                            key={o.v}
                            type="button"
                            onClick={() => setBackupMode(o.v)}
                            className={`py-1.5 px-1 rounded-lg text-[10px] font-bold transition-all flex flex-col items-center justify-center ${backupMode === o.v
                              ? "bg-primary text-black shadow-sm"
                              : "bg-muted text-muted-foreground hover:bg-muted/80"
                              }`}
                          >
                            <span>{o.label}</span>
                            <span className="text-[8px] opacity-75 font-normal">{o.sub}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 3: Electricity Pricing */}
                {activeStep === 3 && (drawState === "COMPLETE" || polygons.length > 0) && (
                  <div data-tour="tariff-config" className="space-y-4 pt-1 pb-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <div className="flex justify-between items-center text-[10px] font-bold text-foreground uppercase tracking-wider">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="cursor-help hover:text-primary transition-colors flex items-center gap-1 text-muted-foreground">
                            Electricity Rate <Info className="w-3 h-3 text-muted-foreground/60" />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="left" className="max-w-[200px] text-[10px]">
                          Your current grid utility bill rate per unit. Used to calculate financial offset potentials.
                        </TooltipContent>
                      </Tooltip>
                      <span className="font-mono font-bold text-primary">₹{electricityRate}/kWh</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <Slider
                        value={[electricityRate]}
                        min={MIN_ELECTRICITY_RATE}
                        max={MAX_ELECTRICITY_RATE}
                        step={0.5}
                        onValueChange={(val) => setElectricityRate(val[0])}
                        className="flex-1 py-1 cursor-pointer"
                      />
                      <div className="flex items-center gap-1 bg-muted rounded-xl px-2 py-1 border border-border/50 shrink-0">
                        <input
                          type="number"
                          min={MIN_ELECTRICITY_RATE}
                          max={MAX_ELECTRICITY_RATE}
                          step={0.5}
                          value={electricityRate}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!isNaN(v) && v >= MIN_ELECTRICITY_RATE && v <= MAX_ELECTRICITY_RATE) setElectricityRate(v);
                          }}
                          className="w-8 bg-transparent text-center text-[11px] font-mono text-foreground font-bold border-none outline-none"
                          aria-label="Rate input"
                        />
                        <span className="text-[9px] text-muted-foreground font-medium">/kWh</span>
                      </div>
                    </div>
                    {discomName && (
                      <div className="text-[10px] text-muted-foreground mt-1 bg-muted/20 p-2 rounded-lg leading-normal">
                        Auto-detected state tariff schedule: <span className="font-bold text-foreground">{discomName}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Offline Fallback Warning */}
              {isOfflineFallback && (
                <Alert className="rounded-2xl p-3 flex items-start gap-2 bg-amber-500/5 border-amber-500/15 text-amber-700 dark:text-amber-400 animate-in fade-in duration-300 mt-2 shadow-sm">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                  <div>
                    <AlertTitle className="text-xs font-bold leading-none mb-1">Offline Fallback Mode</AlertTitle>
                    <AlertDescription className="text-[11px] leading-normal text-muted-foreground">
                      Local API server is unavailable. Calculations are using regional solar profile tables.
                    </AlertDescription>
                  </div>
                </Alert>
              )}

              {/* Calculation Errors */}
              {calcError && (
                <Alert variant="destructive" className="rounded-2xl p-3 flex items-start gap-2 bg-destructive/5 border-destructive/15 animate-in fade-in slide-in-from-top-2 duration-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <div>
                    <AlertTitle className="text-xs font-bold leading-none mb-1">Calculation Failed</AlertTitle>
                    <AlertDescription className="text-[11px] leading-normal">{calcError}</AlertDescription>
                  </div>
                </Alert>
              )}
            </CardContent>

            {/* Pinned Card Footer actions */}
            {(drawState === "DRAWING" || drawState === "EXCLUSION_DRAWING" || drawState === "EXCLUSION_IDLE" || ((drawState === "COMPLETE" || polygons.length > 0) && area !== null)) && (
              <CardFooter className="px-5 py-3.5 border-t border-border bg-card/95 shrink-0 flex flex-col gap-2">
                {drawState === "DRAWING" && (
                  <div className="flex flex-col gap-2 w-full">
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="text-xs h-9 rounded-xl hover:scale-[1.02] active:scale-[0.98] transition-all border-border"
                        onClick={(e) => { e.stopPropagation(); handleDeleteLast(); }}
                        onMouseDown={(e) => e.stopPropagation()}
                        onPointerDown={(e) => e.stopPropagation()}
                      >
                        Undo Last
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs h-9 rounded-xl text-destructive hover:text-destructive hover:bg-destructive/5 hover:scale-[1.02] active:scale-[0.98] transition-all border-border"
                          >
                            Cancel
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="rounded-3xl max-w-sm border border-border bg-card p-6 shadow-lg animate-in fade-in zoom-in-95 duration-200">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-sm font-bold">Discard Draft?</AlertDialogTitle>
                            <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
                              This will clear all rooftop outline coordinates you have placed so far. This action is irreversible.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter className="mt-4 flex flex-row gap-2 justify-end sm:space-x-0">
                            <AlertDialogCancel className="text-xs h-9 rounded-xl mt-0 border border-border bg-background text-foreground hover:bg-muted">Keep Editing</AlertDialogCancel>
                            <AlertDialogAction onClick={clearDrawing} className="text-xs h-9 rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90">Discard</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                    <Button
                      type="button"
                      variant="default"
                      className="w-full text-xs h-10 rounded-xl bg-foreground text-background hover:bg-foreground/90 font-bold shadow-sm hover:scale-[1.01] active:scale-[0.99] transition-all"
                      onClick={(e) => { e.stopPropagation(); finishPolygon(); }}
                      onMouseDown={(e) => e.stopPropagation()}
                      onPointerDown={(e) => e.stopPropagation()}
                      disabled={vertexCount < 3}
                    >
                      {vertexCount >= 3 ? "Complete Outline" : `Need ${3 - vertexCount} more point${3 - vertexCount > 1 ? "s" : ""}`}
                    </Button>
                  </div>
                )}
                {drawState === "EXCLUSION_DRAWING" && (
                  <div className="flex flex-col gap-2 w-full">
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs h-9 rounded-xl hover:scale-[1.02] active:scale-[0.98] transition-all border-border"
                        onClick={handleDeleteLast}
                      >
                        Undo Last
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs h-9 rounded-xl text-destructive hover:text-destructive hover:bg-destructive/5 hover:scale-[1.02] active:scale-[0.98] transition-all border-border"
                        onClick={() => {
                          markersRef.current.forEach((marker) => marker.remove());
                          markersRef.current = [];
                          verticesRef.current = [];
                          setVertexCount(0);
                          polylineRef.current?.remove(); polylineRef.current = null;
                          previewLineRef.current?.remove(); previewLineRef.current = null;
                          closingLineRef.current?.remove(); closingLineRef.current = null;
                          setDrawState("EXCLUSION_IDLE");
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                    <Button
                      variant="default"
                      className="w-full text-xs h-10 rounded-xl bg-foreground text-background hover:bg-foreground/90 font-bold shadow-sm hover:scale-[1.01] active:scale-[0.99] transition-all"
                      onClick={() => finishExclusionPolygon()}
                      disabled={vertexCount < 3}
                    >
                      {vertexCount >= 3 ? "Complete Obstacle" : `Need ${3 - vertexCount} more point${3 - vertexCount > 1 ? "s" : ""}`}
                    </Button>
                  </div>
                )}
                {drawState === "EXCLUSION_IDLE" && (
                  <div className="flex gap-2 w-full">
                    <Button
                      variant="outline"
                      className="h-11 rounded-xl text-xs font-bold transition-all px-4 hover:scale-[1.03] active:scale-[0.97] border-border"
                      onClick={() => {
                        exclusionZones.forEach((ez) => ez.polygonLayer.remove());
                        setExclusionZones([]);
                        setDrawState("IDLE");
                      }}
                      type="button"
                    >
                      Back to Roof
                    </Button>
                    <Button
                      className="btn-primary flex-1 h-11 rounded-xl text-sm font-bold relative overflow-hidden hover:scale-[1.02] active:scale-[0.98] transition-all bg-primary text-black"
                      onClick={handleDoneExclusion}
                      type="button"
                    >
                      Done — Calculate
                    </Button>
                  </div>
                )}
                {(drawState === "COMPLETE" || polygons.length > 0) && area !== null && (
                  <div className="flex gap-2 w-full">
                    <Button
                      variant="outline"
                      size="icon"
                      className="shrink-0 h-11 w-11 rounded-xl hover:scale-[1.05] active:scale-[0.95] transition-all border-border"
                      onClick={clearDrawing}
                      aria-label="Redraw polygon"
                    >
                      <RotateCcw className="w-4 h-4 text-foreground" />
                    </Button>
                    {activeStep >= 1 && (
                      <Button
                        variant="outline"
                        className="h-11 rounded-xl text-xs font-bold transition-all px-4 hover:scale-[1.03] active:scale-[0.97] border-border"
                        onClick={() => {
                          if (activeStep === 1) {
                            setDrawState("IDLE");
                          } else {
                            changeStep(Math.max(activeStep - 1, 1));
                          }
                        }}
                        type="button"
                      >
                        {activeStep === 1 ? "Edit Sections" : "Back"}
                      </Button>
                    )}
                    {activeStep < 3 ? (
                      <Button
                        className="btn-primary flex-1 h-11 rounded-xl text-sm font-bold relative overflow-hidden hover:scale-[1.02] active:scale-[0.98] transition-all bg-primary text-black"
                        onClick={() => changeStep(Math.min(activeStep + 1, 3))}
                        type="button"
                      >
                        Next Step
                      </Button>
                    ) : (
                      <button
                        className={`btn-primary flex-1 h-11 rounded-xl text-sm font-bold relative overflow-hidden hover:scale-[1.02] active:scale-[0.98] transition-all bg-primary text-black ${(!!areaWarning || calculating) ? "opacity-50 cursor-not-allowed" : ""
                          }`}
                        onClick={handleCalculate}
                        disabled={!!areaWarning || calculating}
                        aria-label={calcError ? "Retry" : "Calculate potential"}
                      >
                        {calculating ? "Analyzing..." : calcError ? "Retry" : "Calculate Potential"}
                      </button>
                    )}
                  </div>
                )}
              </CardFooter>
            )}
          </Card>

          {/* ── Left Zoom & Mode Controls ── */}
          <div
            className="absolute bottom-6 left-16 z-[1000] flex h-10 items-center border border-[#17140f]/25 bg-[#fffdf8] p-1 shadow-md"
            role="group"
            aria-label="Map style"
            data-testid="basemap-selector"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {BASEMAP_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setBasemap(option.id);
                }}
                className={`h-8 px-2.5 text-[11px] font-semibold transition-[color,background-color,transform] duration-150 ease-out active:scale-[0.97] sm:px-3 ${basemap === option.id
                  ? "bg-[#e5452b] text-white font-mono uppercase tracking-[0.1em]"
                  : "text-[#6d665a] hover:text-[#17140f]"
                  }`}
                aria-pressed={basemap === option.id}
              >
                {option.label}
              </button>
            ))}
            <div className="mx-1 h-4 w-px bg-[#17140f]/15" />
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setViewMode("2d");
              }}
              className={`h-8 px-2.5 text-[11px] font-semibold transition-[color,background-color,transform] duration-150 ease-out active:scale-[0.97] sm:px-3 ${viewMode === "2d"
                ? "bg-[#17140f] text-white font-mono uppercase tracking-[0.1em]"
                : "text-[#6d665a] hover:text-[#17140f]"
                }`}
              title="Switch to 2D Drawing Canvas"
            >
              2D Map
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleSwitchTo3D();
              }}
              className={`h-8 px-2.5 text-[11px] font-semibold transition-[color,background-color,transform] duration-150 ease-out active:scale-[0.97] sm:px-3 ${viewMode === "3d"
                ? "bg-[#e5452b] text-white font-mono uppercase tracking-[0.1em]"
                : "text-[#6d665a] hover:text-[#17140f]"
                }`}
              title="Switch to Interactive 3D Model"
            >
              3D View
            </button>
          </div>

          <div
            data-tour="zoom-controls"
            className="absolute bottom-6 left-4 z-[1000] flex flex-col gap-2"
            role="group"
            aria-label="Map zoom controls"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); handleZoomIn(); }}
              className="w-10 h-10 bg-card/65 backdrop-blur-2xl border border-border shadow-md rounded-xl flex items-center justify-center hover:border-primary/80 hover:text-primary active:scale-[0.97] transition-[color,border-color,transform] duration-150 ease-out text-muted-foreground cursor-pointer"
              aria-label="Zoom in"
              title="Zoom in"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); handleZoomOut(); }}
              className="w-10 h-10 bg-card/65 backdrop-blur-2xl border border-border shadow-md rounded-xl flex items-center justify-center hover:border-primary/80 hover:text-primary active:scale-[0.97] transition-[color,border-color,transform] duration-150 ease-out text-muted-foreground cursor-pointer"
              aria-label="Zoom out"
              title="Zoom out"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>

          {/* â”€â”€ GIS loading scanner overlay â”€â”€ */}
          {showLegacyCalculationOverlay && calculating && (() => {
            const centroid = polygons.length > 0
              ? calcCentroid(polygons.flatMap((p) => p.vertices))
              : { lat: 0, lng: 0 };
            const capacityKw = panelCount > 0
              ? (panelCount * (panelType === "premium" ? 550 : 450) / 1000)
              : 0;
            return (
              <div className="absolute inset-0 z-[2000] bg-black/65 backdrop-blur-[3px] flex items-center justify-center animate-in fade-in duration-300" role="progressbar" aria-label="Analyzing solar potential">
                {/* Fullscreen Scanline */}
                <div className="absolute w-full h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent shadow-[0_0_12px_rgba(255,107,0,0.8)] z-10 pointer-events-none animate-[scanline_2.5s_ease-in-out_infinite]" />

                {/* Grid Overlay */}
                <div className="absolute inset-0 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:24px_24px] opacity-[0.03] pointer-events-none" />

                {/* Left Telemetry HUD */}
                <div className="absolute top-8 left-8 hidden md:flex flex-col gap-1.5 font-mono text-[10px] text-neutral-400 bg-black/50 border border-white/5 p-4 rounded-xl backdrop-blur-md pointer-events-none text-left">
                  <div className="text-primary font-bold border-b border-white/10 pb-1 mb-1 tracking-wider">â–² SYSTEM TELEMETRY</div>
                  <div>LOC.LAT: <span className="text-white">{centroid.lat.toFixed(6)}</span></div>
                  <div>LOC.LNG: <span className="text-white">{centroid.lng.toFixed(6)}</span></div>
                  <div>ROOF.AREA: <span className="text-white">{area ?? 0} mÂ²</span></div>
                  <div>EST.KWp: <span className="text-white">{capacityKw.toFixed(2)} kWp</span></div>
                </div>

                {/* Right Telemetry HUD */}
                <div className="absolute top-8 right-8 hidden md:flex flex-col gap-1.5 font-mono text-[10px] text-neutral-400 bg-black/50 border border-white/5 p-4 rounded-xl backdrop-blur-md pointer-events-none text-left">
                  <div className="text-primary font-bold border-b border-white/10 pb-1 mb-1 tracking-wider">â–² SOL.SIM.STATUS</div>
                  <div>DATABASE: <span className="text-white">NASA POWER API</span></div>
                  <div>NET.METERING: <span className="text-green-400 font-bold">ACTIVE</span></div>
                  <div>TARIFF: <span className="text-white">â‚¹{electricityRate}/kWh</span></div>
                  <div>STATE: <span className="text-primary animate-pulse font-bold">CALCULATING...</span></div>
                </div>

                {/* Concentric radar circles */}
                <div className="absolute w-[450px] h-[450px] border border-primary/20 rounded-full animate-[radarPulse_4s_ease-out_infinite] pointer-events-none" />
                <div className="absolute w-[300px] h-[300px] border border-primary/10 rounded-full animate-[radarPulse_4s_ease-out_infinite_1.3s] pointer-events-none" />
                <div className="absolute w-[150px] h-[150px] border border-primary/5 rounded-full animate-[radarPulse_4s_ease-out_infinite_2.6s] pointer-events-none" />

                {/* HUD scan card */}
                <div className="bg-zinc-950/90 border border-white/10 rounded-3xl shadow-2xl p-10 text-center max-w-sm w-[calc(100vw-32px)] space-y-6 relative overflow-hidden animate-fade-slide-up z-20">
                  <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-primary via-orange-500 to-amber-500 animate-pulse"></div>

                  {/* Compass */}
                  <div className="flex justify-center relative">
                    <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-primary/10 via-orange-400/5 to-transparent flex items-center justify-center animate-spin-slow">
                      <Compass className="w-10 h-10 text-primary opacity-60" />
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Sun className="w-8 h-8 text-primary animate-pulse" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-base font-extrabold text-white tracking-tight uppercase">GIS Satellite Scan Active</div>
                    <div className="text-xs text-neutral-400 leading-relaxed">
                      Compiling spatial Twin layout with historical meteorological yields & net-metering schedules.
                    </div>
                  </div>

                  {/* Processes checklist */}
                  <div className="space-y-2 border-y border-white/5 py-4 font-mono text-[10px] text-left max-w-[280px] mx-auto text-neutral-400">
                    <div className="animate-[fadeIn_0.4s_ease_both] flex items-center gap-2">
                      <span className="text-green-500 font-bold">âœ“</span> Ingesting NASA solar irradiance...
                    </div>
                    <div className="animate-[fadeIn_0.4s_ease_both] flex items-center gap-2 [animation-delay:500ms]">
                      <span className="text-green-500 font-bold">âœ“</span> Analyzing layout panel geometry...
                    </div>
                    <div className="animate-[fadeIn_0.4s_ease_both] flex items-center gap-2 [animation-delay:1000ms]">
                      <span className="text-green-500 font-bold">âœ“</span> Calculating PM Surya Ghar subsidies...
                    </div>
                    <div className="animate-[fadeIn_0.4s_ease_both] flex items-center gap-2 [animation-delay:1500ms]">
                      <span className="text-primary">â—</span> Compiling 25-yr ROI balance sheet...
                    </div>
                  </div>

                  {/* Progress flow bar */}
                  <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden relative">
                    <div className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-primary to-orange-400 rounded-full animate-flow-dash h-full" style={{ width: '40%', animation: 'gradientShift 1.5s infinite linear' }}></div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Photo rooftop estimator dialog */}
          <PhotoRoofEstimator
            open={photoEstOpen}
            onOpenChange={setPhotoEstOpen}
            onAccept={handlePhotoAreaAccept}
          />

          {showLoadingOverlay && (
            <div
              className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#f5f1e8] text-[#17140f] p-6 animate-in fade-in duration-300"
              style={{
                backgroundImage: "radial-gradient(circle at center, rgba(255,102,0,0.06) 0%, transparent 65%)",
                ["--flux-from" as any]: "#FF6600",
                ["--flux-to" as any]: "#FFAA00"
              }}
            >
              <div className="w-full max-w-md space-y-8 text-center flex flex-col items-center">
                {/* Stable branding mark */}
                <div className="relative w-16 h-16 mb-4 flex items-center justify-center">
                  <div className="absolute w-20 h-20 bg-primary/10 rounded-full blur-xl" />
                  <img
                    src="/logo.png"
                    alt="SolarScan AI logo"
                    className="w-16 h-16 object-contain relative z-10"
                  />
                </div>

                <h2 className="text-xl font-extrabold tracking-tight uppercase text-[#6d665a] font-mono text-xs">
                  SolarScan AI
                </h2>

                <ProgressiveFluxLoader
                  value={loaderProgress}
                  phases={[
                    { at: 0, label: "scanning roof surface" },
                    { at: 20, label: "tracing boundary setbacks" },
                    { at: 40, label: "fetching nasa irradiance" },
                    { at: 60, label: "arranging panel layout" },
                    { at: 80, label: "calculating pm subsidy" },
                    { at: 95, label: "modeling tariff savings" },
                    { at: 100, label: "solar report ready" },
                  ]}
                  showLabel={true}
                  loop={false}
                  className="w-full"
                  textClassName="text-[#FFAA00] font-sans font-bold text-center block"
                />

                <p className="text-xs text-muted-foreground font-light max-w-xs mt-2 leading-relaxed">
                  Building the rooftop layout and financial model from your selected geometry.
                </p>
              </div>
            </div>
          )}

          <style>{`
            @keyframes sunpowerPulse {
              0%, 100% { opacity: 0.3; transform: scale(1); }
              50% { opacity: 1; transform: scale(1.3); }
            }
            @keyframes startPulse {
              0%, 100% { transform: scale(1); opacity: 0.3; }
              50% { transform: scale(1.8); opacity: 0; }
            }
            @keyframes twinkle {
              0%, 100% { opacity: 0.1; }
              50% { opacity: 0.8; }
            }
            .solar-panel {
              transition: fill-opacity 0.2s ease;
            }
            .solar-panel:hover {
              fill-opacity: 0.75 !important;
            }
          `}</style>
        </div>
      </div>
    </TooltipProvider>
  );
};

export default MapPage;



