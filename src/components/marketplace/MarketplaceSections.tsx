import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  CloudLightning,
  IndianRupee,
  Layers,
  ShieldCheck,
  Sun,
  Wrench,
  Zap,
} from "lucide-react";

type OffsetKey = "80" | "100" | "120";

const OFFSET_PRESETS: Record<
  OffsetKey,
  {
    label: string;
    panels: number;
    kwp: number;
    grossInr: number;
    subsidyInr: number;
    netInr: number;
    monthlySavingsInr: number;
    paybackYrs: number;
  }
> = {
  "80": {
    label: "80% Offset",
    panels: 6,
    kwp: 3.3,
    grossInr: 198000,
    subsidyInr: 78000,
    netInr: 120000,
    monthlySavingsInr: 3450,
    paybackYrs: 2.9,
  },
  "100": {
    label: "100% Offset",
    panels: 9,
    kwp: 4.95,
    grossInr: 282000,
    subsidyInr: 78000,
    netInr: 204000,
    monthlySavingsInr: 5180,
    paybackYrs: 3.3,
  },
  "120": {
    label: "120% + EV Ready",
    panels: 12,
    kwp: 6.6,
    grossInr: 363000,
    subsidyInr: 78000,
    netInr: 285000,
    monthlySavingsInr: 6890,
    paybackYrs: 3.4,
  },
};

const PANEL_TABS = [
  {
    id: "low-profile",
    label: "Low-Profile ALMM Tier-1",
    headline: "550Wp TOPCon Bifacial Modules",
    detail:
      "22.4% cell efficiency with sleek anodized black frames and dual-glass durability. Approved under MNRE ALMM for full PM Surya Ghar subsidy eligibility.",
    metrics: [
      { k: "Efficiency", v: "22.4% TOPCon" },
      { k: "Performance Warranty", v: "30 Years (87.4%)" },
      { k: "Temp Coefficient", v: "-0.29%/°C (Heat-tuned)" },
    ],
  },
  {
    id: "weather",
    label: "Monsoon & Cyclone Rated",
    headline: "Engineered for Indian Roofs & Heat",
    detail:
      "Hot-dip galvanized elevated RCC structures rated up to 180 km/h coastal wind zones (IS 875 Part 3), IP68 junction boxes, and zero-leak chemical anchoring.",
    metrics: [
      { k: "Wind Load Rating", v: "2,400 Pa / 180 km/h" },
      { k: "Ingress Protection", v: "IP68 Monsoon Sealed" },
      { k: "Roof Waterproofing", v: "Non-invasive Anchors" },
    ],
  },
  {
    id: "install",
    label: "1-Day Expert Install",
    headline: "MNRE-Empanelled Local EPCs Only",
    detail:
      "Every installation is executed by a vetted local partner with verified GSTIN, DISCOM net-metering clearance, and full PM Surya Ghar portal subsidy filing.",
    metrics: [
      { k: "On-Site Install", v: "1–2 Days" },
      { k: "DISCOM Net-Meter", v: "End-to-End Handled" },
      { k: "Workmanship Cover", v: "5-Year Warranty" },
    ],
  },
] as const;

const BATTERY_TABS = [
  {
    id: "backup",
    label: "Seamless Outage Backup",
    headline: "Zero-Flicker LFP Home Storage",
    detail:
      "Switchover in under 10 milliseconds keeps Wi-Fi, ACs, refrigerators, and work-from-home setups running silently through summer power cuts.",
    metrics: [
      { k: "Chemistry", v: "LiFePO4 (6,000+ Cycles)" },
      { k: "Switchover", v: "< 10 ms UPS-Grade" },
      { k: "Capacity Tiers", v: "5 / 10 / 15 kWh" },
    ],
  },
  {
    id: "tod",
    label: "Skip Peak Tariff Hours",
    headline: "Store Noon Solar, Use at Night",
    detail:
      "Charge from free daytime sunshine and discharge during expensive evening Time-of-Day utility slabs to push grid imports close to zero.",
    metrics: [
      { k: "Self-Consumption", v: "Up to 88%" },
      { k: "Round-Trip Eff.", v: "95.2%" },
      { k: "App Control", v: "Live kWh Telemetry" },
    ],
  },
  {
    id: "retrofit",
    label: "Retrofit Existing Solar",
    headline: "Already Have Panels? Add Storage",
    detail:
      "AC-coupled hybrid inverter options plug into existing rooftop arrays without tearing down your panels or losing net-metering approvals.",
    metrics: [
      { k: "Compatibility", v: "Any On-Grid Array" },
      { k: "Battery Warranty", v: "10-Year Replacement" },
      { k: "Expandable", v: "Stackable Modules" },
    ],
  },
] as const;

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function MarketplaceSections() {
  const navigate = useNavigate();
  const [offset, setOffset] = useState<OffsetKey>("100");
  const [panelTab, setPanelTab] = useState<(typeof PANEL_TABS)[number]["id"]>("low-profile");
  const [batteryTab, setBatteryTab] = useState<(typeof BATTERY_TABS)[number]["id"]>("backup");

  const activePreset = OFFSET_PRESETS[offset];
  const activePanel = PANEL_TABS.find((t) => t.id === panelTab) || PANEL_TABS[0];
  const activeBattery = BATTERY_TABS.find((t) => t.id === batteryTab) || BATTERY_TABS[0];

  return (
    <div className="bg-[#050505] text-white">
      {/* 1. Overlapping Trust Marquee Strip */}
      <section
        aria-label="Marketplace trust highlights"
        className="relative z-20 -mt-6 border-y border-white/10 bg-[#0A0A0D]/95 backdrop-blur-xl py-4"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-2 px-6 text-xs font-mono uppercase tracking-[0.14em] text-white/75">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-[#FF6600]" />
            MNRE ALMM Approved Hardware
          </span>
          <span className="hidden sm:inline text-white/25">·</span>
          <span className="inline-flex items-center gap-2">
            <IndianRupee className="h-3.5 w-3.5 text-emerald-400" />
            PM Surya Ghar Up to ₹78,000 DBT
          </span>
          <span className="hidden sm:inline text-white/25">·</span>
          <span className="inline-flex items-center gap-2">
            <Sun className="h-3.5 w-3.5 text-amber-400" />
            NASA POWER Satellite Irradiance
          </span>
          <span className="hidden sm:inline text-white/25">·</span>
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Zero Door-to-Door Markups
          </span>
        </div>
      </section>

      {/* 2. Interactive 3-Step Mini-Configurator */}
      <section
        id="marketplace-steps"
        className="mx-auto max-w-6xl px-6 py-20 md:py-28 border-b border-white/[0.07]"
      >
        <div className="max-w-2xl mb-12">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FF8B3D] mb-3">
            Direct-to-Installer Marketplace
          </p>
          <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight text-white leading-[1.1] text-balance">
            From address to install in 3 easy steps.
          </h2>
          <p className="mt-4 text-sm md:text-base text-white/65">
            Try toggling your solar offset below — see how your system size, PM Surya Ghar subsidy, and monthly savings update live before you even map your roof.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Step 1: Interactive Offset Card */}
          <div className="rounded-2xl border border-[#FF6600]/40 bg-[#0B0B0F] p-6 flex flex-col justify-between shadow-[0_20px_60px_rgba(255,102,0,0.08)]">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#FF8B3D]">
                  Step 01
                </span>
                <Layers className="h-4 w-4 text-[#FF8B3D]" />
              </div>
              <h3 className="text-xl font-bold text-white">Design your system</h3>
              <p className="mt-2 text-xs text-white/65 leading-relaxed">
                Choose your electricity bill offset. Our GIS engine places panels on your actual roof geometry.
              </p>

              {/* Clickable 80% / 100% / 120% offset pills */}
              <div
                className="mt-5 grid grid-cols-3 gap-2"
                role="group"
                aria-label="Solar offset preview selector"
              >
                {(["80", "100", "120"] as OffsetKey[]).map((key) => {
                  const p = OFFSET_PRESETS[key];
                  const active = offset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setOffset(key)}
                      aria-pressed={active}
                      className={`rounded-xl border px-2.5 py-2.5 text-center transition-all cursor-pointer ${
                        active
                          ? "border-[#FF6600] bg-[#FF6600]/15 text-white"
                          : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white"
                      }`}
                    >
                      <div className="font-mono text-sm font-bold">{key}%</div>
                      <div className="text-[10px] text-white/65 mt-0.5">{p.panels} panels</div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 rounded-xl border border-white/10 bg-black/50 p-3.5 space-y-2 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-white/60">System Capacity</span>
                  <span className="font-bold text-white">{activePreset.kwp} kWp ({activePreset.panels} × 550Wp)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/60">PM Surya Ghar DBT</span>
                  <span className="font-bold text-emerald-400">−{inr(activePreset.subsidyInr)}</span>
                </div>
                <div className="flex justify-between border-t border-white/10 pt-2">
                  <span className="text-white/75">Est. Net Cost</span>
                  <span className="font-bold text-[#FF8B3D]">{inr(activePreset.netInr)}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#FF6600] text-xs font-bold text-black hover:bg-[#ff7a1a] active:scale-[0.98] transition-all cursor-pointer"
            >
              Design on My Roof <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Step 2: Live Pricing & Checkout */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0B0F] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-white/60">
                  Step 02
                </span>
                <IndianRupee className="h-4 w-4 text-emerald-400" />
              </div>
              <h3 className="text-xl font-bold text-white">Lock transparent pricing</h3>
              <p className="mt-2 text-xs text-white/65 leading-relaxed">
                Compare Pay-in-Full vs ₹0-Down 7% JanSamarth / SBI Surya Ghar EMI side-by-side with zero hidden dealer commissions.
              </p>

              <div className="mt-5 rounded-xl border border-white/10 bg-black/50 p-4 space-y-2.5 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-white/60">Est. Monthly Savings</span>
                  <span className="font-bold text-emerald-400">{inr(activePreset.monthlySavingsInr)}/mo</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/60">Simple Payback</span>
                  <span className="font-bold text-white">{activePreset.paybackYrs} Years</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/60">Gross System Price</span>
                  <span className="text-white/75 line-through">{inr(activePreset.grossInr)}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/map")}
              className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] text-xs font-semibold text-white hover:bg-white/10 active:scale-[0.98] transition-all cursor-pointer"
            >
              See My Exact Price <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Step 3: Get Matched with Vetted Local EPC */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0B0F] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-white/60">
                  Step 03
                </span>
                <Wrench className="h-4 w-4 text-amber-400" />
              </div>
              <h3 className="text-xl font-bold text-white">Get linked to a vetted EPC</h3>
              <p className="mt-2 text-xs text-white/65 leading-relaxed">
                We route your locked design to a verified, MNRE-empanelled local installer who handles site survey, DISCOM net-metering, and 1-day install.
              </p>

              <ul className="mt-5 space-y-2.5 text-xs text-white/75">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  Verified GSTIN & MNRE empanelment
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  100+ completed residential rooftops
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  25-yr panel + 5-yr workmanship warranty
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => navigate("/installer/signup")}
              className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] text-xs font-semibold text-white hover:bg-white/10 active:scale-[0.98] transition-all cursor-pointer"
            >
              Installer Partner Portal <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 3. Plan Selector Split (Solar + Storage vs Backup Only) */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FF8B3D] mb-2">
              Plans Built Around Your Roof
            </p>
            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white">
              Find your perfect plan.
            </h2>
          </div>
          <p className="text-sm text-white/65 max-w-md">
            Whether you want maximum monthly bill savings or uninterrupted backup during power cuts, every system is priced upfront.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-white/12 bg-gradient-to-br from-[#FF6600]/10 via-[#0B0B0F] to-[#08080B] p-7 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF6600]/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF8B3D]">
                <Zap className="h-3 w-3" /> Most Popular
              </span>
              <h3 className="mt-4 text-2xl font-bold text-white">Solar + Storage Plans</h3>
              <p className="mt-2 text-sm text-white/65 leading-relaxed">
                Generate your own clean electricity, claim up to ₹78,000 PM Surya Ghar subsidy, and optionally pair with LFP backup storage.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="mt-6 inline-flex w-fit items-center gap-2 rounded-xl bg-[#FF6600] px-5 py-2.5 text-xs font-bold text-black hover:bg-[#ff7a1a] transition-colors cursor-pointer"
            >
              Configure Solar System <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="rounded-2xl border border-white/12 bg-gradient-to-br from-emerald-500/10 via-[#0B0B0F] to-[#08080B] p-7 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                <BatteryCharging className="h-3 w-3" /> Outage Protection
              </span>
              <h3 className="mt-4 text-2xl font-bold text-white">Backup Only & Retrofit Plans</h3>
              <p className="mt-2 text-sm text-white/65 leading-relaxed">
                Already have rooftop solar or face frequent grid outages? Add silent, zero-maintenance LFP lithium storage with 10ms switchover.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/map?focus=battery")}
              className="mt-6 inline-flex w-fit items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-5 py-2.5 text-xs font-bold text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              Size Home Backup <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. Interactive 3-Tab Hardware Showcase (Panels + Battery) */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Solar Panels Tabbed Card */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0B0F] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FF8B3D] mb-2">
                <Sun className="h-3.5 w-3.5" /> Hardware Deep-Dive
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Solar panels.</h2>

              <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Solar panel features">
                {PANEL_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={panelTab === tab.id}
                    onClick={() => setPanelTab(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      panelTab === tab.id
                        ? "bg-[#FF6600] text-black"
                        : "bg-white/[0.05] text-white/70 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="mt-6 rounded-xl border border-white/10 bg-black/50 p-5">
                <h3 className="text-lg font-bold text-white">{activePanel.headline}</h3>
                <p className="mt-2 text-xs sm:text-sm text-white/65 leading-relaxed">
                  {activePanel.detail}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
                  {activePanel.metrics.map((m) => (
                    <div key={m.k}>
                      <div className="text-[10px] font-mono uppercase text-white/55">{m.k}</div>
                      <div className="mt-0.5 text-xs font-bold font-mono text-white">{m.v}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Battery Storage Tabbed Card */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0B0F] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-400 mb-2">
                <CloudLightning className="h-3.5 w-3.5" /> 24×7 Energy Independence
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Battery storage.</h2>

              <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Battery storage features">
                {BATTERY_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={batteryTab === tab.id}
                    onClick={() => setBatteryTab(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      batteryTab === tab.id
                        ? "bg-emerald-400 text-black"
                        : "bg-white/[0.05] text-white/70 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="mt-6 rounded-xl border border-white/10 bg-black/50 p-5">
                <h3 className="text-lg font-bold text-white">{activeBattery.headline}</h3>
                <p className="mt-2 text-xs sm:text-sm text-white/65 leading-relaxed">
                  {activeBattery.detail}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
                  {activeBattery.metrics.map((m) => (
                    <div key={m.k}>
                      <div className="text-[10px] font-mono uppercase text-white/55">{m.k}</div>
                      <div className="mt-0.5 text-xs font-bold font-mono text-white">{m.v}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. High-Contrast Deep Navy Financing Break Band */}
      <section className="bg-[#0A1A3D] border-y border-white/10 py-20 px-6">
        <div className="mx-auto max-w-5xl flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-amber-300 mb-4">
              PM Surya Ghar + JanSamarth Portal
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
              ₹0 down solar loans at 7% p.a.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-white/75 leading-relaxed">
              Collateral-free residential solar loans up to ₹2 Lakh via SBI & nationalized banks. Your monthly electricity savings often exceed your EMI from Month 1.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/get-started")}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF6600] px-7 py-4 text-sm font-bold text-black hover:bg-[#ff7a1a] active:scale-[0.98] transition-all shadow-[0_12px_40px_rgba(255,102,0,0.35)] cursor-pointer shrink-0"
          >
            Design My System <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
