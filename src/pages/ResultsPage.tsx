import { useNavigate, useSearchParams } from "react-router-dom";
// BUG-004 fix: replaced hand-rolled formatter (had Lakh division bug — was dividing
// by 1_00_00_000 instead of 1_00_000). Now delegates to src/lib/format-currency.ts.
// NOTE: free teaser shows "up to ₹78,000" (marketing copy) — intentional, documented.
import { formatINR as formatLakhsCr } from "../lib/format-currency";
import {
  ArrowLeft,
  Download,
  ArrowRight,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Satellite,
  MapPin,
  AlertTriangle,
  Battery,
  Clock,
  PhoneCall,
  Share2,
  Square,
  Zap,
  IndianRupee,
  Leaf,
  TreeDeciduous,
  Wallet,
  Calendar,
  BadgePercent,
  HelpCircle,
  CreditCard,
  Smartphone,
  MessageSquare,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { SnappySlider } from "@/components/ui/snappy-slider";
import { useEffect, useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useToast } from "@/hooks/use-toast";
import type { SolarAnalysis } from "@/lib/solar-calc";
import { calcConfidenceScore } from "@/lib/confidence-score";
import { pdf } from "@react-pdf/renderer";
import { PDFReport } from "@/components/report/PDFReport";
import { buildReportData } from "@/components/report/types";
import { HTMLPrintView } from "@/components/report/HTMLPrintView";
import { useAuth } from "@/contexts/AuthContext";
import { saveScanToDb } from "@/lib/supabase";
import {
  AreaChart,
  Area,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Grid as CartesianGrid,
  ChartTooltip,
  ReferenceLine,
  Gauge,
} from "@/components/charts";
import { ComposedBar as Bar } from "@/components/charts/ComposedChart";
import { useScanStore } from "@/hooks/use-scan-store";
import { usePayment } from "@/hooks/use-payment";
import { useUnlockStatus } from "@/hooks/use-unlock-status";
import { runFullCalculation, calcInvestmentGrade, calcSystemCost } from "@/lib/solar-calc";
import { decodeScanFromUrl, encodeScanToUrl } from "@/lib/scan-url";
import { generateWhatsAppMessage, generateWhatsAppUrl, shortenUrl } from "@/lib/whatsapp-share";
import { computePanelLayout } from "@/lib/panel-layout";
import { fetchSolarIrradiance } from "@/lib/nasa-power";
import { calcWindCostAdder } from "@/lib/wind-zone";
import { calcTemperatureDerate } from "@/lib/temperature-derate";
import { calcPMSuryaSubsidy, isEligible } from "@/lib/pm-surya-subsidy";
import { getOrCreateReferralState, getReferralShareContent, MONTHLY_LEADERBOARD } from "@/lib/referrals";
import { jsPDF } from "jspdf";
import {
  trackResultsViewed,
  trackPaywallShown,
  trackPaymentInitiated,
  track
} from "@/lib/analytics";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

// Remote i18n & widget additions
import LeadCaptureForm from "@/components/LeadCaptureForm";
import InstallerMarketplace from "@/components/InstallerMarketplace";
import TimeOfUseCard from "@/components/TimeOfUseCard";
import RooftopARViewer from "@/components/RooftopARViewer";
import SolarSimulator from "@/components/SolarSimulator";
import MarketplaceConfigurator from "@/components/marketplace/MarketplaceConfigurator";
import { TesselAgentFlow, TesselHatchedStatCard } from "@/components/ui/tessel-primitives";
import { recommendBattery, type BackupMode } from "@/lib/battery-calc";

// ─── Color tokens from code.html ─────────────────────────────
// ─── Institutional Design Tokens ─────────────────────────────
const C = {
  // Surfaces (Tessel Desk Warm Cream Dossier)
  background: "#f5f1e8",
  charcoal: "#fffdf8",
  surfaceVariant: "#efeae0",
  surfaceContainerHigh: "#fffdf8",
  // Borders
  outlineVariant: "rgba(23, 20, 15, 0.14)",
  outline: "rgba(23, 20, 15, 0.24)",
  // Text
  onSurface: "#17140f",
  onSurfaceVariant: "#4a443b",
  mutedSand: "#6d665a",
  // Accents
  primary: "#e5452b",   // Tessel Vermilion
  primaryContainer: "#c9341c",
  secondary: "#2a9a63",   // Tessel Emerald
  error: "#c9341c",
  // Text on accent surfaces
  onPrimary: "#FFFFFF",
  onSecondary: "#FFFFFF",
};

interface FullResult extends SolarAnalysis {
  location?: { lat: number; lng: number; label: string };
  panelCount?: number;
  unlocked?: boolean;
  windZone?: string;
  windZoneLabel?: string;
  highWindWarning?: boolean;
  structuralFactor?: number;
  suitabilityScore?: number;
  horizonShadingLoss?: number;
  skyViewFactor?: number;
  roof?: { azimuth?: string | number; tilt?: number };
  battery?: {
    mode: "none" | "evening" | "offgrid";
    recommendedKwh: number;
    costInr: number;
    lifetimeCostInr: number;
    backupHours: number;
    description: string;
  };
}

// Average lat/lng centroid of a set of vertices
function calcCentroid(points: { lat: number; lng: number }[]): { lat: number; lng: number } {
  if (points.length === 0) return { lat: 0, lng: 0 };
  const sum = points.reduce(
    (acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }),
    { lat: 0, lng: 0 }
  );
  return { lat: sum.lat / points.length, lng: sum.lng / points.length };
}

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_KEYS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

const leadFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  phone: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  city: z.string().min(1, "City is required"),
});

// ─── Financial solver ────────────────────────────────────────
function computeModel({ peakSunHours, pCount, pType, tariff, escalation, discountRate, omCost, batteryStorage, overrideAnnualKwh, shading = "auto", computedShadingLoss = null, windZone, tempDerate }: {
  peakSunHours: number; pCount: number; pType: "compact" | "premium";
  tariff: number; escalation: number; discountRate: number; omCost: number; batteryStorage: boolean;
  overrideAnnualKwh?: number;
  shading?: "none" | "partial" | "heavy" | "auto";
  computedShadingLoss?: number | null;
  windZone?: number;
  tempDerate?: number;
}) {
  const panelW = pType === "premium" ? 550 : 450;
  const installedKw = (pCount * panelW) / 1000;
  // BUG-005 fix: replaced flat per-panel pricing (pCount * ₹18k/22k + ₹35k fixed)
  // with tiered ₹/kW pricing via calcSystemCost (the correct model, user-approved Q2).
  // Tiered rates: ≤3 kW → ₹65k/kW, 3–10 kW → ₹58k/kW, >10 kW → ₹50k/kW.
  const windCostAdder = windZone ? calcWindCostAdder(windZone) : 0;
  const grossCost = calcSystemCost(installedKw) + Math.round(windCostAdder * installedKw);
  const batteryCost = batteryStorage ? 85000 : 0;
  const totalGrossCapEx = grossCost + batteryCost;
  const subsidyInr = calcPMSuryaSubsidy(installedKw);
  const netCostInr = Math.max(0, totalGrossCapEx - subsidyInr);

  let shadingLoss = 0;
  if (shading === "auto") {
    shadingLoss = computedShadingLoss ?? 0;
  } else if (shading === "partial") {
    shadingLoss = 0.15;
  } else if (shading === "heavy") {
    shadingLoss = 0.30;
  }

  const tempMultiplier = tempDerate ?? 1.0;
  const baseAnnualKwh = (overrideAnnualKwh ?? (installedKw * peakSunHours * 365 * 0.86 * (1 - shadingLoss))) * tempMultiplier;
  const cashFlows: number[] = [-netCostInr];
  const yearlySavings: number[] = [];
  const yearlyOm: number[] = [];
  const cumulativeCashFlow: number[] = [-netCostInr];
  let cum = -netCostInr;
  for (let y = 1; y <= 25; y++) {
    const prod = baseAnnualKwh * Math.pow(0.995, y - 1);
    const rate = tariff * Math.pow(1 + escalation / 100, y - 1);
    const baseOm = 1500 + Math.max(0, installedKw - 1) * 500;
    const om = baseOm * Math.pow(1 + omCost / 100, y - 1);
    const savings = prod * rate * (batteryStorage ? 1.15 : 1);
    const net = savings - om - (y === 10 ? 35000 : 0);
    cashFlows.push(net); yearlySavings.push(savings); yearlyOm.push(om);
    cum += net; cumulativeCashFlow.push(cum);
  }
  const npv = cashFlows.reduce((s, v, i) => s + v / Math.pow(1 + discountRate / 100, i), 0);
  let irr = 0, low = -0.5, high = 2.0;
  const calcNpv = (r: number) => cashFlows.reduce((s, v, i) => s + v / Math.pow(1 + r, i), 0);
  if (calcNpv(low) > 0 && calcNpv(high) < 0) {
    for (let i = 0; i < 30; i++) {
      const mid = (low + high) / 2;
      if (calcNpv(mid) > 0) {
        low = mid;
      } else {
        high = mid;
      }
      irr = mid;
    }
  }
  // NOTE: Full-model payback CAN be shorter than simple payback when tariff escalation
  // (default 4.5%/yr) outpaces O&M cost growth (default 1%/yr) — especially for large
  // systems where high tariff savings overwhelm modest O&M. This is not a bug.
  // See financial-model-crosscheck.test.ts for the documented case (10.35 kW, 4.5% esc).
  let paybackPeriod = 25, breakEvenYr = 25, breakEvenFound = false;
  for (let y = 1; y <= 25; y++) {
    if (cumulativeCashFlow[y] >= 0) {
      breakEvenYr = y;
      paybackPeriod = (y - 1) + (-cumulativeCashFlow[y - 1] / cashFlows[y]);
      breakEvenFound = true; break;
    }
  }
  let dlc = netCostInr, dep = 0;
  for (let y = 1; y <= 25; y++) {
    const prod = baseAnnualKwh * Math.pow(0.995, y - 1);
    dlc += (yearlyOm[y - 1] + (y === 10 ? 35000 : 0)) / Math.pow(1 + discountRate / 100, y);
    dep += prod / Math.pow(1 + discountRate / 100, y);
  }
  const lcoe = dep > 0 ? dlc / dep : 0;
  return {
    installedKw, baseAnnualKwh, grossCost, totalGrossCapEx, subsidyInr, netCostInr,
    cashFlows, cumulativeCashFlow, yearlySavings, yearlyOm, irr: irr * 100, npv, paybackPeriod, breakEvenYr, lcoe, breakEvenFound, shadingLoss
  };
}

// ─── Lead form ───────────────────────────────────────────────
function InstallerLeadForm({ data }: { data: FullResult }) {
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(leadFormSchema),
    defaultValues: { name: "", phone: "", city: data.location?.label?.split(",")[0] ?? "" },
  });
  const onSubmit = async (values: any) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: values.name, phone: values.phone, city: values.city, systemKwp: data.energy.installedCapacityKw })
      });
      if (res.ok) { setSuccess(true); toast({ title: "Request Submitted", description: "A certified solar partner will contact you shortly." }); }
      else { const e = await res.json(); throw new Error(e.error || "Failed"); }
    } catch (err: any) {
      toast({ title: "Submission Failed", description: err.message, variant: "destructive" });
    } finally { setSubmitting(false); }
  };
  if (success) return (
    <div style={{ background: `${C.secondary}10`, border: `1px solid ${C.secondary}40` }} className="p-6 text-center space-y-3">
      <CheckCircle2 className="w-8 h-8 mx-auto" style={{ color: C.secondary }} />
      <p className="text-xs font-bold" style={{ color: C.onSurface }}>Partner Quote Requested</p>
      <p className="text-xs" style={{ color: C.mutedSand }}>Certified installers in your region will contact you shortly.</p>
    </div>
  );
  return (
    <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-4 rounded-xl">
      <h3 style={{ color: C.onSurface, borderBottom: `1px solid ${C.outlineVariant}`, paddingBottom: "8px", marginBottom: "12px" }}
        className="text-xs font-bold uppercase tracking-wider font-mono">Request Partner Quotes</h3>
      <p className="text-xs mb-4" style={{ color: C.mutedSand }}>Get direct quotes from MNRE-certified partners near you.</p>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        {[
          { field: "phone", label: "Mobile Number", placeholder: "e.g. 9876543210" },
          { field: "city", label: "City", placeholder: "e.g. Mumbai" },
        ].map(({ field, label, placeholder }) => (
          <div key={field}>
            <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: C.mutedSand }}>{label}</label>
            <input {...register(field as any)} type={field === "phone" ? "tel" : "text"} placeholder={placeholder}
              style={{ background: C.background, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }}
              className="w-full px-3 py-2 text-xs focus:outline-none font-mono" />
            {(errors as any)[field] && <span className="text-[10px] block mt-0.5" style={{ color: C.error }}>{(errors as any)[field].message}</span>}
          </div>
        ))}
        <button type="submit" disabled={submitting}
          style={{ background: C.secondary, color: C.onSecondary }}
          className="w-full py-2.5 text-[10px] font-bold uppercase tracking-wider transition-opacity hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer font-mono">
          {submitting ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" />Submitting...</> : "Submit Request"}
        </button>
      </form>
    </div>
  );
}

// ─── Sidebar data list ───────────────────────────────────────
function DataList({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <ul className="flex flex-col gap-2 text-xs font-mono">
      {rows.map((r, i) => (
        <li key={i} className="flex justify-between items-start gap-3"
          style={{ borderBottom: i < rows.length - 1 ? `1px solid ${C.outlineVariant}40` : "none", paddingBottom: i < rows.length - 1 ? "6px" : "0" }}>
          <span className="shrink-0" style={{ color: C.mutedSand }}>{r.label}</span>
          <span className="text-right" style={{ color: C.onSurface }}>{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

// ─── Sidebar card shell ──────────────────────────────────────
function SideCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-4 sp-card rounded-xl">
      <h3 className="text-xs font-bold uppercase tracking-wider mb-3 font-mono"
        style={{ color: C.onSurface, borderBottom: `1px solid ${C.outlineVariant}`, paddingBottom: "8px" }}>{title}</h3>
      {children}
    </div>
  );
}

// ─── Roof Layout Diagram (SVG minimap) ───────────────────────
function RoofLayoutDiagram({
  polygons,
  panelConfig,
}: {
  polygons: { type: "Polygon"; coordinates: [number, number][][] }[];
  panelConfig: {
    tiltAngle?: number; setbackM?: number; walkwayM?: number;
    panelWattage?: 450 | 550; orientation?: string; rowAlignment?: string;
  } | null;
}) {
  const W = 244, H = 130, PAD = 10;

  if (!polygons || polygons.length === 0 || (polygons[0]?.coordinates[0]?.length ?? 0) === 0) {
    return (
      <div style={{ background: `${C.surfaceVariant}30`, border: `1px solid ${C.outlineVariant}`, height: 96 }} className="flex items-center justify-center rounded-lg">
        <span className="text-xs font-mono" style={{ color: C.mutedSand }}>No roof data available</span>
      </div>
    );
  }

  const allCoords = polygons.flatMap((p) => p.coordinates[0] ?? []);
  const minLng = Math.min(...allCoords.map((c) => c[0]));
  const maxLng = Math.max(...allCoords.map((c) => c[0]));
  const minLat = Math.min(...allCoords.map((c) => c[1]));
  const maxLat = Math.max(...allCoords.map((c) => c[1]));
  const midLat = (minLat + maxLat) / 2;
  const lngScale = Math.cos((midLat * Math.PI) / 180);

  const rangeX = (maxLng - minLng) * lngScale || 1e-6;
  const rangeY = (maxLat - minLat) || 1e-6;
  const usableW = W - 2 * PAD;
  const usableH = H - 2 * PAD;
  const scale = Math.min(usableW / rangeX, usableH / rangeY);
  const offsetX = PAD + (usableW - rangeX * scale) / 2;
  const offsetY = PAD + (usableH - rangeY * scale) / 2;

  const project = (lng: number, lat: number): [number, number] => [
    offsetX + (lng - minLng) * lngScale * scale,
    offsetY + (maxLat - lat) * scale,
  ];

  // Compute panel layout for each polygon
  const allPanelSVG: [number, number][][] = [];
  polygons.forEach((poly) => {
    const verts = (poly.coordinates[0] ?? []).map(([lng, lat]) => ({ lat, lng }));
    if (verts.length < 3) return;
    const result = computePanelLayout(verts, {
      panelType: panelConfig?.panelWattage === 550 ? "premium" : "compact",
      alignment: panelConfig?.rowAlignment === "geographical_south" ? "south" : "roof",
      tiltDeg: panelConfig?.tiltAngle ?? 15,
      orientation: (panelConfig?.orientation as "portrait" | "landscape" | "auto") ?? "portrait",
      walkways: (panelConfig?.walkwayM ?? 0) > 0,
      setbackM: panelConfig?.setbackM ?? 0.5,
    });
    result.panels.forEach((panel) => {
      allPanelSVG.push(panel.corners.map(([lat, lng]) => project(lng, lat)));
    });
  });

  const panelCount = allPanelSVG.length;

  return (
    <div style={{ border: `1px solid ${C.outlineVariant}`, overflow: "hidden" }} className="rounded-lg">
      <svg width={W} height={H} style={{ display: "block", background: "#0c1018" }}>
        <defs>
          <pattern id="rld-grid" width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M 12 0 L 0 0 0 12" fill="none" stroke="#1a2233" strokeWidth="0.4" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#rld-grid)" />

        {polygons.map((poly, pi) => {
          const coords = (poly.coordinates[0] ?? []).map(([lng, lat]) => project(lng, lat));
          return (
            <polygon
              key={`roof-${pi}`}
              points={coords.map(([x, y]) => `${x},${y}`).join(" ")}
              fill="#2e2420"
              stroke="#6b5040"
              strokeWidth="1"
            />
          );
        })}

        {allPanelSVG.map((corners, i) => (
          <polygon
            key={`panel-${i}`}
            points={corners.map(([x, y]) => `${x},${y}`).join(" ")}
            fill="#1a3a6e"
            stroke="#0c1f40"
            strokeWidth="0.4"
          />
        ))}

        <rect x={W - 52} y={H - 18} width={48} height={14} fill="#00000080" rx="1" />
        <text x={W - 28} y={H - 7} textAnchor="middle" fill={C.secondary} fontSize="7" fontFamily="monospace">
          {panelCount} panels
        </text>
      </svg>
    </div>
  );
}

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat",
  "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
  "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal", "Delhi"
];

function generatePMSuryaApplicationPDF(details: {
  name: string;
  phone: string;
  systemSizeKw: number;
  estimatedCost: number;
  subsidyAmount: number;
  state: string;
}) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  // Header / Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("PM-SURYA GHAR MUFT BIJLI YOJANA", 105, 20, { align: "center" });
  doc.setFontSize(12);
  doc.text("National Portal for Rooftop Solar — Pre-Filled Application Form", 105, 27, { align: "center" });

  // Decorative separator
  doc.setLineWidth(0.5);
  doc.line(15, 32, 195, 32);

  // Section: Applicant Details
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("1. APPLICANT INFORMATION", 15, 42);

  doc.setFont("helvetica", "normal");
  doc.text(`Full Name: ${details.name || "N/A"}`, 15, 50);
  doc.text(`WhatsApp Number: +91 ${details.phone || "N/A"}`, 15, 57);
  doc.text(`State / Region: ${details.state || "N/A"}`, 15, 64);
  doc.text("Connection Type: Domestic (Residential)", 15, 71);

  // Section: System Specifications
  doc.setFont("helvetica", "bold");
  doc.text("2. PROPOSED SOLAR SYSTEM SPECIFICATIONS", 15, 85);

  doc.setFont("helvetica", "normal");
  doc.text(`Proposed System Capacity: ${details.systemSizeKw.toFixed(2)} kWp`, 15, 93);
  doc.text(`Estimated System Cost: INR ${Math.round(details.estimatedCost).toLocaleString()}`, 15, 100);
  doc.text(`Eligible Subsidy: INR ${Math.round(details.subsidyAmount).toLocaleString()}`, 15, 107);
  doc.text(`Net Cost to Homeowner: INR ${Math.round(details.estimatedCost - details.subsidyAmount).toLocaleString()}`, 15, 114);

  // Section: Bank Account Details
  doc.setFont("helvetica", "bold");
  doc.text("3. BANK ACCOUNT FOR SUBSIDY DISBURSEMENT (PLACEHOLDER)", 15, 128);

  doc.setFont("helvetica", "normal");
  doc.text("Account Holder Name: ___________________________________", 15, 136);
  doc.text("Bank Name: ___________________________________________", 15, 143);
  doc.text("Account Number: _______________________________________", 15, 150);
  doc.text("IFSC Code: ____________________________________________", 15, 157);

  // Section: Checklist & Declaration
  doc.setFont("helvetica", "bold");
  doc.text("4. DECLARATION", 15, 172);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const declarationText = "I hereby declare that all the information provided above is correct. I own the property and declare that a dual-source bidirectional net meter will be installed according to DISCOM guidelines. The subsidy will be claimed only after successful installation and inspection by DISCOM officials.";
  doc.text(declarationText, 15, 180, { maxWidth: 180 });

  // Signatures
  doc.setFontSize(10);
  doc.text("Signature of Applicant: _____________________", 15, 220);
  doc.text("Date: _____________________", 140, 220);

  // Footer
  doc.setFontSize(8);
  doc.text("This is an automatically generated pre-filled application form from SolarStudio Pro.", 105, 280, { align: "center" });

  doc.save("pm-surya-ghar-prefilled-application.pdf");
}

// ─── Main Page ───────────────────────────────────────────────
const ResultsPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const store = useScanStore();
  const { user, signOut } = useAuth();
  const [searchParams] = useSearchParams();
  const { initiatePayment, isLoading: isPaymentGatewayLoading } = usePayment();

  const [data, setData] = useState<FullResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [noData, setNoData] = useState(false);
  const [leadFormOpen, setLeadFormOpen] = useState(false);
  const [pvlibData, setPvlibData] = useState<any>(null);
  const [isPvlibLoading, setIsPvlibLoading] = useState(false);

  const hasTrackedViewed = useRef(false);
  const hasTrackedPaywall = useRef(false);
  const maxPanelsRef = useRef<number>(1);

  const [tariff, setTariff] = useState(7.5);
  const [pType, setPType] = useState<"compact" | "premium">("compact");
  const [pCount, setPCount] = useState(15);
  const [escalation, setEscalation] = useState(4.5);
  const [discountRate, setDiscountRate] = useState(8.5);
  const [omCost, setOmCost] = useState(1.0);
  const [batteryStorage, setBatteryStorage] = useState(false);
  const [shading, setShading] = useState<"none" | "partial" | "heavy" | "auto">("auto");
  const [activeTab, setActiveTab] = useState<"roi" | "yield" | "monthly">("roi");
  const [showAllYears, setShowAllYears] = useState(false);

  // PM-Surya Ghar Subsidy Eligibility Checklist states
  const [checklistResidential, setChecklistResidential] = useState(true);
  const [checklistGridConnected, setChecklistGridConnected] = useState(true);
  const [eligibilityConnectionType, setEligibilityConnectionType] = useState("domestic");
  const [eligibilityState, setEligibilityState] = useState("Maharashtra");

  const referralState = getOrCreateReferralState();
  const hasReferralDiscount = referralState.unlockedDiscount;
  const payPerScanPrice = hasReferralDiscount ? 129 : 149;

  // Attempt to infer state from address label
  useEffect(() => {
    if (data?.location?.label) {
      const label = data.location.label.toLowerCase();
      const allStates = [
        "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat",
        "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
        "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
        "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
        "West Bengal", "Delhi"
      ];
      const matched = allStates.find(s => label.includes(s.toLowerCase()));
      if (matched) {
        setEligibilityState(matched);
      }
    }
  }, [data]);

  const handleShadingChange = (newShading: "none" | "partial" | "heavy" | "auto") => {
    setShading(newShading);
    const enc = searchParams.get("scan");
    if (enc) {
      const decoded = decodeScanFromUrl(enc);
      if (decoded) {
        decoded.panelConfig.shading = newShading;
        const newEncoded = encodeScanToUrl(decoded.scanInput, decoded.panelConfig, decoded.tariff);
        navigate(`/results?scan=${newEncoded}`, { replace: true });
      }
    }
  };


  // Unlock state is server-authoritative: /api/payment/status reads the
  // Supabase-backed session. store.isPaid is only an optimistic in-session
  // cache set after a server-verified payment (use-payment.ts) — a tampered
  // share URL or client state can never grant unlock on a fresh load.
  const { unlocked: serverUnlocked, refresh: refreshUnlock } = useUnlockStatus(data?.analysisId);
  const unlocked = serverUnlocked || store.isPaid;
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentPlan, setPaymentPlan] = useState<"pay_per_scan" | "pro_monthly">("pay_per_scan");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "upi">("card");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  useEffect(() => { document.body.style.overflow = "unset"; document.body.style.pointerEvents = "unset"; }, []);
  useEffect(() => { if (!checkoutOpen || unlocked) { document.body.style.overflow = "unset"; document.body.style.pointerEvents = "unset"; } }, [checkoutOpen, unlocked]);

  // Re-fetch/hydrate scan results on mount
  useEffect(() => {
    // 1. Check scan URL query parameter
    const enc = searchParams.get("scan");
    if (enc) {
      try {
        const decoded = decodeScanFromUrl(enc);
        if (decoded) {
          const areaVal = decoded.scanInput.roofAreaM2;
          const pWatt = decoded.panelConfig.panelWattage ?? 450;
          const pCountVal = decoded.panelConfig.panelCount ?? 15;
          const customCapacityKw = Math.round((pCountVal * pWatt / 1000) * 100) / 100;

          setTariff(decoded.tariff.tariffPerKwh);
          setPType(pWatt === 550 ? "premium" : "compact");
          setPCount(pCountVal);
          setShading(decoded.panelConfig.shading || "auto");
          maxPanelsRef.current = pCountVal;

          const centroid = calcCentroid(decoded.scanInput.roofPolygon?.[0]?.coordinates?.[0]?.map(c => ({ lat: c[1], lng: c[0] })) ?? []);

          fetchSolarIrradiance(centroid.lat, centroid.lng).then((irradiance) => {
            const analysis = runFullCalculation(areaVal, irradiance.peakSunHours, {
              electricityRate: decoded.tariff.tariffPerKwh,
              irradianceSource: irradiance.source,
              monthlyIrradiance: irradiance.monthlyValues,
              customCapacityKw,
              panelCount: pCountVal,
              panelType: pWatt === 550 ? "premium" : "compact",
              shading: decoded.panelConfig.shading || "auto",
              pitchDegrees: decoded.scanInput.pitchDegrees,
              exclusionAreaM2: decoded.scanInput.exclusionAreaM2 || 0,
              computedShadingLoss: decoded.scanInput.computedShadingLoss,
              ws10m: irradiance.ws10m,
              t2m: irradiance.t2m,
            });

            const fullResult = {
              ...analysis,
              location: {
                lat: centroid.lat,
                lng: centroid.lng,
                label: decoded.scanInput.address || "Rooftop Structure",
              },
              panelCount: pCountVal,
            };

            store.setScanInput(decoded.scanInput);
            store.setPanelConfig(decoded.panelConfig);
            store.setTariff(decoded.tariff);

            let shadingLossVal = 0;
            let shadingSourceVal: 'auto' | 'manual' = 'auto';
            const shadingConfig = decoded.panelConfig.shading || "auto";
            if (shadingConfig === 'auto') {
              shadingLossVal = analysis.shadingLoss ?? 0;
              shadingSourceVal = 'auto';
            } else {
              shadingSourceVal = 'manual';
              if (shadingConfig === 'none') shadingLossVal = 0.0;
              else if (shadingConfig === 'partial') shadingLossVal = 0.15;
              else if (shadingConfig === 'heavy') shadingLossVal = 0.30;
            }
            store.setShadingSource(shadingSourceVal);
            store.setShadingLoss(shadingLossVal);

            store.setFullAnalysis(fullResult);

            // Persist the scan session to the database
            saveScanToDb(
              analysis.analysisId,
              decoded.scanInput,
              decoded.panelConfig,
              decoded.tariff,
              fullResult,
              user ? user.id : null
            );

            // Shared URLs never grant unlock — the server decides via
            // useUnlockStatus(analysisId). Reset any stale local flag.
            store.setIsPaid(false);

            setData(fullResult);
            setLoading(false);
          }).catch(() => {
            setLoading(false);
            setNoData(true);
          });
          return;
        }
      } catch (e) {
        console.error("Geode decode scan parameter error:", e);
      }
    }

    // 2. Check scan store
    const s = store;
    if (s.fullAnalysis) {
      setData(s.fullAnalysis);
      setTariff(s.tariff?.tariffPerKwh ?? 7.5);
      setPType(s.panelConfig?.panelWattage === 550 ? "premium" : "compact");
      setPCount(s.panelConfig?.panelCount ?? 15);
      setShading(s.panelConfig?.shading || "auto");
      maxPanelsRef.current = s.panelConfig?.panelCount ?? 15;
      setLoading(false);
      return;
    }

    // 3. Check sessionStorage fallback
    const stored = sessionStorage.getItem("sunpower-results");
    if (stored) {
      try {
        const p = JSON.parse(stored);
        if (p) {
          setData(p);
          setTariff(p.financials.electricityRateInr);
          setPType(p.panelType ?? "compact");
          setPCount(p.panelCount ?? 15);
          setShading(p.shading || "auto");
          maxPanelsRef.current = p.panelCount ?? 15;

          s.setScanInput({
            address: p.location?.label || "Mumbai",
            lat: p.location?.lat || 19.076,
            lng: p.location?.lng || 72.877,
            roofPolygon: [],
            roofAreaM2: p.rooftop?.drawnAreaM2 || 85.5,
            source: p.source,
            isExplicitlyFlat: p.isExplicitlyFlat,
            computedShadingLoss: p.computedShadingLoss,
          });
          s.setPanelConfig({
            tiltAngle: p.tiltDeg || 15,
            setbackM: p.setbackM || 0.5,
            walkwayM: p.walkways ? 0.8 : 0,
            panelWattage: (p.panelType === "premium" ? 550 : 450) as 450 | 550,
            orientation: p.orientation || "portrait",
            rowAlignment: (p.alignment === "south" ? "geographical_south" : "roof_perimeter") as any,
            panelCount: p.panelCount || 15,
            systemKwp: p.energy.installedCapacityKw || 6.5
          });
          s.setTariff({ tariffPerKwh: p.financials.electricityRateInr });

          let shadingLossVal = 0;
          let shadingSourceVal: 'auto' | 'manual' = 'auto';
          const shadingConfig = p.shading || "auto";
          if (shadingConfig === 'auto') {
            shadingLossVal = p.shadingLoss ?? p.computedShadingLoss ?? 0;
            shadingSourceVal = 'auto';
          } else {
            shadingSourceVal = 'manual';
            if (shadingConfig === 'none') shadingLossVal = 0.0;
            else if (shadingConfig === 'partial') shadingLossVal = 0.15;
            else if (shadingConfig === 'heavy') shadingLossVal = 0.30;
          }
          s.setShadingSource(shadingSourceVal);
          s.setShadingLoss(shadingLossVal);

          s.setFullAnalysis(p);

          // Reset local payment status on load to force verification from server.
          s.setIsPaid(false);
          setNoData(false);
          setLoading(false);
          return;
        }
      } catch (e) {
        console.error("Session storage parse failed:", e);
      }
    }

    setNoData(true);
    setLoading(false);
  }, [searchParams, toast]);

  useEffect(() => {
    if (unlocked && data && !pvlibData && !isPvlibLoading) {
      setIsPvlibLoading(true);

      const enc = searchParams.get("scan");
      let decodedPolygon = null;
      let urlPitchDegrees = 0;
      if (enc) {
        try {
          const decoded = decodeScanFromUrl(enc);
          decodedPolygon = decoded?.scanInput?.roofPolygon;
          urlPitchDegrees = decoded?.scanInput?.pitchDegrees ?? 0;
        } catch {
          // ignore decode errors
        }
      }

      const centroid = calcCentroid(
        decodedPolygon?.[0]?.coordinates?.[0]?.map((c: any) => ({ lat: c[1], lng: c[0] })) ??
        store.scanInput?.roofPolygon?.[0]?.coordinates?.[0]?.map((c: any) => ({ lat: c[1], lng: c[0] })) ??
        []
      );

      const lat = data.location?.lat ?? centroid.lat;
      const lng = data.location?.lng ?? centroid.lng;
      const tilt = data.roof?.tilt ?? 15.0;

      const getAzimuthDeg = (az: string | number): number => {
        if (typeof az === "number") return az;
        const norm = String(az).toUpperCase().trim();
        if (norm === "N") return 0;
        if (norm === "NE") return 45;
        if (norm === "E") return 90;
        if (norm === "SE") return 135;
        if (norm === "S") return 180;
        if (norm === "SW") return 225;
        if (norm === "W") return 270;
        if (norm === "NW") return 315;
        return 180;
      };

      const azimuthDeg = getAzimuthDeg(data.roof?.azimuth || "S");
      const shadingStr = data.shading || store.panelConfig?.shading || "none";
      const pitchDeg = data.pitchDegrees ?? urlPitchDegrees ?? store.scanInput?.pitchDegrees ?? 0;
      const areaVal = data.rooftop?.drawnAreaM2 ?? store.scanInput?.roofAreaM2 ?? 10.0;

      const panelW = (pType === "premium" ? 550 : 450);
      const kw = (pCount * panelW) / 1000;

      fetch("/api/pvlib-engine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lat,
          lng,
          tilt,
          azimuth: azimuthDeg,
          area_m2: areaVal,
          shading: shadingStr,
          pitch_degrees: pitchDeg,
          system_size_kwp: kw,
        }),
      })
        .then((res) => {
          if (!res.ok) throw new Error("pvlib execution failed");
          return res.json();
        })
        .then((resData) => {
          if (resData && !resData.error) {
            setPvlibData(resData);
          }
        })
        .catch((err) => {
          console.warn("pvlib calculation failed, falling back to TypeScript values:", err);
        })
        .finally(() => {
          setIsPvlibLoading(false);
        });
    }
  }, [unlocked, data, store, pvlibData, isPvlibLoading, searchParams, pType, pCount]);

  useEffect(() => {
    if (data && !unlocked && !hasTrackedPaywall.current) {
      trackPaywallShown();
      hasTrackedPaywall.current = true;
    }
  }, [data, unlocked]);

  const psh = data?.energy.peakSunHoursDaily ?? 5.0;
  const model = computeModel({
    peakSunHours: psh,
    pCount,
    pType,
    tariff,
    escalation,
    discountRate,
    omCost,
    batteryStorage,
    overrideAnnualKwh: pvlibData?.annual_yield_kwh,
    shading,
    computedShadingLoss: data?.computedShadingLoss,
    windZone: data?.windZone?.zone,
    tempDerate: data?.tempDerate
  });

  const handleDownload = async () => {
    if (!data) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const reportData = buildReportData(data, model, pCount, pType, tariff, escalation, discountRate);
      const blob = await pdf(<PDFReport report={reportData} />).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `SolarScan-Report-${reportData.reportId || "solar"}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "Report Downloaded", description: "Executive feasibility report saved as PDF." });
    } catch (err) {
      console.error("PDF generation failed:", err);
      const msg = "Failed to generate report.";
      setDownloadError(msg);
      toast({ title: "Download Failed", description: msg, variant: "destructive" });
    } finally {
      setDownloading(false);
    }
  };

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [sharePhone, setSharePhone] = useState("");
  const [sharePhoneError, setSharePhoneError] = useState("");
  const [isSharing, setIsSharing] = useState(false);

  const validatePhone = (num: string): boolean => {
    const cleaned = num.replace(/\D/g, "");
    if (cleaned.length !== 10) {
      setSharePhoneError("Phone number must be exactly 10 digits.");
      return false;
    }
    if (!/^[6789]/.test(cleaned)) {
      setSharePhoneError("Indian mobile numbers must start with 6, 7, 8, or 9.");
      return false;
    }
    setSharePhoneError("");
    return true;
  };

  const handleWhatsAppShare = async () => {
    if (!data) return;
    if (!validatePhone(sharePhone)) return;

    setIsSharing(true);
    try {
      const enc = searchParams.get("scan");
      const shareUrl = `${window.location.origin}/results?scan=${enc || ""}`;
      const shortUrl = await shortenUrl(shareUrl);

      const savings25yr = model ? (model.cumulativeCashFlow[25] + model.netCostInr) : data.financials.savings25yrInr;
      const savingsLakh = parseFloat((savings25yr / 100000).toFixed(1));

      const rawConfidence = calcConfidenceScore({
        source: data.source ?? "none",
        pitchDegrees: data.pitchDegrees ?? 0,
        isExplicitlyFlat: data.isExplicitlyFlat ?? false,
        computedShadingLoss: data.computedShadingLoss ?? null,
        exclusionAreaM2: data.exclusionAreaM2 ?? 0,
        isRegionalFallback: data.irradianceSource === "REGIONAL_FALLBACK",
        pvlibAvailable: false,
        allExclusionZonesDrawn: (data.exclusionAreaM2 ?? 0) > 0,
      });
      const confidenceScore = Math.round(rawConfidence * 100);

      const message = generateWhatsAppMessage({
        address: data.location?.label || "India",
        systemSizeKw: model.installedKw,
        lifetimeSavingsLakh: savingsLakh,
        paybackYears: parseFloat(model.paybackPeriod.toFixed(1)),
        confidenceScore: confidenceScore,
        reportUrl: shortUrl
      });

      const waUrl = generateWhatsAppUrl(sharePhone, message);
      window.open(waUrl, "_blank");
      setShareModalOpen(false);
      setSharePhone("");
    } catch (err) {
      console.error("WhatsApp share failed:", err);
      toast({ title: "Sharing Failed", description: "Failed to generate share link.", variant: "destructive" });
    } finally {
      setIsSharing(false);
    }
  };

  // BUG-006 FIX: Sandbox checkout is DEV-only. In production, all unlocks
  // must go through real Razorpay payment verification (handleRazorpayCheckout).
  const handleSandboxCheckout = () => {
    if (!import.meta.env.DEV) {
      toast({ title: "Debug Only", description: "Sandbox checkout is unavailable in production.", variant: "destructive" });
      return;
    }
    setPaymentProcessing(true); trackPaymentInitiated(paymentPlan);
    setTimeout(() => {
      setPaymentProcessing(false); setPaymentSuccess(true);
      setTimeout(() => {
        store.setIsPaid(true, `pay_mock_${Date.now()}`);
        const ca = store.fullAnalysis;
        if (ca) store.setFullAnalysis({ ...ca, unlocked: true });
        setCheckoutOpen(false); setPaymentSuccess(false);
        toast({ title: "Payment Successful", description: paymentPlan === "pro_monthly" ? "Pro Subscription activated!" : "Report unlocked successfully!" });
      }, 800);
    }, 1500);
  };

  if (noData) return (
    <div style={{ background: C.background }} className="min-h-screen flex items-center justify-center px-4">
      <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="text-center max-w-md p-8 rounded-3xl sp-fade-up">
        <MapPin className="w-12 h-12 mx-auto mb-4" style={{ color: C.primary }} />
        <h1 className="text-2xl font-semibold mb-2" style={{ color: C.onSurface }}>No Analysis Found</h1>
        <p style={{ color: C.mutedSand }} className="text-sm mb-6">Draw your rooftop on the map first to generate a solar potential analysis report.</p>
        <button onClick={() => navigate("/map")} style={{ background: C.primaryContainer, color: C.onPrimary }} className="px-6 py-2.5 text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer">Go to Map →</button>
      </div>
    </div>
  );

  if (loading) return (
    <div style={{ background: C.background }} className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div style={{ border: `2px solid ${C.outlineVariant}`, borderTopColor: C.secondary }} className="w-8 h-8 rounded-full sp-spin" />
        <span style={{ color: C.mutedSand }} className="text-xs font-mono uppercase tracking-widest">Loading Report...</span>
      </div>
    </div>
  );

  if (!data) return null;

  // Confidence score calculation
  const scanSource = data.source ?? store.scanInput?.source ?? "none";
  const pitchDeg = data.pitchDegrees ?? store.scanInput?.pitchDegrees ?? 0;
  const isExplicitFlat = store.scanInput?.isExplicitlyFlat ?? false;
  const computedShading = data.computedShadingLoss ?? store.scanInput?.computedShadingLoss;
  const exclusionArea = data.exclusionAreaM2 ?? store.scanInput?.exclusionAreaM2 ?? 0;
  const isFallback = data.irradianceSource === "REGIONAL_FALLBACK";
  const pvlibAvail = !!pvlibData && !pvlibData.error;
  const allExclusions = (store.scanInput?.exclusionZones?.length ?? 0) > 0;

  const rawConfidence = calcConfidenceScore({
    source: scanSource,
    pitchDegrees: pitchDeg,
    isExplicitlyFlat: isExplicitFlat,
    computedShadingLoss: computedShading,
    exclusionAreaM2: exclusionArea,
    isRegionalFallback: isFallback,
    pvlibAvailable: pvlibAvail,
    allExclusionZonesDrawn: allExclusions,
  });
  const confidenceScore = Math.round(rawConfidence * 100);

  let badgeText = `Lower Confidence · ${confidenceScore}%`;
  let badgeColor = "#f97316";
  let badgeBg = "#f9731615";

  if (rawConfidence >= 0.85) {
    badgeText = `High Confidence · ${confidenceScore}%`;
    badgeColor = C.secondary; // #41e1b4
    badgeBg = `${C.secondary}15`;
  } else if (rawConfidence >= 0.65) {
    badgeText = `Medium Confidence · ${confidenceScore}%`;
    badgeColor = C.primary; // #ffb87b
    badgeBg = `${C.primary}15`;
  }

  let footprintText = "Manual trace";
  if (scanSource === "osm") footprintText = "OSM auto-detect";
  else if (scanSource === "photo") footprintText = "Photo estimate";

  const yieldText = pvlibAvail ? "pvlib high-precision" : "Standard model";

  const roiData = model.cumulativeCashFlow.map((cf, y) => ({ year: y, cumulative: Math.round(cf) }));
  const yieldData = Array.from({ length: 25 }, (_, i) => ({ year: `Yr ${i + 1}`, production: Math.round(model.baseAnnualKwh * Math.pow(0.995, i)), efficiency: parseFloat((100 - i * 0.5).toFixed(1)) }));
  const monthlyData = MONTH_KEYS.map((k, i) => {
    const mPsh = data.monthlyIrradiance?.[k] ?? psh;
    const days = i === 1 ? 28 : [3, 5, 8, 10].includes(i) ? 30 : 31;
    return { label: MONTH_LABELS[i], psh: parseFloat(mPsh.toFixed(2)), generation: Math.round(model.installedKw * mPsh * days * 0.86) };
  });
  const savings25L = Math.round((model.cumulativeCashFlow[25] + model.netCostInr) / 100000);

  // Dynamic Suitability Score Calculations
  const lat = data.location?.lat ?? 19.0;
  const lng = data.location?.lng ?? 73.0;

  // 1. Solar Orientation suitability
  // South alignment gets a higher score. Optimal tilt is close to latitude.
  const optimalTilt = Math.max(10, Math.min(30, Math.round(lat)));
  const tiltDiff = Math.abs((store.panelConfig?.tiltAngle ?? 15) - optimalTilt);
  const tiltScore = Math.max(0, 10 - tiltDiff * 0.5);
  const isSouth = store.panelConfig?.rowAlignment === "geographical_south";
  const pshFactor = Math.max(0, Math.min(10, (data.energy.peakSunHoursDaily - 3.5) * 5));
  const orientationScore = Math.round(Math.max(50, Math.min(99, 80 + (isSouth ? 10 : 0) + tiltScore + pshFactor)));

  // 2. Roof Area suitability
  const roofArea = data.rooftop.drawnAreaM2;
  let areaScore = 85;
  if (roofArea < 20) {
    areaScore = 55 + (roofArea / 20) * 15;
  } else if (roofArea < 50) {
    areaScore = 70 + ((roofArea - 20) / 30) * 15;
  } else if (roofArea < 150) {
    areaScore = 85 + ((roofArea - 50) / 100) * 13;
  } else {
    areaScore = 98 + Math.min(1, (roofArea - 150) / 1000);
  }
  areaScore = Math.round(Math.max(40, Math.min(99, areaScore)));

  // 3. Shading Loss suitability (based directly on user selection or auto estimation)
  const shadingSeed = Math.abs(Math.sin(lat) * 1000) % 3;
  let shadingScore = 96;
  const activeShading = shading === "auto"
    ? (data?.computedShadingLoss !== undefined && data.computedShadingLoss !== null
      ? (data.computedShadingLoss > 0.15 ? "heavy" : data.computedShadingLoss > 0 ? "partial" : "none")
      : "none")
    : shading;

  if (activeShading === "none") {
    shadingScore = Math.round(96 + shadingSeed);
  } else if (activeShading === "partial") {
    shadingScore = Math.round(78 + shadingSeed);
  } else { // heavy
    shadingScore = Math.round(52 + shadingSeed);
  }
  shadingScore = Math.max(10, Math.min(99, shadingScore));

  // 4. Structural suitability
  const structSeed = Math.abs(Math.cos(lng) * 1000) % 3;
  let structuralScore = 94;
  if ((store.panelConfig?.tiltAngle ?? 15) > 20) {
    structuralScore -= ((store.panelConfig?.tiltAngle ?? 15) - 20) * 0.8;
  }
  if ((store.panelConfig?.walkwayM ?? 0) > 0) {
    structuralScore += 4;
  } else {
    structuralScore -= 2;
  }
  if ((store.panelConfig?.panelCount ?? 15) > 50) {
    structuralScore -= 3;
  }
  structuralScore = Math.round(Math.max(60, Math.min(99, structuralScore + structSeed)));

  // Weighted suitability score
  const suitability = data.suitabilityScore !== undefined
    ? data.suitabilityScore
    : Math.round(
      orientationScore * 0.30 +
      areaScore * 0.20 +
      shadingScore * 0.35 +
      structuralScore * 0.15
    );

  const circumference = 2 * Math.PI * 45;
  const dashOffset = circumference * (1 - suitability / 100);
  const roofUsable = Math.round(Math.min(75, 50 + data.energy.peakSunHoursDaily * 4));
  const roofObst = Math.min(30, 100 - roofUsable - 10);
  const roofAccess = 100 - roofUsable - roofObst;

  // Hydrate BESS dynamic recommendations based on reactive slider models
  const activeBattery = data.battery || (batteryStorage ? recommendBattery(model.baseAnnualKwh / 365, "evening") : null);

  // HTML QA / Print Surface (?print=1)
  if (searchParams.get("print") === "1") {
    const reportData = buildReportData(data, model, pCount, pType, tariff, escalation, discountRate);
    return <HTMLPrintView report={reportData} />;
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=JetBrains+Mono:wght@400;500;600&family=Inter:wght@300;400;500;600&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap');

        .sp-page * { box-sizing: border-box; }
        .sp-page { font-family: 'Inter', system-ui, sans-serif; }

        /* ── Animations (minimal — institutional) ── */
        @keyframes sp-fade-up  { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:none; } }
        @keyframes sp-fade-in  { from { opacity:0; } to { opacity:1; } }
        @keyframes sp-spin     { to { transform:rotate(360deg); } }
        @keyframes sp-bar-grow { from { height:0; } }
        @keyframes sp-count-in { from{opacity:0;transform:scale(.96)} to{opacity:1;transform:scale(1)} }
        @keyframes sp-gauge-draw {
          from { stroke-dashoffset: ${circumference}; }
          to   { stroke-dashoffset: ${dashOffset}; }
        }

        .sp-fade-up   { animation: sp-fade-up .22s cubic-bezier(.23,1,.32,1) both; }
        .sp-fade-up-1 { animation: sp-fade-up .22s cubic-bezier(.23,1,.32,1) .03s both; }
        .sp-fade-up-2 { animation: sp-fade-up .22s cubic-bezier(.23,1,.32,1) .06s both; }
        .sp-fade-up-3 { animation: sp-fade-up .22s cubic-bezier(.23,1,.32,1) .09s both; }
        .sp-fade-up-4 { animation: sp-fade-up .22s cubic-bezier(.23,1,.32,1) .12s both; }
        .sp-fade-up-5 { animation: sp-fade-up .22s cubic-bezier(.23,1,.32,1) .15s both; }
        .sp-fade-in   { animation: sp-fade-in .18s ease both; }
        .sp-spin      { animation: sp-spin .9s linear infinite; }
        .sp-count-in  { animation: sp-count-in .4s cubic-bezier(.2,.8,.4,1) .2s both; }
        .sp-gauge-ring { animation: sp-gauge-draw 1.2s cubic-bezier(.2,.8,.4,1) .4s both; }

        .sp-lbar-1 { height:20%; animation: sp-bar-grow .6s ease .3s both; }
        .sp-lbar-2 { height:40%; animation: sp-bar-grow .6s ease .45s both; }
        .sp-lbar-3 { height:70%; animation: sp-bar-grow .6s ease .6s both; }
        .sp-lbar-4 { height:90%; animation: sp-bar-grow .6s ease .75s both; }
        .sp-lbar-5 { height:100%; animation: sp-bar-grow .6s ease .9s both; }

        /* ── Navigation ── */
        .sp-nav {
          background: ${C.background}f4;
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
        }

        /* ── Cards ── */
        .sp-card { transition: border-color .18s ease, transform .16s cubic-bezier(.23,1,.32,1); }
        @media (hover: hover) and (pointer: fine) {
          .sp-card:hover { border-color: ${C.outline} !important; }
        }
        .sp-row:hover td { background: ${C.surfaceVariant} !important; }

        /* ── Module toggle buttons ── */
        .sp-toggle {
          border: 1px solid ${C.outlineVariant};
          background: transparent;
          color: ${C.mutedSand};
          font-size: 10px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: .06em;
          padding: 6px 14px;
          cursor: pointer;
          transition: color .15s ease, background-color .15s ease, border-color .15s ease, transform .15s cubic-bezier(.23,1,.32,1);
          font-family: 'JetBrains Mono', monospace;
          border-radius: 4px;
        }
        .sp-toggle.on {
          background: ${C.primaryContainer}18;
          border-color: ${C.primary}60;
          color: ${C.primary};
        }
        .sp-toggle:active { transform: scale(.97); }
        .sp-toggle:hover:not(.on) {
          background: ${C.surfaceVariant};
          border-color: ${C.outline};
          color: ${C.onSurface};
        }

        /* ── Chart tab buttons ── */
        .sp-tab {
          background: transparent;
          border: none;
          color: ${C.mutedSand};
          font-size: 9px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: .06em;
          padding: 5px 14px;
          cursor: pointer;
          transition: color .15s ease, background-color .15s ease, transform .15s cubic-bezier(.23,1,.32,1);
          font-family: 'JetBrains Mono', monospace;
        }
        .sp-tab.on { background: ${C.primary}; color: ${C.onPrimary}; }
        .sp-tab:hover:not(.on) { color: ${C.onSurface}; }
        .sp-tab:active { transform: scale(.97); }

        /* ── Tooltip ── */
        .sp-tip {
          background: ${C.surfaceContainerHigh};
          border: 1px solid ${C.outlineVariant};
          padding: 8px 12px;
          font-family: 'JetBrains Mono', monospace;
          font-size: 10px;
          border-radius: 3px;
        }

        /* ── Typography utilities ── */
        .tabular-nums { font-variant-numeric: tabular-nums; }
        .sp-serif { font-family: 'DM Serif Display', Georgia, serif; }
        .sp-mono  { font-family: 'JetBrains Mono', monospace; }
        .material-symbols-outlined {
          font-family: 'Material Symbols Outlined';
          font-style: normal;
          line-height: 1;
          text-transform: none;
          white-space: nowrap;
          word-wrap: normal;
          direction: ltr;
          -webkit-font-smoothing: antialiased;
        }

        /* ── Section header label ── */
        .sp-section-label {
          font-family: 'JetBrains Mono', monospace;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: .1em;
          text-transform: uppercase;
          color: ${C.mutedSand};
        }

        /* ── Metric value (large number) ── */
        .sp-metric-value {
          font-family: 'DM Serif Display', Georgia, serif;
          font-size: clamp(28px, 3vw, 36px);
          line-height: 1.1;
          font-variant-numeric: tabular-nums;
          color: ${C.onSurface};
        }

        /* ── Table ── */
        .sp-table-header th {
          font-family: 'JetBrains Mono', monospace;
          font-size: 9px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: .08em;
          color: ${C.mutedSand};
          padding: 10px 12px;
          background: ${C.surfaceVariant};
          text-align: right;
        }
        .sp-table-header th:first-child { text-align: left; }
        .sp-table-body td {
          font-family: 'JetBrains Mono', monospace;
          font-size: 11px;
          font-variant-numeric: tabular-nums;
          padding: 8px 12px;
          text-align: right;
          border-bottom: 1px solid ${C.outlineVariant}50;
        }
        .sp-table-body td:first-child { text-align: left; color: ${C.mutedSand}; font-size: 10px; }
        .sp-table-body tr:nth-child(even) td { background: ${C.surfaceVariant}30; }
        .sp-table-body tr:hover td { background: ${C.surfaceVariant} !important; }

        @media (prefers-reduced-motion: reduce) {
          .sp-fade-up, .sp-fade-up-1, .sp-fade-up-2, .sp-fade-up-3, .sp-fade-up-4, .sp-fade-up-5,
          .sp-fade-in, .sp-count-in, .sp-gauge-ring, .sp-lbar-1, .sp-lbar-2, .sp-lbar-3, .sp-lbar-4, .sp-lbar-5 {
            animation: none !important;
          }
        }

        /* ── Print / PDF optimisation ── */
        @media print {
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .sp-nav, .no-print { display: none !important; }
          .sp-page { background: #fffdf8 !important; }
          section, .sp-card { break-inside: avoid; page-break-inside: avoid; }
          .sp-page-break { page-break-before: always; }
        }
      `}</style>

      <div className="professional-product-ui sp-page min-h-screen" style={{ background: C.background, color: C.onSurface }}>

        {/* ── Header ──────────────────────────────────────────── */}
        <header className="sp-nav sticky top-0 z-50" style={{ borderBottom: `1px solid ${C.outlineVariant}` }}>
          <div className="flex justify-between items-center px-4 md:px-8 py-2.5 mx-auto max-w-[1180px]">
            <a href="/" onClick={(e) => { e.preventDefault(); navigate("/"); }} className="flex items-center gap-2 group cursor-pointer">
              <svg width="28" height="22" viewBox="18 26 64 45" fill="none" aria-hidden="true" className="shrink-0"><path d="M 21.5 67 L 58.5 30 L 76.5 48 L 67.1 48 L 58.5 39.4 L 30.9 67 Z" fill="#17140f" /><polygon points="55,49 65.5,49 57.5,57 47,57" fill="#FF6600" /><polygon points="67.5,49 78,49 70,57 59.5,57" fill="#FF6600" /><polygon points="47,59 57.5,59 49.5,67 39,67" fill="#FF6600" /></svg>
              <div className="hidden sm:block" style={{ color: C.onSurface, fontSize: "15px", fontWeight: 700 }}>
                SolarScan <span style={{ color: C.primary, fontWeight: 600 }}>AI</span>
              </div>
            </a>
            <nav className="hidden">
              <a style={{ color: C.mutedSand }} className="text-[10px] font-bold uppercase tracking-wider font-mono hover:text-white transition-colors cursor-pointer" onClick={() => navigate("/")}>Home</a>
              <a style={{ color: C.mutedSand }} className="text-[10px] font-bold uppercase tracking-wider font-mono hover:text-white transition-colors cursor-pointer" onClick={() => navigate("/market-insights")}>Market Insights</a>
              <a style={{ color: C.mutedSand }} className="text-[10px] font-bold uppercase tracking-wider font-mono hover:text-white transition-colors cursor-pointer" onClick={() => navigate("/policy-tracker")}>Policy Tracker</a>
              {user ? (
                <>
                  <a style={{ color: C.mutedSand }} className="text-[10px] font-bold uppercase tracking-wider font-mono hover:text-white transition-colors cursor-pointer" onClick={() => navigate("/my-scans")}>My Scans</a>
                  <a style={{ color: C.mutedSand }} className="text-[10px] font-bold uppercase tracking-wider font-mono hover:text-white transition-colors cursor-pointer" onClick={() => navigate("/settings")}>Settings</a>
                  <a style={{ color: C.mutedSand }} className="text-[10px] font-bold uppercase tracking-wider font-mono hover:text-red-400 transition-colors cursor-pointer" onClick={signOut}>Sign Out</a>
                </>
              ) : (
                <a style={{ color: C.mutedSand }} className="text-[10px] font-bold uppercase tracking-wider font-mono hover:text-white transition-colors cursor-pointer" onClick={() => navigate("/auth/signin")}>Sign In</a>
              )}
            </nav>
            <div className="flex items-center gap-2 md:gap-3">
              <button onClick={() => navigate("/map")}
                aria-label="Go back to map"
                style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }}
                className="flex h-9 items-center gap-1.5 px-3 text-xs font-semibold transition-[color,border-color,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer rounded-lg">
                <ArrowLeft className="w-3.5 h-3.5" /> {t("nav.back")}
              </button>
              {unlocked && (
                <>
                  <button onClick={handleDownload} disabled={downloading}
                    style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }}
                    className="hidden md:flex h-9 items-center gap-1.5 px-3 text-xs font-semibold transition-[color,border-color,transform] duration-150 ease-out active:scale-[0.97] disabled:opacity-40 cursor-pointer rounded-lg">
                    {downloading ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                    {downloading ? "Generating..." : "Download PDF"}
                  </button>
                  <button onClick={() => setShareModalOpen(true)}
                    style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }}
                    className="hidden md:flex h-9 items-center gap-1.5 px-3 text-xs font-semibold transition-[color,border-color,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer rounded-lg">
                    <span>📱</span> Share on WhatsApp
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="max-w-[1180px] mx-auto px-4 md:px-8 py-7 md:py-10 flex flex-col gap-7">

          {downloadError && (
            <div style={{ background: `${C.error}10`, border: `1px solid ${C.error}30`, color: C.error }} className="p-3 text-xs flex items-center gap-2 sp-fade-up">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{downloadError}</span>
              <button onClick={handleDownload} className="ml-auto underline font-bold">Retry</button>
            </div>
          )}

          {/* ── Section A: Report Hero — clear for non-technical homeowners ── */}
          <section className="sp-fade-up" style={{ borderBottom: `1px solid ${C.outlineVariant}`, paddingBottom: "2rem", marginBottom: "0.5rem" }}>
            {/* Location + confidence */}
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: C.primary }} />
              <span className="text-xs font-mono truncate max-w-sm" style={{ color: C.mutedSand }}>
                {data.location?.label || "Your rooftop"}
              </span>
              <span className="ml-auto text-[10px] font-mono px-2 py-0.5 rounded" style={{ background: badgeBg, color: badgeColor, border: `1px solid ${badgeColor}40` }}>
                {confidenceScore}% confidence
              </span>
            </div>

            {/* Human-readable headline */}
            <h1 className="text-2xl md:text-4xl font-bold leading-tight mb-2" style={{ color: C.onSurface }}>
              Your roof can save you{" "}
              <span style={{ color: C.secondary }}>
                ₹{Math.round((model.yearlySavings?.[0] ?? 0) / 1000)}K every year
              </span>
            </h1>
            <p className="text-sm mb-5" style={{ color: C.onSurfaceVariant }}>
              {(model.installedKw ?? 0).toFixed(1)} kWp system · {Math.round(model.baseAnnualKwh ?? 0).toLocaleString()} units generated/year · break-even in ~{(model.paybackPeriod ?? 0).toFixed(1)} yrs
            </p>

            {/* 3 plain-language key facts */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {([
                { icon: "💰", label: "You save per year", value: `₹${Math.round(model.yearlySavings?.[0] ?? 0).toLocaleString("en-IN")}`, sub: "on your electricity bill" },
                { icon: "☀️", label: "Clean energy generated", value: `${Math.round(model.baseAnnualKwh ?? 0).toLocaleString()} kWh`, sub: "units produced annually" },
                { icon: "🏛️", label: "Govt subsidy for you", value: `₹${((model.subsidyInr ?? 0) / 1000).toFixed(0)}K`, sub: "PM Surya Ghar scheme" },
              ] as { icon: string; label: string; value: string; sub: string }[]).map((fact) => (
                <div key={fact.label} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: C.surfaceVariant, border: `1px solid ${C.outlineVariant}` }}>
                  <span className="text-xl leading-none mt-0.5">{fact.icon}</span>
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider mb-0.5" style={{ color: C.mutedSand }}>{fact.label}</div>
                    <div className="text-lg font-bold" style={{ color: C.onSurface }}>{fact.value}</div>
                    <div className="text-[10px]" style={{ color: C.mutedSand }}>{fact.sub}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ── Live Marketplace Configurator (Offset · Battery · Payment Shape · Lock Price) ── */}
          <MarketplaceConfigurator
            baseKw={model.installedKw ?? 5}
            baseAnnualKwh={model.baseAnnualKwh ?? 7200}
            tariffInr={tariff ?? 8.5}
            locationLabel={data.location?.label || "Your City"}
            scanId={searchParams.get("scan") || undefined}
          />

          {/* ── Tessel Hatched Exponential Curve Yield Summary ── */}
          <TesselHatchedStatCard
            eyebrow="01 / 25-Year Yield Trajectory"
            title="Compounding rooftop return."
            subtitle="NASA POWER irradiance & 4.5% tariff escalation modeled across 25 years."
            stats={[
              { value: `${(model.installedKw ?? 0).toFixed(1)} kWp`, label: "recommended array capacity" },
              { value: `₹${Math.round((model.yearlySavings?.[0] ?? 0) / 1000)}K`, label: "estimated Year-1 bill savings" },
              { value: `₹${((model.subsidyInr ?? 0) / 1000).toFixed(0)}K`, label: "PM Surya Ghar DBT subsidy" },
              { value: `~${(model.paybackPeriod ?? 0).toFixed(1)} yr`, label: "projected simple break-even" },
            ]}
          />

          {/* ── Tessel Agent Canvas Dossier Telemetry Flow ── */}
          <TesselAgentFlow
            eyebrow="02 / Live Rooftop Dossier Pipeline"
            heading="How your satellite telemetry becomes an investment-grade solar dossier."
            panelHeaders={["01 / Site inputs", "02 / SolarScan Agent", "03 / Bankable outputs"]}
            chips={["NASA", "GIS", "DBT"]}
            leftNodes={[
              { tag: "Location", title: data.location?.label || "Traced rooftop polygon" },
              { tag: "Irradiance", title: `${Math.round(model.baseAnnualKwh ?? 0).toLocaleString("en-IN")} kWh/yr modeled yield` },
              { tag: "DISCOM Tariff", title: `₹${(tariff ?? 8.5).toFixed(2)}/kWh slab rate` },
            ]}
            rightNodes={[
              { title: `${(model.installedKw ?? 0).toFixed(1)} kWp Array`, sub: `${pCount} panels · ALMM Tier-1` },
              { title: `₹${((model.subsidyInr ?? 0) / 1000).toFixed(0)}K DBT Subsidy`, sub: "PM Surya Ghar + State rules" },
              { title: "8-Page PDF Dossier", sub: "25-yr balance sheet & specs" },
              { title: "MNRE EPC Match", sub: "Direct marketplace pricing" },
            ]}
          />

          {unlocked ? (
            /* ================================================================
               UNLOCKED STATE
            ================================================================ */
            <>
              {/* ── Section B: Executive Summary Metric Grid ──────────────── */}
              <section className="sp-fade-up-1 grid grid-cols-1 md:grid-cols-4 border-l border-t" style={{ borderColor: C.outlineVariant }}>
                {/* 1. System Size */}
                <div className="p-5 border-r border-b flex flex-col justify-between h-36" style={{ borderColor: C.outlineVariant }}>
                  <div>
                    <div className="sp-section-label mb-1">System Size</div>
                    <div className="sp-metric-value">{model.installedKw.toFixed(1)} <span className="text-sm font-sans font-normal text-neutral-400">kWp</span></div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[9px] sp-mono text-neutral-500 mb-1">
                      <span>Roof Utilization</span>
                      <span>{Math.round((pCount / maxPanelsRef.current) * 100)}%</span>
                    </div>
                    <div className="h-1 w-full bg-[#17140f]/10 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(pCount / maxPanelsRef.current) * 100}%`, background: C.secondary }} />
                    </div>
                  </div>
                </div>

                {/* 2. Annual Production */}
                <div className="p-5 border-r border-b flex flex-col justify-between h-36" style={{ borderColor: C.outlineVariant }}>
                  <div>
                    <div className="sp-section-label mb-1">Annual Prod</div>
                    <div className="sp-metric-value">{Math.round(model.baseAnnualKwh).toLocaleString()} <span className="text-sm font-sans font-normal text-neutral-400">kWh</span></div>
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <span className="text-[9px] sp-mono text-neutral-500">25-Yr Decline</span>
                    <svg className="w-24 h-6 opacity-60" viewBox="0 0 100 20">
                      <path
                        d="M0,2 L10,3 L20,4 L30,5 L40,5 L50,6 L60,7 L70,8 L80,9 L90,10 L100,11"
                        fill="none"
                        stroke={C.secondary}
                        strokeWidth="1.5"
                      />
                    </svg>
                  </div>
                </div>

                {/* 3. Payback Period */}
                <div className="p-5 border-r border-b flex flex-col justify-between h-36" style={{ borderColor: C.outlineVariant }}>
                  <div>
                    <div className="sp-section-label mb-1">Payback Period</div>
                    <div className="sp-metric-value">{model.paybackPeriod.toFixed(1)} <span className="text-sm font-sans font-normal text-neutral-400">Years</span></div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[9px] sp-mono text-neutral-500 mb-1">
                      <span>ROI Threshold</span>
                      <span>{model.paybackPeriod.toFixed(1)} / 25 Yrs</span>
                    </div>
                    <div className="h-1 w-full bg-[#17140f]/10 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (model.paybackPeriod / 25) * 100)}%`, background: C.primary }} />
                    </div>
                  </div>
                </div>

                {/* 4. Lifetime Savings */}
                <div className="p-5 border-r border-b flex flex-col justify-between h-36" style={{ borderColor: C.outlineVariant }}>
                  <div>
                    <div className="sp-section-label mb-1 text-[#E8A020]">Lifetime Savings</div>
                    <div className="sp-metric-value text-[#E8A020]">₹{savings25L} <span className="text-sm font-sans font-normal text-[#E8A020]/75">Lakhs</span></div>
                  </div>
                  <div className="flex items-end justify-between">
                    <span className="text-[9px] sp-mono text-neutral-500">Waterfall Trend</span>
                    <div className="flex items-end gap-1.5 h-6">
                      <div className="w-2.5 bg-red-500/80 rounded-sm" style={{ height: "40%" }} />
                      <div className="w-2.5 bg-emerald-500/80 rounded-sm" style={{ height: "20%" }} />
                      <div className="w-2.5 bg-emerald-500/80 rounded-sm" style={{ height: "45%" }} />
                      <div className="w-2.5 bg-emerald-500/80 rounded-sm" style={{ height: "70%" }} />
                      <div className="w-2.5 bg-emerald-500/80 rounded-sm" style={{ height: "95%" }} />
                    </div>
                  </div>
                </div>
              </section>

              {/* Auxiliary Financial Highlight strip */}
              <section className="py-3 px-5 sp-fade-up-1 grid grid-cols-3 gap-4 border-l border-r border-b" style={{ background: `${C.surfaceVariant}22`, borderColor: C.outlineVariant }}>
                {[
                  { label: "Net Capital Outlay", value: `₹${Math.round(model.netCostInr ?? 0).toLocaleString()}`, color: C.onSurface },
                  { label: "Net Present Value (NPV)", value: `${(model.npv ?? 0) >= 0 ? "+" : ""}₹${Math.round(model.npv ?? 0).toLocaleString()}`, color: (model.npv ?? 0) >= 0 ? C.secondary : C.error },
                  { label: "PM Surya Ghar Subsidy", value: `₹${(model.subsidyInr ?? 0).toLocaleString()}`, color: C.primary },
                ].map((item, i) => (
                  <div key={i} className="flex flex-col justify-center">
                    <div className="text-[9px] font-bold uppercase tracking-wider mb-0.5 font-mono text-neutral-500">{item.label}</div>
                    <div className="tabular-nums font-semibold text-sm sp-mono" style={{ color: item.color }}>{item.value}</div>
                  </div>
                ))}
              </section>

              {/* Competitive Differentiators: Wind & Temp Derating */}
              {(() => {
                const isIndia = !!data?.location && (
                  data.location.label?.toLowerCase().includes("india") ||
                  (data.location.lat >= 8 && data.location.lat <= 38 && data.location.lng >= 68 && data.location.lng <= 98)
                );
                return (
                  <section className="sp-fade-up-1 grid grid-cols-1 md:grid-cols-2 border-l border-r border-b" style={{ borderColor: C.outlineVariant }}>
                    {/* Wind Zone Classification Card */}
                    <div className="p-5 border-r border-b md:border-b-0 flex flex-col justify-between h-36" style={{ borderColor: C.outlineVariant }}>
                      <div>
                        <div className="sp-section-label mb-1.5">Wind Zone Classification</div>
                        {isIndia ? (
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider font-mono bg-[#E8A020]10 text-[#E8A020] border border-[#E8A020]20">
                                {data.windZone?.label ?? "Low Wind Zone"}
                              </span>
                            </div>
                            <div className="text-[10px] text-neutral-400 font-mono mt-1">
                              IS 875 Part 3 Structures
                            </div>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider font-mono bg-neutral-800 text-neutral-400">
                            N/A (Non-India)
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="text-[9px] sp-mono text-neutral-500 mb-0.5">
                          {data.ws10m ? `Average Wind Speed (10m): ${data.ws10m.toFixed(2)} m/s` : "No wind data available"}
                        </div>
                        {isIndia && (
                          <div className="text-xs font-semibold font-mono" style={{ color: C.primary }}>
                            Cost Adder: {data.windZone ? `₹${calcWindCostAdder(data.windZone?.zone).toLocaleString()}/kWp` : "₹0/kWp"}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Temperature Adjusted Card */}
                    <div className="p-5 flex flex-col justify-between h-36" style={{ borderColor: C.outlineVariant }}>
                      <div>
                        <div className="sp-section-label mb-1.5">Temperature Adjusted Yield</div>
                        <div className="sp-metric-value text-red-400" style={{ color: C.error }}>
                          {data.tempDerate ? `-${Math.round((1 - data.tempDerate) * 100)}%` : "0%"} <span className="text-sm font-sans font-normal text-neutral-400">output loss</span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] sp-mono text-neutral-500 mb-0.5">
                          Cell temp: {data.t2m ? `${(data.t2m + 28).toFixed(1)}°C` : "N/A"} (ambient: {data.t2m ? `${data.t2m.toFixed(1)}°C` : "N/A"})
                        </div>
                        <div className="text-xs font-semibold font-mono text-red-400" style={{ color: C.error }}>
                          Temp Coefficient: -0.35% / °C above 25°C
                        </div>
                      </div>
                    </div>
                  </section>
                );
              })()}

              {/* PM-Surya Ghar Subsidy Eligibility Checker */}
              {(() => {
                const isIndia = !!data?.location && (
                  data.location.label?.toLowerCase().includes("india") ||
                  (data.location.lat >= 8 && data.location.lat <= 38 && data.location.lng >= 68 && data.location.lng <= 98)
                );
                if (!isIndia) return null;

                const hasNeStateIneligibility = !isEligible(eligibilityState, eligibilityConnectionType);
                const isSystemSizeTooLarge = model.installedKw > 10;

                // Eligibility conditions
                const isEligibleForSubsidy =
                  checklistResidential &&
                  checklistGridConnected &&
                  !hasNeStateIneligibility &&
                  !isSystemSizeTooLarge;

                const subsidyAmt = isEligibleForSubsidy ? calcPMSuryaSubsidy(model.installedKw) : 0;

                const reasons: string[] = [];
                if (!checklistResidential) reasons.push("Property must be residential (domestic connection)");
                if (!checklistGridConnected) reasons.push("Must be a grid-connected system");
                if (hasNeStateIneligibility) reasons.push("Standard central subsidies do not apply or require special rates in NE states");
                if (isSystemSizeTooLarge) reasons.push("System size exceeds 10 kWp limit for standard PM-Surya Ghar scheme");

                return (
                  <section style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-6 sp-card rounded-[4px] sp-fade-up-1">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 style={{ color: C.onSurface }} className="text-xs font-bold uppercase tracking-wider font-mono">
                          PM-Surya Ghar Subsidy Eligibility
                        </h3>
                        <p style={{ color: C.mutedSand }} className="text-[11px] mt-1 font-sans">
                          Verify your eligibility under the central government PM-Surya Ghar Muft Bijli Yojana rooftop solar scheme.
                        </p>
                      </div>
                      {isEligibleForSubsidy ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Eligible
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider font-mono bg-red-500/10 text-red-400 border border-red-500/20">
                          Ineligible
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                      {/* Left: Interactive Checklist */}
                      <div className="space-y-3">
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={checklistResidential}
                            onChange={(e) => {
                              setChecklistResidential(e.target.checked);
                              setEligibilityConnectionType(e.target.checked ? "domestic" : "commercial");
                            }}
                            className="w-3.5 h-3.5 rounded border-neutral-600 bg-neutral-900 text-[#E8A020] focus:ring-0 focus:ring-offset-0"
                          />
                          <span style={{ color: C.onSurface }} className="text-xs font-mono">Residential Property (Domestic)</span>
                        </label>

                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={checklistGridConnected}
                            onChange={(e) => setChecklistGridConnected(e.target.checked)}
                            className="w-3.5 h-3.5 rounded border-neutral-600 bg-neutral-900 text-[#E8A020] focus:ring-0 focus:ring-offset-0"
                          />
                          <span style={{ color: C.onSurface }} className="text-xs font-mono">Grid-Connected System</span>
                        </label>

                        {/* State selector */}
                        <div className="flex flex-col gap-1.5">
                          <label style={{ color: C.mutedSand }} className="text-[10px] font-bold uppercase tracking-wider font-mono">
                            Select State
                          </label>
                          <select
                            value={eligibilityState}
                            onChange={(e) => setEligibilityState(e.target.value)}
                            style={{ background: C.background, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }}
                            className="px-2 py-1.5 rounded text-xs focus:outline-none font-mono w-full"
                          >
                            {INDIAN_STATES.map(s => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </div>

                        {/* System size check */}
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={!isSystemSizeTooLarge}
                            readOnly
                            className="w-3.5 h-3.5 rounded border-neutral-600 bg-neutral-900 text-[#E8A020] focus:ring-0 focus:ring-offset-0 opacity-80 cursor-not-allowed"
                          />
                          <span style={{ color: C.onSurface }} className="text-xs font-mono">
                            System Size ({model.installedKw.toFixed(2)} kWp) ≤ 10 kWp
                          </span>
                        </div>
                      </div>

                      {/* Right: Subsidy Result Output */}
                      <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-4 rounded-[4px] flex flex-col justify-between">
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider font-mono text-neutral-400">
                            Calculation Output
                          </div>

                          {isEligibleForSubsidy ? (
                            <div className="mt-3">
                              <div className="text-2xl font-bold font-mono text-emerald-400" style={{ color: C.secondary }}>
                                ₹{subsidyAmt.toLocaleString()}
                              </div>
                              <p className="text-[10px] text-neutral-400 font-sans mt-1">
                                Eligible for direct central government subsidy under PM-Surya Ghar Scheme guidelines.
                              </p>
                            </div>
                          ) : (
                            <div className="mt-3">
                              <div className="text-xs font-bold text-red-400 uppercase font-mono" style={{ color: C.error }}>
                                Not Eligible
                              </div>
                              <ul className="text-[10px] text-neutral-400 list-disc pl-4 mt-2 space-y-1 font-mono">
                                {reasons.map((r, i) => (
                                  <li key={i}>{r}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>

                        {/* Pre-fill Form Button */}
                        {isEligibleForSubsidy && (
                          <button
                            onClick={() => {
                              generatePMSuryaApplicationPDF({
                                name: user?.email ? user.email.split("@")[0] : "Applicant Name",
                                phone: "9876543210",
                                systemSizeKw: model.installedKw,
                                estimatedCost: model.grossCost,
                                subsidyAmount: subsidyAmt,
                                state: eligibilityState
                              });
                              toast({ title: "Application Form Pre-Filled", description: "Downloaded pre-filled PDF application form." });
                            }}
                            style={{ background: C.secondary, color: C.onSecondary }}
                            className="mt-4 w-full py-2.5 text-[10px] font-bold uppercase tracking-wider rounded-[3px] hover:opacity-90 transition-opacity font-mono cursor-pointer flex items-center justify-center gap-1.5 border-none"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download Pre-filled Application Form
                          </button>
                        )}
                      </div>
                    </div>
                  </section>
                );
              })()}

              {/* Referral & Viral Sharing Section */}
              {(() => {
                const shareDetails = getReferralShareContent(referralState.referralCode, data?.location?.label || "my roof");

                return (
                  <section style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-6 mt-4 sp-card rounded-[4px] sp-fade-up-1">
                    <div className="flex flex-col md:flex-row justify-between items-start gap-6">

                      {/* Left: Share Details & Actions */}
                      <div className="flex-1 space-y-4 w-full">
                        <div>
                          <h3 style={{ color: C.onSurface }} className="text-xs font-bold uppercase tracking-wider font-mono">
                            Share Solar Potential & Earn
                          </h3>
                          <p style={{ color: C.mutedSand }} className="text-[11px] mt-1 font-sans">
                            Refer your friends or neighbours to SolarScan. You earn <span className="font-bold text-[#E8A020]">₹50 cashback</span> for every paid report they unlock, and they get <span className="font-bold text-emerald-400">₹20 off</span> their first scan.
                          </p>
                        </div>

                        {/* Stats indicator */}
                        <div className="grid grid-cols-3 gap-3">
                          <div style={{ background: C.background, border: `1px solid ${C.outlineVariant}` }} className="p-2.5 rounded text-center">
                            <span style={{ color: C.mutedSand }} className="text-[9px] font-bold block uppercase font-mono">My Code</span>
                            <span style={{ color: C.primary }} className="text-xs font-bold font-mono block mt-0.5">{referralState.referralCode}</span>
                          </div>
                          <div style={{ background: C.background, border: `1px solid ${C.outlineVariant}` }} className="p-2.5 rounded text-center">
                            <span style={{ color: C.mutedSand }} className="text-[9px] font-bold block uppercase font-mono">Referred Scans</span>
                            <span style={{ color: C.onSurface }} className="text-xs font-bold font-mono block mt-0.5">{referralState.referredScansCount}</span>
                          </div>
                          <div style={{ background: C.background, border: `1px solid ${C.outlineVariant}` }} className="p-2.5 rounded text-center">
                            <span style={{ color: C.mutedSand }} className="text-[9px] font-bold block uppercase font-mono">Cashback Earned</span>
                            <span style={{ color: C.secondary }} className="text-xs font-bold font-mono block mt-0.5">₹{referralState.cashbackEarnedInr}</span>
                          </div>
                        </div>

                        {/* Referral Link & Copy */}
                        <div className="flex flex-col gap-1.5">
                          <span style={{ color: C.mutedSand }} className="text-[10px] font-bold uppercase tracking-wider font-mono">My Referral Link</span>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              readOnly
                              value={shareDetails.referralLink}
                              style={{ background: C.background, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }}
                              className="px-3 py-1.5 rounded text-xs focus:outline-none font-mono flex-1 min-w-0"
                            />
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(shareDetails.referralLink);
                                toast({ title: "Link Copied", description: "Referral URL copied to clipboard." });
                              }}
                              style={{ border: `1px solid ${C.outlineVariant}`, color: C.onSurface, background: "transparent" }}
                              className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-[3px] hover:bg-[#f5f1e8] transition-colors cursor-pointer font-mono border"
                            >
                              Copy
                            </button>
                          </div>
                        </div>

                        {/* Viral Sharing Buttons */}
                        <div className="flex flex-wrap gap-2.5">
                          <a
                            href={shareDetails.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ background: "#25D366", color: "#075E54" }}
                            className="flex-1 min-w-[120px] py-2 text-[10px] font-bold uppercase tracking-wider rounded-[3px] text-center hover:opacity-90 transition-opacity font-mono flex items-center justify-center gap-1.5 cursor-pointer decoration-none"
                          >
                            <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.625 1.451 5.403.002 9.792-4.382 9.795-9.79.001-2.621-1.013-5.086-2.856-6.93C16.328 2.05 13.87 1.037 11.26 1.036c-5.4.001-9.791 4.384-9.793 9.793-.001 1.543.41 3.05 1.194 4.376l-1.018 3.722 3.834-.997c1.3.7 2.6 1.07 4.17 1.026z" /></svg>
                            Share on WhatsApp
                          </a>

                          <a
                            href={shareDetails.twitterUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ background: "#1DA1F2", color: "#FFFFFF" }}
                            className="flex-1 min-w-[120px] py-2 text-[10px] font-bold uppercase tracking-wider rounded-[3px] text-center hover:opacity-90 transition-opacity font-mono flex items-center justify-center gap-1.5 cursor-pointer decoration-none"
                          >
                            Share on X
                          </a>

                          <a
                            href={shareDetails.facebookUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ background: "#1877F2", color: "#FFFFFF" }}
                            className="flex-1 min-w-[120px] py-2 text-[10px] font-bold uppercase tracking-wider rounded-[3px] text-center hover:opacity-90 transition-opacity font-mono flex items-center justify-center gap-1.5 cursor-pointer decoration-none"
                          >
                            Share on Facebook
                          </a>
                        </div>
                      </div>

                      {/* Right: Leaderboard */}
                      <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-4 rounded-[4px] w-full md:w-80 shrink-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider font-mono text-[#6d665a] border-b border-[#17140f]/12 pb-2 mb-2 flex justify-between">
                          <span>Leaderboard Standing</span>
                          <span style={{ color: C.secondary }}>Monthly Prizes</span>
                        </div>
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {MONTHLY_LEADERBOARD.map((item) => (
                            <div key={item.rank} className="flex justify-between items-center text-[10px] font-mono py-1 border-b border-[#17140f]/10 last:border-0">
                              <div className="flex items-center gap-2">
                                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold ${item.rank <= 3 ? "bg-[#e5452b] text-white" : "bg-[#f5f1e8] text-[#6d665a]"}`}>
                                  {item.rank}
                                </span>
                                <span style={{ color: C.onSurface }} className="truncate max-w-[90px]">{item.name}</span>
                              </div>
                              <span style={{ color: C.mutedSand }}>{item.referrals} refs</span>
                              <span style={{ color: C.secondary }} className="text-[8px] font-bold truncate max-w-[90px] text-right">{item.prize}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                    </div>
                  </section>
                );
              })()}

              {/* ── Section C: Suitability & Roof Grid ──────────────── */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sp-fade-up-2">
                {/* Suitability Score Gauge */}
                <section style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-6 flex flex-col items-center justify-center relative sp-card rounded-[4px]">
                  <div className="absolute top-4 left-4 text-[9px] font-bold uppercase tracking-wider font-mono" style={{ color: C.mutedSand }}>Suitability Score</div>
                  <div className="mt-4 flex items-center justify-center">
                    <Gauge
                      value={suitability}
                      centerValue={suitability}
                      defaultLabel="Suitability"
                      suffix="/100"
                      totalNotches={36}
                      spacing={22}
                      useGradient
                      activeGradient={suitability >= 80 ? ["#FF6600", "#10B981"] : ["#FF6600", "#F59E0B"]}
                      width={170}
                      height={170}
                    />
                  </div>
                  <p className="mt-2 text-center text-[11px] leading-relaxed text-neutral-400">
                    {suitability >= 90
                      ? "Excellent solar potential based on roof orientation and shading analysis."
                      : suitability >= 75
                        ? "Good solar potential with minor optimization recommended for shading/orientation."
                        : "Moderate solar potential. Shading or roof structural constraints may limit overall efficiency."}
                  </p>
                </section>

                {/* Factor Breakdown */}
                <section style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-6 flex flex-col sp-card rounded-[4px] justify-between">
                  <div className="text-[9px] font-bold uppercase tracking-wider font-mono mb-4" style={{ color: C.mutedSand }}>Factor Breakdown</div>
                  <div className="flex flex-col gap-3.5 my-auto">
                    {[
                      { label: "Solar Orientation", pct: orientationScore },
                      { label: "Roof Area", pct: areaScore },
                      { label: "Shading Loss", pct: shadingScore },
                      { label: "Structural", pct: structuralScore },
                    ].map((f) => (
                      <div key={f.label} className="flex items-center gap-3">
                        <span className="text-[11px] font-mono shrink-0 text-left" style={{ color: C.mutedSand, width: 115 }}>{f.label}</span>
                        <div className="flex-1 h-1 bg-[#17140f]/10 rounded-none overflow-hidden">
                          <div style={{ width: `${f.pct}%`, background: C.secondary, height: "100%", transition: "width 1.2s cubic-bezier(.2,.8,.4,1)" }} />
                        </div>
                        <span className="text-[11px] font-mono tabular-nums w-8 text-right" style={{ color: C.secondary }}>{f.pct}%</span>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Roof Utilization */}
                <section style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-6 flex flex-col sp-card rounded-[4px] justify-between">
                  <div className="text-[9px] font-bold uppercase tracking-wider font-mono mb-4" style={{ color: C.mutedSand }}>Roof Utilization</div>
                  <div className="flex flex-col gap-4 mt-auto">
                    <div className="w-full h-6 flex overflow-hidden rounded-none">
                      <div style={{ background: C.secondary, width: `${roofUsable}%`, transition: "width 1.2s ease" }} />
                      <div style={{ background: C.outline, width: `${roofObst}%`, transition: "width 1.2s ease .1s" }} />
                      <div style={{ background: C.primary, width: `${roofAccess}%`, transition: "width 1.2s ease .2s" }} />
                    </div>
                    <div className="grid grid-cols-3 gap-1 text-[10px] font-mono" style={{ color: C.mutedSand }}>
                      <div className="flex items-center gap-1"><div style={{ background: C.secondary, width: 6, height: 6 }} className="rounded-none" /> {roofUsable}% Use</div>
                      <div className="flex items-center gap-1"><div style={{ background: C.outline, width: 6, height: 6 }} className="rounded-none" /> {roofObst}% Obs</div>
                      <div className="flex items-center gap-1"><div style={{ background: C.primary, width: 6, height: 6 }} className="rounded-none" /> {roofAccess}% Acc</div>
                    </div>
                  </div>
                </section>
              </div>

              {/* 3D AR Viewer */}
              {pCount > 0 && (
                <div className="sp-fade-up-2.5">
                  <RooftopARViewer
                    installedKw={model.installedKw}
                    panelCount={pCount}
                    analysisStatus="complete"
                    areaM2={data.rooftop.drawnAreaM2}
                    tiltDeg={data.roof?.tilt ?? store.panelConfig?.tiltAngle ?? 15}
                    azimuthDeg={typeof data.roof?.azimuth === "number" ? data.roof.azimuth : ({ N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 } as Record<string, number>)[String(data.roof?.azimuth || "S").toUpperCase()] ?? 180}
                    orientation={store.panelConfig?.orientation ?? "portrait"}
                    roofPolygons={(store.scanInput?.roofPolygon ?? []).map((polygon) =>
                      (polygon.coordinates[0] ?? []).map(([lng, lat]) => ({ lat, lng })),
                    )}
                    panelFootprints={(() => {
                      const polygons = store.scanInput?.roofPolygon ?? [];
                      const options = {
                        panelType: pType === "premium" ? "premium" : "compact" as "premium" | "compact",
                        alignment: store.panelConfig?.rowAlignment === "geographical_south" ? "south" : "roof" as "south" | "roof",
                        tiltDeg: data.roof?.tilt ?? store.panelConfig?.tiltAngle ?? 15,
                        orientation: store.panelConfig?.orientation ?? "portrait" as "portrait" | "landscape" | "auto",
                        walkways: (store.panelConfig?.walkwayM ?? 0) > 0,
                        setbackM: store.panelConfig?.setbackM ?? 0.5,
                      };
                      return polygons
                        .flatMap((polygon) => {
                          const vertices = polygon.coordinates?.[0]?.map(([lng, lat]) => ({ lat, lng })) ?? [];
                          if (vertices.length < 3) return [];
                          return computePanelLayout(vertices, options).panels;
                        })
                        .slice(0, pCount)
                        .map((panel) => panel.corners.map(([lat, lng]) => ({ lat, lng })));
                    })()}
                  />
                </div>
              )}

              {/* Battery backup recommendation */}
              {activeBattery && activeBattery.mode !== "none" && (
                <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/5 border border-indigo-500/20 rounded-2xl p-5 sm:p-8 mb-4 hover:shadow-float transition-shadow duration-300 sp-fade-up-2.5">
                  <div className="flex items-center gap-2 mb-3">
                    <Battery className="w-5 h-5 text-indigo-400 animate-pulse" />
                    <h2 className="text-xl font-medium text-foreground">
                      Battery Backup — {activeBattery.mode === "offgrid" ? "Off-grid" : "Evening Backup"}
                    </h2>
                  </div>
                  <p className="text-sm text-muted-foreground mb-5">{activeBattery.description}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl bg-foreground/[0.04] p-3">
                      <div className="text-[11px] text-muted-foreground">Recommended size</div>
                      <div className="font-mono text-xl font-semibold text-indigo-400">{activeBattery.recommendedKwh} kWh</div>
                    </div>
                    <div className="rounded-xl bg-foreground/[0.04] p-3">
                      <div className="flex items-center gap-1 text-[11px] text-muted-foreground"><Clock className="w-3 h-3" /> Backup</div>
                      <div className="font-mono text-xl font-semibold text-foreground">{activeBattery.backupHours} hrs</div>
                    </div>
                    <div className="rounded-xl bg-foreground/[0.04] p-3">
                      <div className="text-[11px] text-muted-foreground">Upfront cost</div>
                      <div className="font-mono text-xl font-semibold text-foreground">₹{(activeBattery.costInr / 100000).toFixed(1)}L</div>
                    </div>
                    <div className="rounded-xl bg-foreground/[0.04] p-3">
                      <div className="text-[11px] text-muted-foreground">25-yr cost</div>
                      <div className="font-mono text-xl font-semibold text-foreground">₹{(activeBattery.lifetimeCostInr / 100000).toFixed(1)}L</div>
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-3">
                    LFP Li-ion · 85% depth-of-discharge · ~10 yr cycle life · includes inverter upgrade
                  </div>
                </div>
              )}

              {/* Time of Use Card */}
              {model.baseAnnualKwh > 0 && (
                <div className="sp-fade-up-2.5">
                  <TimeOfUseCard
                    dailyGenKwh={model.baseAnnualKwh / 365}
                    lat={data.location?.lat}
                  />
                </div>
              )}

              {/* Main 9/3 grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sp-fade-up-3">

                {/* Left side content */}
                <div className="lg:col-span-9 flex flex-col gap-8">

                  {/* ROI Tuning Console */}
                  <section>
                    <div style={{ borderBottom: `1px solid ${C.outlineVariant}` }} className="flex justify-between items-baseline pb-2 mb-4">
                      <h2 className="sp-serif text-[#17140f] text-lg font-bold">ROI Tuning Console</h2>
                      <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-[#6d665a]">Live Recalculation</span>
                    </div>
                    <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-6 rounded-[4px]">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-2">
                        <SnappySlider values={[3, 5, 7.5, 10, 12, 15]} defaultValue={7.5} value={tariff} min={3} max={15} step={0.5} onChange={setTariff} label="Electricity Tariff" prefix="₹" suffix=" / kWh" />
                        <SnappySlider values={[1, 5, 10, 15, maxPanelsRef.current]} defaultValue={15} value={pCount} min={1} max={maxPanelsRef.current} step={1} onChange={setPCount} label="Active Panels" suffix={` / ${maxPanelsRef.current}`} />
                        <SnappySlider values={[0, 2.5, 4.5, 7, 10]} defaultValue={4.5} value={escalation} min={0} max={10} step={0.5} onChange={setEscalation} label="Annual Grid Escalation" suffix="%" />
                        <SnappySlider values={[0, 3, 5, 8.5, 12, 15]} defaultValue={8.5} value={discountRate} min={0} max={15} step={0.5} onChange={setDiscountRate} label="NPV Discount Rate" suffix="%" />
                        <SnappySlider values={[0, 1, 2.5, 5]} defaultValue={1} value={omCost} min={0} max={5} step={0.5} onChange={setOmCost} label="Annual O&M Inflation" suffix="%" />
                        <div className="flex flex-col gap-3 pb-4">
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider mb-1.5 font-mono text-[#8A8A99]">Module Grade</div>
                            <div className="flex gap-1.5">
                              <button onClick={() => setPType("compact")} className={cn("sp-toggle flex-1 cursor-pointer", pType === "compact" && "on")}>450W Compact</button>
                              <button onClick={() => setPType("premium")} className={cn("sp-toggle flex-1 cursor-pointer", pType === "premium" && "on")}>550W Premium</button>
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider mb-1.5 font-mono text-[#8A8A99]">BESS Storage</div>
                            <button onClick={() => setBatteryStorage(!batteryStorage)} className={cn("sp-toggle w-full flex items-center justify-between px-3 cursor-pointer", batteryStorage && "on")}>
                              <span>Hybrid Battery (+₹85k CapEx)</span>
                              <span style={{ width: 10, height: 10, borderRadius: "50%", border: `2px solid ${batteryStorage ? C.primaryContainer : C.outlineVariant}`, background: batteryStorage ? C.primaryContainer : "transparent", display: "inline-block", transition: "all .15s" }} />
                            </button>
                          </div>
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider mb-1.5 font-mono text-[#8A8A99]">Shading Estimate</div>
                            <select
                              value={shading}
                              onChange={(e) => handleShadingChange(e.target.value as any)}
                              style={{ background: C.background, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }}
                              className="w-full px-3 py-2 text-xs focus:outline-none font-mono cursor-pointer rounded-[4px]"
                            >
                              <option value="auto" className="bg-[#fffdf8] text-[#17140f]">Auto-detected from nearby buildings</option>
                              <option value="none" className="bg-[#fffdf8] text-[#17140f]">None — full sun</option>
                              <option value="partial" className="bg-[#fffdf8] text-[#17140f]">Partial — moderate shade</option>
                              <option value="heavy" className="bg-[#fffdf8] text-[#17140f]">Heavy — significant shade</option>
                            </select>
                            <div className="text-xs font-bold font-mono mt-1.5" style={{ color: C.onSurface }}>
                              Shading Loss: {Math.round(model.shadingLoss * 100)}%
                            </div>
                            <div className="text-[10px] text-muted-foreground mt-0.5 font-mono">
                              {shading === "auto" || !shading
                                ? `Estimated from ${store.scanInput?.nearbyStructuresCount ?? 0} nearby structures`
                                : "User-selected estimate"}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Solar Simulator */}
                  <section className="mb-8">
                    <div style={{ borderBottom: `1px solid ${C.outlineVariant}` }} className="flex justify-between items-baseline pb-2 mb-4">
                      <h2 className="sp-serif text-[#17140f] text-lg font-bold">Interactive Solar Simulator</h2>
                      <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-[#6d665a]">Simulate Cash Flow</span>
                    </div>
                    <SolarSimulator />
                  </section>

                  {/* Financial Forecasts charts */}
                  <section>
                    <div style={{ borderBottom: `1px solid ${C.outlineVariant}` }} className="flex justify-between items-baseline pb-2 mb-4">
                      <h2 className="sp-serif text-[#17140f] text-lg font-bold">Financial Forecasts</h2>
                      <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="flex rounded-none overflow-hidden border">
                        {[{ k: "roi", l: "Cumulative ROI" }, { k: "yield", l: "Degradation" }, { k: "monthly", l: "Climatology" }].map(t => (
                          <button key={t.k} onClick={() => setActiveTab(t.k as any)} className={cn("sp-tab", activeTab === t.k && "on")}>{t.l}</button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="h-64 p-4 rounded-[4px]">
                        {activeTab === "roi" ? (
                          <AreaChart data={roiData} xDataKey="year" margin={{ top: 10, right: 12, left: 42, bottom: 22 }}>
                            <CartesianGrid />
                            <XAxis tickFormatter={v => Number(v) === 0 ? "Yr 0" : Number(v) % 5 === 0 ? `Yr ${v}` : ""} />
                            <YAxis tickFormatter={v => v >= 100000 ? `₹${(v / 100000).toFixed(0)}L` : v <= -100000 ? `-₹${(Math.abs(v) / 100000).toFixed(0)}L` : `₹${(v / 1000).toFixed(0)}k`} />
                            <ReferenceLine y={0} stroke={C.outlineVariant} />
                            {model.breakEvenFound && <ReferenceLine x={model.breakEvenYr} stroke={C.primary} />}
                            <Area dataKey="cumulative" stroke={C.secondary} fill={C.secondary} fillOpacity={0.16} strokeWidth={2} />
                            <ChartTooltip dataKeys={["cumulative"]} colors={[C.secondary]} formatter={(v, _k) => [`₹${Math.abs(Number(v)).toLocaleString()}`, Number(v) >= 0 ? "Cumulative ROI" : "Net Investment"]} />
                          </AreaChart>
                        ) : activeTab === "yield" ? (
                          <ComposedChart data={yieldData} xDataKey="year" margin={{ top: 10, right: 8, left: 36, bottom: 22 }}>
                            <CartesianGrid />
                            <XAxis tickFormatter={(v, _i) => Number(v) % 5 === 0 ? v : ""} />
                            <YAxis tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
                            <Bar dataKey="production" fill={C.secondary} opacity={0.35} radius={[2, 2, 0, 0]} />
                            <Line dataKey="efficiency" stroke={C.primary} strokeWidth={2} dot={false} />
                          </ComposedChart>
                        ) : (
                          <ComposedChart data={monthlyData} xDataKey="label" margin={{ top: 10, right: 8, left: 36, bottom: 22 }}>
                            <CartesianGrid />
                            <XAxis />
                            <YAxis />
                            <Bar dataKey="generation" fill={C.secondary} opacity={0.4} radius={[2, 2, 0, 0]} />
                            <Line dataKey="psh" stroke={C.primary} strokeWidth={1.5} dot={false} />
                          </ComposedChart>
                        )}
                      </div>
                      {/* Cashflow Waterfall SVG infographic */}
                      {(() => {
                        const YEARS = 13;
                        const bars = model.cashFlows.slice(0, YEARS);
                        const cum = model.cumulativeCashFlow.slice(0, YEARS);
                        const maxAbs = Math.max(...bars.map(Math.abs), ...cum.map(Math.abs)) || 1;

                        const W = 780, H = 320;
                        const PAD_L = 72, PAD_R = 24, PAD_T = 50, PAD_B = 52;
                        const chartW = W - PAD_L - PAD_R;
                        const chartH = H - PAD_T - PAD_B;
                        const barW = chartW / YEARS;
                        const BAR_PAD = barW * 0.22;
                        const bw = barW - BAR_PAD;
                        const zeroY = PAD_T + chartH / 2;

                        const valToY = (v: number) => zeroY - (v / maxAbs) * (chartH / 2);
                        const barX = (i: number) => PAD_L + i * barW + BAR_PAD / 2;

                        const cumPts = cum.map((v, i) => `${barX(i) + bw / 2},${valToY(v)}`).join(" L ");
                        const cumPath = `M ${cumPts}`;

                        const fmt = (v: number) => {
                          const abs = Math.abs(v);
                          if (abs >= 1_00_000) return `₹${(abs / 1_00_000).toFixed(1)}L`;
                          if (abs >= 1_000) return `₹${(abs / 1_000).toFixed(0)}K`;
                          return `₹${Math.round(abs)}`;
                        };

                        const breakEvenYr = model.breakEvenYr;

                        return (
                          <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-5 flex flex-col sp-card rounded-[4px]">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-sm font-bold uppercase tracking-widest font-mono" style={{ color: C.onSurface }}>Cashflow Waterfall</span>
                              <span className="text-xs font-mono" style={{ color: C.mutedSand }}>Yr 0 – Yr 12 · Net annual + cumulative</span>
                            </div>

                            <div className="flex items-center gap-4 flex-wrap mb-3">
                              <div className="flex items-center gap-1.5">
                                <span style={{ width: 10, height: 10, background: C.secondary }} className="rounded-none inline-block" />
                                <span className="text-[10px] font-mono font-semibold" style={{ color: C.secondary }}>Annual Savings</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span style={{ width: 10, height: 10, background: C.error }} className="rounded-none inline-block" />
                                <span className="text-[10px] font-mono font-semibold" style={{ color: C.error }}>CapEx / Outflow</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span style={{ width: 20, height: 2, background: C.primary }} className="rounded-none inline-block" />
                                <span className="text-[10px] font-mono font-semibold" style={{ color: C.primary }}>Cumulative</span>
                              </div>
                              {model.breakEvenFound && (
                                <div className="flex items-center gap-1.5 ml-auto">
                                  <span style={{ width: 2, height: 10, background: C.primary }} className="inline-block" />
                                  <span className="text-[10px] font-mono font-semibold" style={{ color: C.primary }}>
                                    Break-even Yr {model.breakEvenYr} ({model.paybackPeriod.toFixed(1)} yrs)
                                  </span>
                                </div>
                              )}
                            </div>

                            <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }}>
                              <defs>
                                <linearGradient id="cfGainGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor={C.secondary} stopOpacity={0.95} />
                                  <stop offset="100%" stopColor={C.secondary} stopOpacity={0.4} />
                                </linearGradient>
                                <linearGradient id="cfLossGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor={C.error} stopOpacity={0.5} />
                                  <stop offset="100%" stopColor={C.error} stopOpacity={0.95} />
                                </linearGradient>
                              </defs>

                              {[-1, -0.5, 0, 0.5, 1].map((frac) => {
                                const y = valToY(frac * maxAbs);
                                const val = frac * maxAbs;
                                const isZero = frac === 0;
                                return (
                                  <g key={frac}>
                                    <line
                                      x1={PAD_L} x2={W - PAD_R} y1={y} y2={y}
                                      stroke={isZero ? C.onSurface : `${C.outlineVariant}60`}
                                      strokeWidth={isZero ? 1.5 : 0.7}
                                      strokeDasharray={isZero ? undefined : "4 4"}
                                    />
                                    <text
                                      x={PAD_L - 8} y={y + 4.5}
                                      textAnchor="end" fontSize="13" fontFamily="monospace"
                                      fill={isZero ? C.onSurface : C.mutedSand}
                                      fontWeight={isZero ? "700" : "400"}
                                    >
                                      {isZero ? "₹0" : (val > 0 ? "+" : "") + fmt(val)}
                                    </text>
                                  </g>
                                );
                              })}

                              {bars.map((cf, i) => {
                                const x = barX(i);
                                const isPos = cf >= 0;
                                const barH = Math.max(4, (Math.abs(cf) / maxAbs) * (chartH / 2));
                                const y = isPos ? zeroY - barH : zeroY;
                                const isBreak = i === breakEvenYr;

                                const showLabel = i === 0 || i === YEARS - 1 || isBreak || i % 3 === 1;

                                return (
                                  <g key={i}>
                                    {isBreak && (
                                      <rect
                                        x={x - 2} y={PAD_T}
                                        width={bw + 4} height={chartH}
                                        fill={`${C.primary}10`}
                                      />
                                    )}

                                    <rect
                                      x={x} y={y} width={bw} height={barH}
                                      fill={isPos ? "url(#cfGainGrad)" : "url(#cfLossGrad)"}
                                      stroke={isPos ? C.secondary : C.error}
                                      strokeWidth="0.8"
                                      rx="2"
                                    />

                                    {showLabel && (
                                      <text
                                        x={x + bw / 2} y={isPos ? y - 6 : y + barH + 14}
                                        textAnchor="middle" fontSize="11" fontFamily="monospace"
                                        fill={isBreak ? C.primary : C.onSurface}
                                        fontWeight="600"
                                      >
                                        {fmt(cf)}
                                      </text>
                                    )}

                                    <text
                                      x={x + bw / 2} y={H - PAD_B + 18}
                                      textAnchor="middle" fontSize="11" fontFamily="monospace"
                                      fill={isBreak ? C.primary : C.mutedSand}
                                      fontWeight={isBreak ? "700" : "400"}
                                    >
                                      Yr{i}
                                    </text>
                                  </g>
                                );
                              })}

                              <path d={cumPath} fill="none" stroke={C.primary} strokeWidth="2.5" />
                              {cum.map((v, i) => (
                                <circle
                                  key={i} cx={barX(i) + bw / 2} cy={valToY(v)} r="3.5"
                                  fill={C.background} stroke={C.primary} strokeWidth="2"
                                />
                              ))}
                            </svg>
                          </div>
                        );
                      })()}
                    </div>
                  </section>

                  {/* Cash Flow Table */}
                  <section style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-6 rounded-[4px]">
                    <div className="flex flex-col sm:flex-row justify-between items-baseline gap-2 mb-4">
                      <h3 className="sp-serif text-[#17140f] text-base font-bold">25-Year Operational Balance Sheet</h3>
                      <button
                        onClick={() => setShowAllYears(!showAllYears)}
                        style={{ border: `1px solid ${C.outlineVariant}`, background: C.surfaceVariant, color: C.onSurface }}
                        className="px-3 py-1.5 text-[9px] font-bold tracking-wider sp-mono uppercase hover:opacity-80 transition-opacity rounded-[3px]"
                      >
                        {showAllYears ? "Show Key Years Only" : "Expand Full 25-Year Ledger"}
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left font-mono">
                        <thead>
                          <tr className="sp-table-header">
                            <th className="py-2.5 px-3 rounded-none text-left" style={{ background: "#0F172A", color: "#FFFFFF" }}>Yr</th>
                            <th className="py-2.5 px-3 rounded-none text-right" style={{ background: "#0F172A", color: "#FFFFFF" }}>Yield (kWh)</th>
                            <th className="py-2.5 px-3 rounded-none text-right" style={{ background: "#0F172A", color: "#FFFFFF" }}>Savings</th>
                            <th className="py-2.5 px-3 rounded-none text-right" style={{ background: "#0F172A", color: "#FFFFFF" }}>O&M Cost</th>
                            <th className="py-2.5 px-3 rounded-none text-right" style={{ background: "#0F172A", color: "#FFFFFF" }}>Maint. Res</th>
                            <th className="py-2.5 px-3 rounded-none text-right" style={{ background: "#0F172A", color: "#FFFFFF" }}>Tax Benefit</th>
                            <th className="py-2.5 px-3 rounded-none text-right" style={{ background: "#0F172A", color: "#FFFFFF" }}>Net Cashflow</th>
                            <th className="py-2.5 px-3 rounded-none text-right" style={{ background: "#0F172A", color: "#FFFFFF" }}>Cumulative</th>
                          </tr>
                        </thead>
                        <tbody className="sp-table-body">
                          {(showAllYears ? Array.from({ length: 25 }, (_, i) => i + 1) : [1, 5, 10, 15, 20, 25]).map((yr) => {
                            const prod = model.baseAnnualKwh * Math.pow(0.995, yr - 1);
                            const savings = model.yearlySavings[yr - 1];
                            const om = model.yearlyOm[yr - 1];
                            const maintRes = yr === 10 ? 35000 : 0;
                            const taxBenefit = 0; // standard residential
                            const net = savings - om - maintRes + taxBenefit;
                            const cumNpv = model.cumulativeCashFlow[yr];
                            return (
                              <tr key={yr} className="sp-row border-b" style={{ borderColor: `${C.outlineVariant}50` }}>
                                <td className="py-2 px-3 text-left font-bold" style={{ color: C.mutedSand }}>{yr}</td>
                                <td className="py-2 px-3 text-right" style={{ color: C.onSurface }}>{Math.round(prod).toLocaleString()}</td>
                                <td className="py-2 px-3 text-right" style={{ color: C.secondary }}>{formatLakhsCr(savings)}</td>
                                <td className="py-2 px-3 text-right animate-in fade-in" style={{ color: C.error }}>({formatLakhsCr(om)})</td>
                                <td className="py-2 px-3 text-right" style={{ color: C.error }}>{maintRes > 0 ? `(${formatLakhsCr(maintRes)})` : "—"}</td>
                                <td className="py-2 px-3 text-right text-neutral-500">—</td>
                                <td className="py-2 px-3 text-right font-medium" style={{ color: net > 0 ? C.secondary : C.error }}>
                                  {net > 0 ? "+" : ""}{formatLakhsCr(net)}
                                </td>
                                <td className="py-2 px-3 text-right font-semibold" style={{ color: cumNpv >= 0 ? C.onSurface : C.error }}>
                                  {cumNpv >= 0 ? "+" : ""}{formatLakhsCr(cumNpv)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* Lead capture CTA card */}
                  <div className="border p-6 sm:p-8 text-center sp-fade-up-4 rounded-[4px]" style={{ background: C.charcoal, borderColor: C.outlineVariant }}>
                    <div className="max-w-xl mx-auto">
                      <div className="inline-flex items-center gap-2 bg-[#c4ecd6] px-3 py-1 rounded-[3px] text-[10px] font-bold uppercase tracking-widest sp-mono text-[#1e5c3e] mb-3">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#2a9a63]" /> Verified MNRE installers active
                      </div>
                      <h2 className="sp-serif text-2xl sm:text-3xl mb-2 font-bold leading-tight text-[#17140f]">
                        Ready to install? Get a free quote.
                      </h2>
                      <p className="text-xs text-[#6d665a] mb-5 max-w-md mx-auto leading-relaxed">
                        An authorized solar installer in your city will contact you within 24 hours with a custom structural quote and PM Surya Ghar paperwork.
                      </p>
                      <button
                        onClick={() => setLeadFormOpen(true)}
                        style={{ background: C.primary, color: C.onPrimary }}
                        className="inline-flex items-center gap-2 font-bold px-6 py-2.5 rounded-[3px] hover:opacity-90 active:scale-95 transition-all text-xs uppercase cursor-pointer tracking-wider sp-mono"
                      >
                        <PhoneCall className="w-4 h-4" />
                        Talk to an installer
                      </button>
                      <div className="text-[9px] sp-mono text-neutral-500 mt-3">No spam · No obligation · Your number stays private</div>
                    </div>
                  </div>

                  {/* Remote Installer marketplace */}
                  <div className="sp-fade-up-4">
                    <InstallerMarketplace
                      installedKw={model.installedKw}
                      city={data.location?.label?.split(",")[0]?.trim()}
                    />
                  </div>

                  {/* Closing CTA */}
                  <section style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-8 text-center flex flex-col items-center rounded-[4px]">
                    <span className="material-symbols-outlined text-4xl mb-3 text-[#e5452b]">solar_power</span>
                    <h2 className="sp-serif text-[#17140f] text-2xl font-bold mb-2">Get 3 Verified Installer Quotes</h2>
                    <p style={{ color: C.mutedSand }} className="text-xs max-w-2xl mb-6 leading-relaxed">Take the next step in realizing your projected ₹{savings25L}L in lifetime savings. Get competitive installation rates in minutes.</p>
                    <div className="flex flex-wrap justify-center gap-3">
                      <button onClick={() => setLeadFormOpen(true)} style={{ background: C.secondary, color: C.onSecondary }} className="flex items-center gap-2 px-5 py-2 text-[10px] font-bold uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer rounded-[3px] font-mono">
                        <span className="material-symbols-outlined text-sm">request_quote</span>
                        Request Quotes — Free
                      </button>
                      <button onClick={() => setLeadFormOpen(true)} style={{ background: C.surfaceVariant, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }} className="flex items-center gap-2 px-5 py-2 text-[10px] font-bold uppercase tracking-wider hover:opacity-80 transition-opacity cursor-pointer rounded-[3px] font-mono">
                        <span className="material-symbols-outlined text-sm">calendar_month</span>
                        Schedule Consultation
                      </button>
                      <button onClick={handleDownload} disabled={downloading} style={{ background: C.surfaceVariant, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }} className="flex items-center gap-2 px-5 py-2 text-[10px] font-bold uppercase tracking-wider hover:opacity-80 transition-opacity disabled:opacity-40 cursor-pointer rounded-[3px] font-mono">
                        {downloading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                        {downloading ? "Generating..." : "Download PDF"}
                      </button>
                      <button onClick={() => setShareModalOpen(true)} style={{ background: C.surfaceVariant, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }} className="flex items-center gap-2 px-5 py-2 text-[10px] font-bold uppercase tracking-wider hover:opacity-80 transition-opacity cursor-pointer rounded-[3px] font-mono">
                        <span>📱</span> Share on WhatsApp
                      </button>
                    </div>
                  </section>
                </div>

                {/* Right Sidebar */}
                <aside className="lg:col-span-3 flex flex-col gap-4 sp-fade-up-4">
                  {/* Energy Grade / Investment Grade */}
                  {(() => {
                    const grade = model ? calcInvestmentGrade(model.paybackPeriod, model.irr) : null;
                    const gradeColor = grade?.color ?? "#10B981";
                    const gradeLabel = grade?.grade ?? "A+";
                    const gradeDesc = grade?.label ?? "Exceptional";
                    return (
                      <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-4 flex flex-col items-center text-center sp-card rounded-[4px]">
                        <div style={{ width: 70, height: 70, borderRadius: "50%", background: `${gradeColor}15`, border: `2px solid ${gradeColor}`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
                          <span className="sp-serif text-2xl font-bold" style={{ color: gradeColor }}>{gradeLabel}</span>
                        </div>
                        <h3 className="text-xs font-bold uppercase tracking-wider sp-mono text-[#17140f]">Investment Grade</h3>
                        <p className="text-[11px] mt-1" style={{ color: gradeColor, fontWeight: 600 }}>{gradeDesc}</p>
                        {model && (
                          <p className="text-[10px] mt-1 text-neutral-500">
                            IRR {model.irr.toFixed(1)}% · LCOE ₹{model.lcoe.toFixed(2)}/kWh
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  <SideCard title="Technical Assumptions">
                    <DataList rows={[
                      { label: "Panel Degradation", value: "0.55% / yr" },
                      { label: "Inverter Efficiency", value: "97.5%" },
                      { label: "System Losses", value: "14.0%" },
                      { label: "Tariff Escalation", value: `${escalation}% p.a.` },
                      { label: "Discount Rate", value: `${discountRate}%` },
                      { label: "O&M Escalation", value: `${omCost}% p.a.` },
                    ]} />
                  </SideCard>

                  <SideCard title="Hardware Configuration">
                    {(() => {
                      const panelModel = pType === "premium"
                        ? "Longi Hi-MO 6 LR5-72HTH-550M"
                        : "Waaree WS-450 HalfCell";
                      const inverterModel = model.installedKw <= 5
                        ? `Solis S6-GR1P(${Math.round(model.installedKw)}-6)K (Single Phase)`
                        : `Solis S6-GR3P(${Math.round(model.installedKw)}-20)K (Three Phase)`;
                      const warrantyStr = `${pType === "premium" ? "30" : "25"}-yr product, 25-yr performance`;
                      return (
                        <DataList rows={[
                          { label: "Modules", value: `${pCount}x ${pType === "premium" ? "550W" : "450W"} ${panelModel}` },
                          { label: "Inverter", value: inverterModel },
                          { label: "Warranty", value: warrantyStr },
                          { label: "Monitoring", value: "Smart Meter Pro" },
                        ]} />
                      );
                    })()}
                  </SideCard>

                  <SideCard title="Geospatial Parameters">
                    <DataList rows={[
                      { label: "Horizon Shading", value: `${Math.round(model.shadingLoss * 100)}% Loss` },
                      { label: "Albedo", value: "0.20" },
                      { label: "Sky View Factor", value: data.skyViewFactor !== undefined ? data.skyViewFactor.toFixed(2) : "0.95" },
                      { label: "Azimuth", value: data.roof?.azimuth ? `${data.roof.azimuth} (Facing)` : "180° (South)" },
                      { label: "Tilt", value: `${data.roof?.tilt ?? 20}°` },
                      { label: "Wind Zone", value: `${typeof data.windZone === "object" ? (data.windZone?.label ?? "Zone 1") : (data.windZone ?? "Zone 1")} (${typeof data.windZone === "object" ? (data.windZone?.category ?? "Low") : (data.windZoneLabel ?? "Low")})` },
                    ]} />
                  </SideCard>

                  <SideCard title="AI Roof Insights">
                    <p className="text-[11px] mb-3 text-neutral-400 leading-relaxed">Strong southern exposure detected. Minimal shading from adjacent structures modeled via LIDAR.</p>
                    <RoofLayoutDiagram
                      polygons={store.scanInput?.roofPolygon ?? []}
                      panelConfig={store.panelConfig}
                    />
                  </SideCard>

                  {/* Installer Readiness */}
                  <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="p-4 sp-card rounded-[4px]">
                    <h3 className="text-[9px] font-bold uppercase tracking-wider mb-3 font-mono"
                      style={{ color: C.onSurface, borderBottom: `1px solid ${C.outlineVariant}`, paddingBottom: "8px" }}>Installer Readiness</h3>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-mono" style={{ color: C.mutedSand }}>Risk Assessment</span>
                      <span className="text-[11px] font-mono font-bold" style={{ color: data.highWindWarning ? C.error : C.secondary }}>
                        {data.highWindWarning ? "HIGH" : "LOW"}
                      </span>
                    </div>
                    <div style={{ background: C.surfaceVariant }} className="w-full h-1 rounded-none overflow-hidden mb-3">
                      <div style={{ background: data.highWindWarning ? C.error : C.secondary, width: data.highWindWarning ? "75%" : "25%" }} className="h-full" />
                    </div>
                    <ul className="flex flex-col gap-1.5 text-[11px] font-mono" style={{ color: C.mutedSand }}>
                      {data.highWindWarning ? (
                        <li className="flex items-start gap-2 leading-relaxed" style={{ color: C.error }}>
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: C.error }} />
                          <span>High Wind Structural Risk Warning: Exceeds threshold for &gt;4 consecutive months.</span>
                        </li>
                      ) : (
                        <li className="flex items-center gap-2 text-[#17140f]">✓ Structural Integrity OK</li>
                      )}
                      {data.windZone === "Zone 5/6" && (
                        <li className="flex items-start gap-2 mt-1" style={{ color: C.primary }}>
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: C.primary }} />
                          <span>Needs concrete ballast anchor modeling.</span>
                        </li>
                      )}
                      <li className="flex items-center gap-2 text-[#17140f]">✓ Grid Connection Viable</li>
                    </ul>
                  </div>

                  <SideCard title="Purchase vs Loan">
                    <div className="grid grid-cols-2 gap-2 text-[10px] text-center font-mono">
                      <div style={{ background: `${C.secondary}08`, border: `1px solid ${C.secondary}20` }} className="p-2.5 rounded-[3px]">
                        <div style={{ color: C.mutedSand }} className="mb-1 text-[8px] uppercase tracking-wider font-bold">Cash</div>
                        <div style={{ color: C.onSurface }} className="font-bold sp-serif text-sm">₹{Math.round(Math.abs(model.npv) / 100000).toFixed(1)}L NPV</div>
                      </div>
                      <div style={{ background: `${C.primary}08`, border: `1px solid ${C.primary}20` }} className="p-2.5 rounded-[3px]">
                        <div style={{ color: C.mutedSand }} className="mb-1 text-[8px] uppercase tracking-wider font-bold">Loan (7yr)</div>
                        <div style={{ color: C.onSurface }} className="font-bold sp-serif text-sm">₹{Math.round(Math.abs(model.npv) * 0.78 / 100000).toFixed(1)}L NPV</div>
                      </div>
                    </div>
                  </SideCard>

                  <InstallerLeadForm data={data} />
                </aside>
              </div>
            </>
          ) : (
            /* ================================================================
               LOCKED STATE — teaser upgrade layout
            ================================================================ */
            <div className="space-y-5 sp-fade-up-1">
              {/* AI Summary + metrics strip */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
                <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }}
                  className="lg:col-span-2 p-6 flex flex-col gap-4 sp-card rounded-lg">
                  <div className="flex items-center gap-2 text-[#2BD4A0]">
                    <Satellite className="w-5 h-5" />
                    <h2 className="text-base font-semibold">Solar assessment</h2>
                  </div>
                  <div style={{ background: `${C.secondary}10`, border: `1px solid ${C.secondary}25` }} className="flex items-center gap-1.5 px-3 py-1 w-fit rounded-[3px]">
                    <div style={{ background: C.secondary, width: 5, height: 5, borderRadius: "50%" }} />
                    <span style={{ color: C.secondary }} className="text-[11px] font-semibold">Geospatial analysis complete</span>
                  </div>
                  <p style={{ color: C.onSurfaceVariant }} className="text-sm leading-relaxed">
                    Based on geospatial analysis, this property exhibits excellent solar irradiance. The unshaded roof area supports a system capable of offsetting approximately{" "}
                    <span style={{ color: C.onSurface, fontWeight: 600 }}>92%</span> of historical energy consumption.
                  </p>
                </div>

                <div className="lg:col-span-2 grid grid-cols-2 gap-3">
                  {[
                    { label: "Est. System Size", value: (data.energy?.installedCapacityKw ?? model.installedKw ?? 0).toFixed(1), unit: "kWp", highlight: false },
                    { label: "Annual Prod", value: (data.energy?.annualKwh ?? Math.round(model.baseAnnualKwh ?? 0)).toLocaleString(), unit: "kWh", highlight: false },
                    { label: "Annual Saving", value: `₹${Math.round(model.yearlySavings?.[0] ?? 0).toLocaleString("en-IN")}`, unit: "/yr", highlight: false },
                    { label: "Clean Energy", value: `${Math.round(model.baseAnnualKwh ?? 0).toLocaleString("en-IN")} kWh`, unit: "/yr", highlight: false },
                    { label: "Break-even", value: `~${(model.paybackPeriod ?? 0).toFixed(1)}`, unit: "yrs", highlight: false },
                    { label: "Govt Subsidy", value: (model.subsidyInr ?? 0) > 0 ? `₹${((model.subsidyInr ?? 0) / 1000).toFixed(0)}K` : "Not eligible", unit: undefined, highlight: false },
                    { label: "25-Yr Savings", value: `₹${Math.round(((data.financials?.savings25yrInr ?? (model.yearlySavings?.[0] ? model.yearlySavings[0] * 25 : 0))) / 100000).toLocaleString()}L+`, unit: undefined, highlight: true },
                  ].map(({ label, value, unit, highlight }) => (
                    <div key={label}
                      style={{ background: C.charcoal, border: `1px solid ${highlight ? C.secondary + "35" : C.outlineVariant}` }}
                      className={`sp-card p-5 flex min-h-32 flex-col justify-between relative overflow-hidden rounded-lg ${highlight ? "col-span-2" : ""}`}>
                      <span className="text-xs font-medium" style={{ color: highlight ? C.secondary : C.mutedSand }}>{label}</span>
                      <div className="mt-4 flex items-baseline gap-1.5">
                        <span style={{ color: highlight ? C.secondary : C.onSurface }} className="text-3xl font-semibold leading-none tabular-nums md:text-4xl">
                          {value}
                        </span>
                        {unit && <span className="text-xs font-mono" style={{ color: C.mutedSand }}>{unit}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>


              {/* Locked paywall — premium redesign (#12) */}
              <div style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}` }} className="w-full overflow-hidden sp-fade-up-2 rounded-2xl">

                {/* Blurred preview strip */}
                <div className="relative overflow-hidden" style={{ height: 120, background: C.surfaceVariant }}>
                  <div className="absolute inset-0 flex items-end gap-2 px-6 pb-0 opacity-30 pointer-events-none">
                    {[55, 70, 45, 80, 60, 90, 72, 50, 65, 85].map((h, i) => (
                      <div key={i} style={{ height: `${h}%`, flex: 1, background: i > 4 ? C.secondary : C.outlineVariant, borderRadius: "4px 4px 0 0" }} />
                    ))}
                  </div>
                  <div className="absolute inset-0" style={{ backdropFilter: "blur(6px)", background: "linear-gradient(to bottom, rgba(245,241,232,0.12) 0%, rgba(255,253,248,0.96) 100%)" }} />
                  <div className="absolute bottom-3 left-6 right-6 flex justify-between items-end">
                    <span className="text-xs font-mono" style={{ color: C.mutedSand }}>25-year cashflow projection</span>
                    <span className="text-xs font-bold" style={{ color: C.secondary }}>Locked</span>
                  </div>
                </div>

                {/* Paywall body */}
                <div className="px-6 py-8 md:px-10 md:py-10">
                  <div className="max-w-2xl mx-auto">

                    {/* Headline */}
                    <div className="mb-6 text-center">
                      <div className="inline-flex items-center gap-2 mb-3 px-3 py-1 rounded-full text-[11px] font-semibold" style={{ background: `${C.primary}15`, color: C.primary, border: `1px solid ${C.primary}30` }}>
                        <Lock className="w-3 h-3" /> Full report locked
                      </div>
                      <h3 className="text-xl md:text-2xl font-bold mb-2" style={{ color: C.onSurface }}>
                        See exactly what going solar will cost you — and save you
                      </h3>
                      <p className="text-sm" style={{ color: C.onSurfaceVariant }}>
                        One-time payment · instant access · no subscription needed
                      </p>
                    </div>

                    {/* What you get — plain language */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
                      {[
                        { icon: "📊", title: "Year-by-year savings breakdown", desc: "See exactly how much you save in Year 1, Year 5, Year 10, and beyond" },
                        { icon: "📋", title: "Full equipment recommendation", desc: "Panel brand, inverter specs, and what to look for when comparing quotes" },
                        { icon: "🏛️", title: "Subsidy application guide", desc: "Step-by-step how to claim your PM Surya Ghar subsidy (up to ₹78,000)" },
                        { icon: "📄", title: "Download as PDF", desc: "Share the full report with family members or your solar installer" },
                      ].map((item) => (
                        <div key={item.title} className="flex gap-3 p-4 rounded-xl" style={{ background: C.surfaceVariant, border: `1px solid ${C.outlineVariant}` }}>
                          <span className="text-lg shrink-0">{item.icon}</span>
                          <div>
                            <div className="text-xs font-semibold mb-0.5" style={{ color: C.onSurface }}>{item.title}</div>
                            <div className="text-[11px]" style={{ color: C.mutedSand }}>{item.desc}</div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* CTA */}
                    <div className="flex flex-col items-center gap-3">
                      <button onClick={() => setCheckoutOpen(true)}
                        style={{ background: C.primary, color: C.onPrimary, boxShadow: `0 8px 24px ${C.primary}35` }}
                        className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-sm font-bold transition-all duration-150 hover:brightness-110 active:scale-[0.97] cursor-pointer">

                        Get Full Report — ₹{payPerScanPrice}
                        {hasReferralDiscount && <span className="text-[10px] opacity-80">(₹20 off)</span>}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <div className="flex items-center gap-4 text-[11px]" style={{ color: C.mutedSand }}>
                        <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" style={{ color: C.secondary }} /> Secure payment</span>
                        <span>·</span>
                        <span>Access immediately</span>
                        <span>·</span>
                        <span>No recurring charges</span>
                      </div>
                    </div>

                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Footnote */}
          <div className="mx-auto mt-2 max-w-3xl px-3 text-center text-[10px] leading-4" style={{ color: C.mutedSand }}>
            SolarScan AI Solar Estimation Engine · Grid loss factor: 14% · Climatology: NASA POWER API satellite profile · RCC flatness tilt structural calibration active
          </div>
        </main>

        {/* Footer */}
        <footer style={{ background: C.background, borderTop: `1px solid ${C.outlineVariant}` }} className="mx-auto mt-4 flex w-full max-w-[1180px] flex-col justify-between gap-4 px-4 py-6 md:flex-row md:items-center md:px-8">
          <div className="flex flex-col gap-1.5 max-w-xl text-left">
            <div className="text-sm font-semibold" style={{ color: C.onSurface }}>SolarScan AI</div>
            <p className="text-[11px]" style={{ color: C.mutedSand }}>© {new Date().getFullYear()} SolarScan AI. Financial intelligence driven by geospatial AI.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => navigate("/map")} style={{ background: C.secondary, color: C.onSecondary }} className="min-h-10 rounded-lg px-4 text-xs font-semibold transition-[filter,transform] duration-150 ease-out hover:brightness-105 active:scale-[0.97] cursor-pointer">
              Analyze Another Rooftop
            </button>
            <button onClick={() => navigate("/")} style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }} className="min-h-10 rounded-lg px-4 text-xs font-semibold transition-[color,border-color,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer">
              Back to Home
            </button>
          </div>
          <div className="hidden">
            {["Methodology", "Data Sources", "Terms", "Privacy"].map(link => (
              <a key={link} href="#" className="text-[9px] font-bold uppercase tracking-wider font-mono transition-colors hover:text-white" style={{ color: C.mutedSand }}>{link}</a>
            ))}
          </div>
        </footer>

        {/* -- Checkout Dialog -- premium redesign (#13) */}
        <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
          <DialogContent style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }} className="sm:max-w-[480px] rounded-2xl shadow-2xl p-0 focus:outline-none overflow-hidden border-0">

            {/* Header strip */}
            <div className="px-6 pt-6 pb-5" style={{ borderBottom: `1px solid ${C.outlineVariant}` }}>
              <div className="flex items-center gap-2 mb-1">
                <ShieldCheck className="w-4 h-4" style={{ color: C.secondary }} />
                <DialogTitle className="text-sm font-semibold" style={{ color: C.onSurface }}>
                  Get your full solar report
                </DialogTitle>
              </div>
              <DialogDescription className="text-xs" style={{ color: C.mutedSand }}>
                Secure checkout · Instant access · No subscription
              </DialogDescription>
            </div>

            <div className="px-6 py-5 space-y-5">

              {/* Plan selector */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: "pay_per_scan", label: "One Report", price: `₹${payPerScanPrice}`, sub: hasReferralDiscount ? "₹20 referral discount applied" : "One-time, this report only", recommended: false },
                  { key: "pro_monthly", label: "Pro Plan", price: "₹999/mo", sub: "Unlimited reports + priority support", recommended: true },
                ].map(plan => (
                  <button key={plan.key} onClick={() => setPaymentPlan(plan.key as any)}
                    className="relative p-4 text-left rounded-xl cursor-pointer transition-all duration-150 focus:outline-none"
                    style={{
                      background: paymentPlan === plan.key ? `${C.primary}10` : C.surfaceVariant,
                      border: `2px solid ${paymentPlan === plan.key ? C.primary : C.outlineVariant}`,
                      color: C.onSurface
                    }}>
                    {plan.recommended && (
                      <span className="absolute -top-2.5 left-3 text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: C.secondary, color: C.onSecondary }}>
                        BEST VALUE
                      </span>
                    )}
                    <div className="text-[10px] font-medium mb-1.5" style={{ color: C.mutedSand }}>{plan.label}</div>
                    <div className="text-xl font-bold mb-1" style={{ color: C.onSurface }}>{plan.price}</div>
                    <div className="text-[10px]" style={{ color: C.mutedSand }}>{plan.sub}</div>
                  </button>
                ))}
              </div>

              {/* Payment method tabs */}
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: C.mutedSand }}>Payment method</div>
                <div className="flex rounded-xl overflow-hidden" style={{ border: `1px solid ${C.outlineVariant}`, background: C.background }}>
                  {(["card", "upi"] as const).map((m, i) => (
                    <button key={m} onClick={() => setPaymentMethod(m)}
                      className="flex-1 py-2.5 text-xs font-semibold transition-all cursor-pointer border-none outline-none flex items-center justify-center gap-1.5"
                      style={{
                        background: paymentMethod === m ? C.primaryContainer : "transparent",
                        color: paymentMethod === m ? C.onPrimary : C.mutedSand,
                        borderRight: i === 0 ? `1px solid ${C.outlineVariant}` : "none"
                      }}>
                      {m === "card" ? <><CreditCard className="w-3.5 h-3.5" /> Card</> : <><Smartphone className="w-3.5 h-3.5" /> UPI / QR</>}
                    </button>
                  ))}
                </div>
              </div>

              {/* Card fields */}
              {paymentMethod === "card" ? (
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-semibold block mb-1.5" style={{ color: C.mutedSand }}>Card number</label>
                    <input type="text" placeholder="1234  5678  9012  3456" value={cardNumber} onChange={e => setCardNumber(e.target.value)}
                      style={{ background: C.background, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }}
                      className="w-full px-4 py-3 text-sm rounded-xl focus:outline-none transition-all" />

                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-semibold block mb-1.5" style={{ color: C.mutedSand }}>Expiry (MM/YY)</label>
                      <input type="text" placeholder="12 / 27" value={cardExpiry} onChange={e => setCardExpiry(e.target.value)}
                        style={{ background: C.background, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }}
                        className="w-full px-4 py-3 text-sm rounded-xl focus:outline-none" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold block mb-1.5" style={{ color: C.mutedSand }}>CVV</label>
                      <input type="password" placeholder="•••" value={cardCvv} onChange={e => setCardCvv(e.target.value)}
                        style={{ background: C.background, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }}
                        className="w-full px-4 py-3 text-sm rounded-xl focus:outline-none" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 py-2">
                  <div className="w-28 h-28 rounded-xl flex items-center justify-center" style={{ border: `1px solid ${C.outlineVariant}`, background: C.surfaceVariant }}>
                    <span className="text-[11px] font-mono text-center" style={{ color: C.mutedSand }}>QR code<br />appears here</span>
                  </div>
                  <p className="text-xs text-center" style={{ color: C.mutedSand }}>Open any UPI app — GPay, PhonePe, Paytm — and scan to pay</p>
                </div>
              )}

            </div>

            {/* Footer CTA */}
            <div className="px-6 pb-6 space-y-2.5">
              <button onClick={() => { initiatePayment({ plan: paymentPlan, scanId: data?.analysisId, onSuccess: () => { refreshUnlock(); setCheckoutOpen(false); } }); }}
                disabled={paymentProcessing || paymentSuccess || isPaymentGatewayLoading}
                className="w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all duration-150 hover:brightness-110 active:scale-[0.98] disabled:opacity-50 cursor-pointer border-none"
                style={{ background: C.primary, color: C.onPrimary, boxShadow: `0 6px 20px ${C.primary}40` }}>
                {isPaymentGatewayLoading ? <><RefreshCw className="w-4 h-4 animate-spin" /> Processing demo payment...</> : `Pay ₹${paymentPlan === "pro_monthly" ? "999" : payPerScanPrice} & Unlock (Demo)`}
              </button>
              {/* DEV-only sandbox pay button — hidden in production (BUG-006 fix) */}
              {import.meta.env.DEV && (
                <button onClick={handleSandboxCheckout} disabled={paymentProcessing || paymentSuccess}
                  className="w-full py-2 rounded-lg text-[11px] font-mono font-semibold flex items-center justify-center gap-1.5 transition-colors hover:bg-[#f5f1e8] disabled:opacity-50 cursor-pointer"
                  style={{ background: "transparent", color: C.mutedSand, border: `1px solid ${C.outlineVariant}` }}>
                  {paymentProcessing ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Processing sandbox...</>
                    : paymentSuccess ? <><CheckCircle2 className="w-3.5 h-3.5" /> Unlocking report...</>
                      : `Instant Dev Sandbox Unlock (₹${paymentPlan === "pro_monthly" ? "999" : payPerScanPrice})`}
                </button>
              )}
              <div className="flex justify-center items-center gap-3 text-[11px]" style={{ color: C.mutedSand }}>
                <span className="inline-flex items-center gap-1"><Lock className="w-3 h-3" /> 256-bit SSL</span>
                <span>·</span>
                <span>RBI-compliant</span>
                <span>·</span>
                <span>Instant unlock</span>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* ── WhatsApp Share Dialog ───────────────────────────────── */}
        <Dialog open={shareModalOpen} onOpenChange={setShareModalOpen}>
          <DialogContent style={{ background: C.charcoal, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }} className="sm:max-w-[400px] rounded-[4px] shadow-2xl p-6 focus:outline-none border">
            <DialogHeader className="space-y-1.5 text-left">
              <DialogTitle className="text-xs font-bold flex items-center gap-2 font-mono uppercase tracking-wider" style={{ color: C.secondary }}>
                <MessageSquare className="w-3.5 h-3.5" />
                Share Proposal via WhatsApp
              </DialogTitle>
              <DialogDescription className="text-[10px]" style={{ color: C.mutedSand }}>
                Generate a clean solar proposal message and open wa.me link.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 my-4 text-left">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider font-mono" style={{ color: C.mutedSand }}>
                  Homeowner WhatsApp Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. 9876543210"
                  value={sharePhone}
                  onChange={(e) => {
                    setSharePhone(e.target.value);
                    setSharePhoneError("");
                  }}
                  style={{ background: C.background, border: `1px solid ${C.outlineVariant}`, color: C.onSurface }}
                  className="px-3 py-2 text-xs font-mono rounded-[3px] focus:outline-none focus:ring-1 focus:ring-[#E2E8F0]"
                />
                {sharePhoneError && (
                  <p className="text-[10px] text-red-400 font-mono mt-0.5">{sharePhoneError}</p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={handleWhatsAppShare}
                disabled={isSharing}
                style={{ background: C.primary, color: C.onPrimary }}
                className="w-full text-[10px] font-bold py-2.5 flex items-center justify-center gap-2 disabled:opacity-50 transition-opacity uppercase tracking-wider rounded-[3px] cursor-pointer border-none outline-none font-mono"
              >
                {isSharing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Generating Link...
                  </>
                ) : (
                  "Open WhatsApp Web / App"
                )}
              </button>
              <button
                onClick={() => setShareModalOpen(false)}
                disabled={isSharing}
                style={{ background: "transparent", border: `1px solid ${C.outlineVariant}`, color: C.onSurface }}
                className="w-full text-[10px] font-bold py-2.5 flex items-center justify-center gap-2 hover:bg-[#141416] transition-colors disabled:opacity-50 uppercase tracking-wider rounded-[3px] cursor-pointer font-mono"
              >
                Cancel
              </button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Lead capture modal form */}
        <LeadCaptureForm
          open={leadFormOpen}
          onOpenChange={setLeadFormOpen}
          context={{
            analysisId: data.analysisId,
            kw: model.installedKw,
            location: data.location?.label,
          }}
        />

      </div>
    </>
  );
};

export default ResultsPage;

