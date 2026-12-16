import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  ChevronDown,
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

const MARQUEE_ITEMS = [
  "MNRE ALMM Approved Hardware",
  "PM Surya Ghar Up to ₹78,000 DBT",
  "NASA POWER Satellite Irradiance",
  "Zero Door-to-Door Sales Markups",
  "₹0-Down 7% SBI Surya Ghar Loans",
  "Verified GSTIN Local EPC Partners",
];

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

const MARKETPLACE_FAQS = [
  {
    q: "How does the PM Surya Ghar ₹78,000 subsidy work?",
    a: "Residential grid-connected rooftop systems receive ₹30,000 for 1 kWp, ₹60,000 for 2 kWp, and a maximum ₹78,000 for 3 kWp and above — credited directly to your bank account (DBT) within 30 days of commissioning.",
  },
  {
    q: "How accurate is a 60-second satellite quote?",
    a: "We combine your traced rooftop polygon with NASA POWER multi-year irradiance, local temperature derating, horizon shading, and state DISCOM slab tariffs to model yield within ±6–8% of on-site PVsyst simulations.",
  },
  {
    q: "Who actually installs the solar system on my roof?",
    a: "Your locked design is routed to an MNRE-empanelled, GSTIN-verified local EPC installer in your city who handles the on-site survey, DISCOM net-metering approval, and 1–2 day installation.",
  },
  {
    q: "Can I finance my rooftop system with ₹0 down?",
    a: "Yes. Under the JanSamarth / SBI Surya Ghar residential solar loan program, eligible homeowners can access collateral-free loans up to ₹2 Lakh at ~7% p.a. where monthly savings often exceed EMI.",
  },
  {
    q: "Do I still get a monthly electricity bill after solar?",
    a: "You only pay your DISCOM's nominal fixed meter charge plus any net units imported above your solar export. Most 100%-offset homes cut monthly bills by 80–95%.",
  },
  {
    q: "Can I add a backup battery later if I start with solar-only?",
    a: "Yes. Choose a hybrid-ready inverter during design or retrofit an AC-coupled LiFePO4 battery pack later without modifying your rooftop panel array.",
  },
  {
    q: "What warranties come with the equipment and installation?",
    a: "All ALMM Tier-1 panels carry a 12-year product warranty and 25–30 year linear performance warranty, backed by 5–10 year inverter coverage and a 5-year workmanship warranty.",
  },
  {
    q: "Why use this marketplace instead of a traditional solar dealer?",
    a: "Traditional door-to-door quotes bundle 20–30% sales commissions and take weeks. Here you design your own roof, verify transparent ₹/W pricing, and connect directly with vetted installers.",
  },
];

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function MarketplaceSections() {
  const navigate = useNavigate();
  const [offset, setOffset] = useState<OffsetKey>("100");
  const [panelTab, setPanelTab] = useState<(typeof PANEL_TABS)[number]["id"]>("low-profile");
  const [batteryTab, setBatteryTab] = useState<(typeof BATTERY_TABS)[number]["id"]>("backup");
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const activePreset = OFFSET_PRESETS[offset];
  const activePanel = PANEL_TABS.find((t) => t.id === panelTab) || PANEL_TABS[0];
  const activeBattery = BATTERY_TABS.find((t) => t.id === batteryTab) || BATTERY_TABS[0];

  return (
    <div className="bg-[#FAF9F6] text-slate-900">
      {/* 1. Seamless Infinite Overlapping Trust Marquee Strip */}
      <section
        aria-label="Marketplace trust highlights"
        className="relative z-20 -mt-6 overflow-hidden border-y border-slate-200 bg-white/95 backdrop-blur-xl py-3.5"
      >
        <div className="sp-animate-marquee flex w-max items-center">
          {[0, 1, 2].map((dup) => (
            <div key={dup} className="flex items-center gap-8 pr-8" aria-hidden={dup > 0}>
              {MARQUEE_ITEMS.map((item) => (
                <span
                  key={`${dup}-${item}`}
                  className="inline-flex items-center gap-3 whitespace-nowrap font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-800"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600]" />
                  {item}
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* 2. Interactive 3-Step Mini-Configurator + Numbered Progress Rail */}
      <section
        id="marketplace-steps"
        className="mx-auto max-w-6xl px-6 py-20 md:py-28 border-b border-white/[0.07]"
      >
        <div className="max-w-2xl mb-10">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#EA580C] mb-3">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            </span>
            Direct-to-Installer Marketplace
          </div>
          <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.1] text-balance">
            From address to install in 3 easy steps.
          </h2>
          <p className="mt-4 text-sm md:text-base text-slate-600">
            Try toggling your solar offset below — see how your system size, PM Surya Ghar subsidy, and monthly savings update live before you even map your roof.
          </p>
        </div>

        {/* 1 ────── 2 ────── 3 Numbered Progress Rail */}
        <div className="hidden lg:grid grid-cols-3 items-center mb-6 px-6" aria-hidden="true">
          {[1, 2, 3].map((num, idx) => (
            <div key={num} className="flex items-center">
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border font-mono text-xs font-bold ${
                  idx === 0
                    ? "border-[#FF6600] bg-[#FF6600]/15 text-[#EA580C]"
                    : "border-slate-300 bg-slate-50 text-slate-700"
                }`}
              >
                {num}
              </span>
              {idx < 2 && (
                <div className="ml-3 h-px flex-1 bg-gradient-to-r from-[#FF6600]/50 via-white/15 to-white/10" />
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Step 1: Interactive Offset Card + Live AI Roof Laser Scanner */}
          <div className="rounded-2xl border border-[#FF6600]/45 bg-white shadow-sm p-6 flex flex-col justify-between shadow-[0_20px_60px_rgba(255,102,0,0.08)]">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
                  Step 01
                </span>
                <Layers className="h-4 w-4 text-[#EA580C]" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Design your system</h3>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Choose your electricity bill offset. Our GIS engine places panels on your actual roof geometry.
              </p>

              {/* AI Roof Laser Scan Preview */}
              <div className="relative mt-4 h-[112px] overflow-hidden rounded-xl border border-white/12 bg-[#070A10]">
                <div
                  className="absolute inset-0 opacity-35"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)",
                    backgroundSize: "18px 18px",
                  }}
                />
                {/* Simulated solar panel array matching active preset */}
                <div className="relative z-10 flex h-full items-center justify-center p-3">
                  <div
                    className="grid gap-1 rounded-lg border border-[#FF6600]/50 bg-[#0D1628]/90 p-2 shadow-inner"
                    style={{
                      gridTemplateColumns: `repeat(${activePreset.panels === 6 ? 3 : activePreset.panels === 9 ? 3 : 4}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: activePreset.panels }).map((_, i) => (
                      <span
                        key={i}
                        className="h-4 w-7 rounded-[2px] border border-sky-400/40 bg-sky-950/90"
                      />
                    ))}
                  </div>
                </div>
                {/* Sweeping orange laser scanline */}
                <div
                  className="sp-animate-scanline pointer-events-none absolute left-0 right-0 top-0 z-20 h-1 bg-gradient-to-r from-transparent via-[#FF6600] to-transparent shadow-[0_0_16px_rgba(255,102,0,0.9)]"
                  aria-hidden="true"
                />
                <span className="absolute bottom-2 left-2 z-20 inline-flex items-center gap-1.5 rounded-md bg-black/75 px-2 py-0.5 font-mono text-[10px] text-[#FF9A55] border border-slate-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600] animate-pulse" />
                  Scanning roof…
                </span>
                <span className="absolute top-2 right-2 z-20 rounded-md bg-black/75 px-2 py-0.5 font-mono text-[10px] text-emerald-300 border border-emerald-400/25">
                  {activePreset.kwp} kWp
                </span>
              </div>

              {/* Clickable 80% / 100% / 120% offset pills */}
              <div
                className="mt-4 grid grid-cols-3 gap-2"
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
                      className={`rounded-xl border px-2.5 py-2 text-center transition-all cursor-pointer ${
                        active
                          ? "border-[#FF6600] bg-[#FF6600]/15 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900"
                      }`}
                    >
                      <div className="font-mono text-sm font-bold">{key}%</div>
                      <div className="text-[10px] text-slate-600 mt-0.5">{p.panels} panels</div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-100 p-3.5 space-y-2 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-600">System Capacity</span>
                  <span className="font-bold text-slate-900">{activePreset.kwp} kWp ({activePreset.panels} × 550Wp)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">PM Surya Ghar DBT</span>
                  <span className="font-bold text-emerald-600">−{inr(activePreset.subsidyInr)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2">
                  <span className="text-slate-700">Est. Net Cost</span>
                  <span className="font-bold text-[#EA580C]">{inr(activePreset.netInr)}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#FF6600] text-xs font-bold text-white hover:bg-[#ff7a1a] active:scale-[0.98] transition-all cursor-pointer"
            >
              Design on My Roof <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Step 2: Live Pricing & Floating Order Summary Card */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-slate-600">
                  Step 02
                </span>
                <IndianRupee className="h-4 w-4 text-emerald-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Lock transparent pricing</h3>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Compare Pay-in-Full vs ₹0-Down 7% JanSamarth / SBI Surya Ghar EMI side-by-side with zero hidden dealer commissions.
              </p>

              {/* Floating Order Summary Card */}
              <div className="sp-animate-float mt-6 rounded-xl border border-slate-200 bg-gradient-to-b from-[#131722] to-[#0B0D14] p-4 shadow-[0_18px_45px_rgba(0,0,0,0.45)] space-y-2.5 text-xs font-mono">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="text-[10px] uppercase tracking-wider text-[#EA580C]">Live Order Summary</span>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    ₹0 Down Eligible
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Est. Monthly Savings</span>
                  <span className="font-bold text-emerald-600">{inr(activePreset.monthlySavingsInr)}/mo</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Simple Payback</span>
                  <span className="font-bold text-slate-900">{activePreset.paybackYrs} Years</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Gross System Price</span>
                  <span className="text-slate-600 line-through">{inr(activePreset.grossInr)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2">
                  <span className="text-slate-800">After Subsidy Net</span>
                  <span className="font-bold text-slate-900">{inr(activePreset.netInr)}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/map")}
              className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 hover:bg-slate-100 active:scale-[0.98] transition-all cursor-pointer"
            >
              See My Exact Price <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Step 3: Get Matched with Vetted Local EPC */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-slate-600">
                  Step 03
                </span>
                <Wrench className="h-4 w-4 text-amber-400" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Get linked to a vetted EPC</h3>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                We route your locked design to a verified, MNRE-empanelled local installer who handles site survey, DISCOM net-metering, and 1-day install.
              </p>

              <div className="mt-6 rounded-xl border border-slate-200 bg-slate-100 p-4">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-600 mb-3">
                  <span>What happens next</span>
                  <span className="text-emerald-600 font-bold">Verified Match</span>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-800">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    Verified GSTIN & MNRE empanelment
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    DISCOM feasibility & net-meter filing
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    1–2 day install + PM Surya Ghar DBT
                  </li>
                </ul>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/installer/signup")}
              className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 hover:bg-slate-100 active:scale-[0.98] transition-all cursor-pointer"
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
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#EA580C] mb-2">
              Plans Built Around Your Roof
            </p>
            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">
              Find your perfect plan.
            </h2>
          </div>
          <p className="text-sm text-slate-600 max-w-md">
            Whether you want maximum monthly bill savings or uninterrupted backup during power cuts, every system is priced upfront.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-white/12 bg-gradient-to-br from-[#FF6600]/10 via-[#0B0B0F] to-[#08080B] p-7 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF6600]/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#EA580C]">
                <Zap className="h-3 w-3" /> Most Popular
              </span>
              <h3 className="mt-4 text-2xl font-bold text-slate-900">Solar + Storage Plans</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Generate your own clean electricity, claim up to ₹78,000 PM Surya Ghar subsidy, and optionally pair with LFP backup storage.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="mt-6 inline-flex w-fit items-center gap-2 rounded-xl bg-[#FF6600] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#ff7a1a] transition-colors cursor-pointer"
            >
              Configure Solar System <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="rounded-2xl border border-white/12 bg-gradient-to-br from-emerald-500/10 via-[#0B0B0F] to-[#08080B] p-7 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                <BatteryCharging className="h-3 w-3" /> Outage Protection
              </span>
              <h3 className="mt-4 text-2xl font-bold text-slate-900">Backup Only & Retrofit Plans</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Already have rooftop solar or face frequent grid outages? Add silent, zero-maintenance LFP lithium storage with 10ms switchover.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/map?focus=battery")}
              className="mt-6 inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-slate-100/80 px-5 py-2.5 text-xs font-bold text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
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
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#EA580C] mb-2">
                <Sun className="h-3.5 w-3.5" /> Hardware Deep-Dive
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Solar panels.</h2>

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
                        ? "bg-[#FF6600] text-white"
                        : "bg-slate-100/80 text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="mt-6 rounded-xl border border-slate-200 bg-slate-100 p-5">
                <h3 className="text-lg font-bold text-slate-900">{activePanel.headline}</h3>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {activePanel.detail}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-200 pt-4">
                  {activePanel.metrics.map((m) => (
                    <div key={m.k}>
                      <div className="text-[10px] font-mono uppercase text-slate-500">{m.k}</div>
                      <div className="mt-0.5 text-xs font-bold font-mono text-slate-900">{m.v}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Battery Storage Tabbed Card */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-600 mb-2">
                <CloudLightning className="h-3.5 w-3.5" /> 24×7 Energy Independence
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Battery storage.</h2>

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
                        : "bg-slate-100/80 text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="mt-6 rounded-xl border border-slate-200 bg-slate-100 p-5">
                <h3 className="text-lg font-bold text-slate-900">{activeBattery.headline}</h3>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {activeBattery.detail}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-200 pt-4">
                  {activeBattery.metrics.map((m) => (
                    <div key={m.k}>
                      <div className="text-[10px] font-mono uppercase text-slate-500">{m.k}</div>
                      <div className="mt-0.5 text-xs font-bold font-mono text-slate-900">{m.v}</div>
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

      {/* 6. Two-Column Homeowner FAQ Accordion */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <div className="mb-10">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#EA580C] mb-2">
            Straight Answers
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Marketplace FAQ
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-2">
          {MARKETPLACE_FAQS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={item.q} className="border-b border-slate-200 py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 hover:text-[#EA580C] transition-colors cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-600 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-[#FF6600]" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-3 text-xs sm:text-sm text-slate-700 leading-relaxed pr-6">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
