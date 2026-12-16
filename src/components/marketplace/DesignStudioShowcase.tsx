import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BatteryCharging,
  MapPin,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";

export type StudioTab = "layout" | "panels" | "battery" | "finance";

const STAGE_DURATION_MS = 3800;

const TABS: {
  id: StudioTab;
  step: string;
  label: string;
  badge: string;
  footerStatus: string;
}[] = [
  {
    id: "layout",
    step: "01",
    label: "Layout",
    badge: "AI Roof Scan · 48 m² Usable · 0% Shade",
    footerStatus: "Scanning rooftop geometry · 48 m² usable · no shade problems",
  },
  {
    id: "panels",
    step: "02",
    label: "Panels",
    badge: "12 × 550Wp TOPCon Array · 6.6 kWp Peak",
    footerStatus: "12 × 550Wp ALMM TOPCon panels placed · 6.6 kWp peak output",
  },
  {
    id: "battery",
    step: "03",
    label: "Battery",
    badge: "5 kWh LiFePO4 Backup · <10ms Switchover",
    footerStatus: "5 kWh LiFePO4 wall backup active · <10ms outage switchover",
  },
  {
    id: "finance",
    step: "04",
    label: "Finance",
    badge: "PM Surya Ghar −₹78,000 DBT Applied",
    footerStatus: "PM Surya Ghar −₹78,000 DBT applied · ₹0 down 7% SBI solar loan",
  },
];

// 2 rows × 6 panels laid neatly onto the isometric roof plane
const ROOF_PANELS = Array.from({ length: 12 }, (_, idx) => {
  const row = Math.floor(idx / 6);
  const col = idx % 6;
  return {
    id: idx,
    row,
    col,
    x: 198 + col * 37 - row * 9,
    y: 120 + row * 45 + col * 1.1,
    delayMs: idx * 65,
  };
});

export const DesignStudioShowcase: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<StudioTab>("panels");
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (!isPlaying) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const order: StudioTab[] = ["layout", "panels", "battery", "finance"];
    const timer = window.setInterval(() => {
      setActiveTab((prev) => {
        const nextIdx = (order.indexOf(prev) + 1) % order.length;
        return order[nextIdx];
      });
    }, STAGE_DURATION_MS);

    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const handleTabClick = (tab: StudioTab) => {
    setIsPlaying(false);
    setActiveTab(tab);
  };

  const showPanels = activeTab !== "layout";
  const showBattery = activeTab === "battery" || activeTab === "finance";
  const isFinance = activeTab === "finance";
  const isLayout = activeTab === "layout";

  const activeMeta = TABS.find((t) => t.id === activeTab) || TABS[1];
  const monthlyPrice = showBattery ? "₹3,490" : "₹2,890";
  const monthlySavings = showBattery
    ? "₹2,310/mo less than your current bill"
    : "₹2,910/mo less than your current bill";

  return (
    <section
      aria-label="Interactive Solar Design Studio Preview"
      className="relative w-full bg-[#efeae0]/65 text-[#17140f] py-20 md:py-24 overflow-x-clip border-y border-[#17140f]/15"
    >
      {/* Subtle Sunlit Architectural Blueprint Grid + Warm Solar/Emerald Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 25%, rgba(229,69,43,0.09), transparent 42%), radial-gradient(circle at 82% 70%, rgba(42,154,99,0.08), transparent 45%), linear-gradient(to right, rgba(23,20,15,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(23,20,15,0.04) 1px, transparent 1px)",
          backgroundSize: "100% 100%, 100% 100%, 48px 48px, 48px 48px",
        }}
      />

      {/* Crisp Studio Keyframes */}
      <style>{`
        @keyframes ds-laser-sweep {
          0%   { transform: translateX(-24px); opacity: 0; }
          12%  { opacity: 1; }
          88%  { opacity: 1; }
          100% { transform: translateX(260px); opacity: 0; }
        }
        @keyframes ds-panel-glint {
          0%   { transform: translateX(-110px) skewX(-22deg); opacity: 0; }
          30%  { opacity: 0.45; }
          65%  { opacity: 0.45; }
          100% { transform: translateX(350px) skewX(-22deg); opacity: 0; }
        }
        @keyframes ds-energy-dash {
          to { stroke-dashoffset: -32; }
        }
        @keyframes ds-sun-pulse {
          0%, 100% { opacity: 0.35; transform: scale(1); }
          50%      { opacity: 0.78; transform: scale(1.06); }
        }
        @keyframes ds-charge-fill {
          0%   { transform: scaleY(0.25); }
          100% { transform: scaleY(1); }
        }
        @keyframes ds-tab-progress {
          from { transform: scaleX(0); }
          to   { transform: scaleX(1); }
        }
        .ds-laser-beam { animation: ds-laser-sweep 2.1s cubic-bezier(.4,0,.2,1) infinite; }
        .ds-glint-wave { animation: ds-panel-glint 3.2s ease-in-out infinite; }
        .ds-energy-flow { stroke-dasharray: 8 8; animation: ds-energy-dash 0.85s linear infinite; }
        .ds-sun-rays { animation: ds-sun-pulse 2.6s ease-in-out infinite; transform-origin: 540px 58px; }
        .ds-battery-fill { animation: ds-charge-fill 1.4s cubic-bezier(.22,1,.36,1) forwards; transform-origin: bottom; }
        .ds-progress-bar { animation: ds-tab-progress ${STAGE_DURATION_MS}ms linear forwards; transform-origin: left; }
        @media (prefers-reduced-motion: reduce) {
          .ds-laser-beam, .ds-glint-wave, .ds-energy-flow, .ds-sun-rays, .ds-battery-fill, .ds-progress-bar {
            animation: none !important;
          }
        }
      `}</style>

      <div className="relative z-10 mx-auto max-w-[1220px] px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
        {/* ── Left Column: SolarScan AI Editorial Copy & Controls ── */}
        <div className="lg:col-span-5 flex flex-col items-start text-left">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF6600]/30 bg-[#FF6600]/10 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#EA580C]">
            <Sparkles className="w-3.5 h-3.5" /> Live Rooftop Studio
          </span>

          <h2 className="mt-5 text-4xl sm:text-[2.85rem] font-extrabold tracking-[-0.03em] leading-[1.08] text-slate-900">
            Design your system, see your price, and order online.
          </h2>

          <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed max-w-md">
            Watch SolarScan AI scan your roof geometry, snap ALMM Tier-1 panels into place, pair LiFePO4 backup, and apply PM Surya Ghar DBT automatically.
          </p>

          {/* Distinct SolarScan Light Action Pills */}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="inline-flex items-center gap-2 rounded-full bg-[#FF6600] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(255,102,0,0.3)] hover:bg-[#EA580C] active:scale-[0.98] transition-all cursor-pointer"
            >
              100% Online <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigate("/financing")}
              className="rounded-full bg-white border border-slate-200 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-900 shadow-sm hover:border-[#059669]/50 hover:text-[#059669] active:scale-[0.98] transition-all cursor-pointer"
            >
              ₹0 Down Options
            </button>
          </div>

          {/* Interactive Stage Stepper + Play/Pause */}
          <div className="mt-8 w-full max-w-md space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
              <span>INTERACTIVE SIMULATION</span>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? "Pause animation" : "Play animation"}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] text-slate-700 hover:border-slate-300 hover:text-slate-900 cursor-pointer shadow-xs"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-2.5 h-2.5" /> Auto-playing
                  </>
                ) : (
                  <>
                    <Play className="w-2.5 h-2.5" /> Resume loop
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {TABS.map((t) => {
                const active = t.id === activeTab;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleTabClick(t.id)}
                    className={`relative overflow-hidden rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#FF6600] bg-white text-slate-900 shadow-sm"
                        : "border-slate-200/90 bg-white/60 text-slate-600 hover:border-slate-300 hover:text-slate-900"
                    }`}
                  >
                    <div className="font-mono text-[9px] font-bold text-[#EA580C]">{t.step}</div>
                    <div className="text-xs font-bold mt-0.5">{t.label}</div>
                    {active && isPlaying && (
                      <span
                        key={activeTab}
                        className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#FF6600] ds-progress-bar"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── Right Column: Brushed Silver SolarScan Display + Floating White Order Card ── */}
        <div className="lg:col-span-7 relative pb-8 sm:pb-12 lg:pr-6">
          {/* Ambient soft shadow behind device */}
          <div
            aria-hidden="true"
            className="absolute inset-x-8 -bottom-2 h-16 rounded-full bg-slate-900/12 blur-2xl pointer-events-none"
          />

          {/* Brushed Silver Hardware Frame */}
          <div className="relative rounded-[26px] bg-gradient-to-b from-slate-200 to-slate-300 p-[3px] shadow-[0_28px_65px_-18px_rgba(15,23,42,0.18)]">
            <div className="rounded-[23px] bg-white overflow-hidden border border-white">
              {/* Top Telemetry Chrome */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-slate-100 bg-white">
                <div className="flex items-center gap-2.5">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF6600]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" />
                  </span>
                  <div>
                    <div className="text-xs font-bold text-slate-900 leading-tight flex items-center gap-1.5">
                      <span>SolarScan Studio</span>
                      <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-700">
                        LIVE 3D
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-slate-500">
                      <MapPin className="w-2.5 h-2.5 text-[#FF6600]" />
                      <span>Koregaon Park, Pune · 18.52°N</span>
                    </div>
                  </div>
                </div>

                {/* 4 Interactive Stage Tabs */}
                <div
                  role="tablist"
                  aria-label="Design Studio Stages"
                  className="flex items-center gap-1 bg-slate-100 border border-slate-200/80 p-1 rounded-full"
                >
                  {TABS.map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => handleTabClick(tab.id)}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                          isActive
                            ? "bg-[#FF6600] text-white shadow-sm"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ── High-Contrast Sunlit Animated 3D Architectural Canvas ── */}
              <div className="relative bg-gradient-to-b from-[#DCEEFF] via-[#EEF6FF] to-[#F7F9FC] px-2 sm:px-4 pt-3 pb-6 overflow-hidden">
                <svg
                  viewBox="0 0 640 345"
                  className="w-full h-auto max-h-[345px] select-none"
                  role="img"
                  aria-label="Animated 3D architectural home with solar panels and LiFePO4 battery"
                >
                  <defs>
                    <linearGradient id="ds-dark-roof" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#1E2738" />
                      <stop offset="100%" stopColor="#0F1521" />
                    </linearGradient>
                    <linearGradient id="ds-cell-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#26406B" />
                      <stop offset="100%" stopColor="#111E36" />
                    </linearGradient>
                    <linearGradient id="ds-laser-grad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#FF6600" stopOpacity="0" />
                      <stop offset="75%" stopColor="#FF6600" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#FF9A4D" stopOpacity="0.95" />
                    </linearGradient>
                    <radialGradient id="ds-sun-glow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#FF8B3D" stopOpacity="0.55" />
                      <stop offset="55%" stopColor="#FF6600" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#FF6600" stopOpacity="0" />
                    </radialGradient>
                    <radialGradient id="ds-ground-glow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#000000" stopOpacity="0.65" />
                      <stop offset="100%" stopColor="#000000" stopOpacity="0" />
                    </radialGradient>
                    <clipPath id="ds-dark-roof-clip">
                      <polygon points="150,106 456,112 434,220 116,207" />
                    </clipPath>
                  </defs>

                  {/* Subtle Isometric Ground Grid */}
                  <g opacity="0.14" stroke="#64748B" strokeWidth="1">
                    <line x1="20" y1="286" x2="620" y2="286" />
                    <line x1="60" y1="312" x2="580" y2="312" />
                    <line x1="110" y1="336" x2="530" y2="336" />
                  </g>

                  {/* Animated Solar Orb & Rays (Brightest during Panels stage) */}
                  <g
                    className="ds-sun-rays"
                    style={{
                      opacity: showPanels ? 1 : 0.25,
                      transition: "opacity 500ms ease",
                    }}
                  >
                    <circle cx="540" cy="58" r="68" fill="url(#ds-sun-glow)" />
                    <circle cx="540" cy="58" r="14" fill="#FF8B3D" />
                    {/* Subtle sunbeams toward roof */}
                    <line
                      x1="522"
                      y1="72"
                      x2="380"
                      y2="132"
                      stroke="#FF8B3D"
                      strokeOpacity="0.22"
                      strokeWidth="2"
                      strokeDasharray="4 6"
                    />
                    <line
                      x1="526"
                      y1="78"
                      x2="412"
                      y2="155"
                      stroke="#FF8B3D"
                      strokeOpacity="0.18"
                      strokeWidth="2"
                      strokeDasharray="4 6"
                    />
                  </g>

                  {/* Soft Ground Shadows */}
                  <ellipse cx="300" cy="298" rx="220" ry="26" fill="url(#ds-ground-glow)" />

                  {/* Courtyard Tree (Left) */}
                  <g>
                    <rect x="96" y="232" width="8" height="44" rx="3" fill="#594333" />
                    <circle cx="100" cy="206" r="34" fill="#2A6B52" />
                    <circle cx="90" cy="196" r="17" fill="#3FA37D" opacity="0.45" />
                  </g>

                  {/* Modern Indian Bungalow Body — Warm Sandstone Plaster */}
                  <polygon points="132,207 426,218 426,290 132,276" fill="#E4DDD3" />
                  {/* Shaded Side Wall */}
                  <polygon points="426,218 472,194 472,266 426,290" fill="#B7AFA4" />
                  {/* Under-eave Architectural Shadow */}
                  <polygon points="132,207 426,218 426,227 132,215" fill="#7D756C" opacity="0.55" />

                  {/* Charcoal Slatted Garage / Carport */}
                  <g>
                    <polygon points="150,228 240,232 240,281 150,277" fill="#151B28" />
                    <line x1="150" y1="244" x2="240" y2="248" stroke="#2B354B" strokeWidth="1.2" />
                    <line x1="150" y1="260" x2="240" y2="264" stroke="#2B354B" strokeWidth="1.2" />
                  </g>

                  {/* Teak Wood Facade Louvers */}
                  <g>
                    {[0, 1, 2, 3, 4, 5].map((slat) => (
                      <rect
                        key={slat}
                        x="256"
                        y={216 + slat * 9}
                        width="24"
                        height="6"
                        rx="1"
                        fill="#C87D42"
                      />
                    ))}
                  </g>

                  {/* Teak Front Entry Door */}
                  <polygon points="302,236 326,237 326,285 302,284" fill="#784522" />
                  <circle cx="321" cy="262" r="1.8" fill="#FDE68A" />

                  {/* Dual Framed Windows — Glow Warm Amber on Battery Backup */}
                  <g>
                    <polygon
                      points="348,236 372,237 372,270 348,269"
                      fill={showBattery ? "#FCD34D" : "#385273"}
                      stroke="#182030"
                      strokeWidth="2.2"
                      className="transition-colors duration-500"
                    />
                    <polygon
                      points="379,237 403,238 403,271 379,270"
                      fill={showBattery ? "#FCD34D" : "#385273"}
                      stroke="#182030"
                      strokeWidth="2.2"
                      className="transition-colors duration-500"
                    />
                    {showBattery && (
                      <rect
                        x="344"
                        y="232"
                        width="64"
                        height="44"
                        rx="4"
                        fill="#FCD34D"
                        opacity="0.18"
                      />
                    )}
                  </g>

                  {/* Courtyard Hedge Planter */}
                  <polygon points="322,276 440,282 440,296 322,290" fill="#2D7A5B" />
                  <polygon points="322,276 440,282 448,276 332,271" fill="#3FA37D" />

                  {/* LiFePO4 Wall Battery + Live Charge Fill + Glowing Energy Conduit */}
                  <g
                    style={{
                      opacity: showBattery ? 1 : 0.15,
                      transform: showBattery ? "translateY(0px)" : "translateY(8px)",
                      transition: "opacity 450ms ease, transform 450ms cubic-bezier(.22,1,.36,1)",
                    }}
                  >
                    {/* Battery Enclosure */}
                    <polygon
                      points="434,224 460,211 460,260 434,273"
                      fill="#0F172A"
                      stroke={showBattery ? "#2BD4A0" : "#475569"}
                      strokeWidth="1.8"
                    />
                    {/* Animated Charge Level Fill Bar */}
                    {showBattery && (
                      <rect
                        key={activeTab}
                        x="441"
                        y="228"
                        width="8"
                        height="34"
                        rx="2"
                        fill="#2BD4A0"
                        className="ds-battery-fill"
                      />
                    )}
                    {/* High-visibility Glowing Energy Flow: Roof -> Battery -> Home */}
                    {showBattery && (
                      <>
                        <path
                          d="M 404,200 L 448,204 L 448,220"
                          fill="none"
                          stroke="#2BD4A0"
                          strokeWidth="3"
                          strokeLinecap="round"
                          className="ds-energy-flow"
                        />
                        <path
                          d="M 434,254 L 403,254"
                          fill="none"
                          stroke="#FCD34D"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          className="ds-energy-flow"
                        />
                      </>
                    )}
                  </g>

                  {/* Sloped Isometric Roof */}
                  <polygon
                    points="150,106 456,112 434,220 116,207"
                    fill="url(#ds-dark-roof)"
                  />
                  <polygon points="456,112 478,192 434,220" fill="#0B0F18" />
                  <line
                    x1="150"
                    y1="106"
                    x2="456"
                    y2="112"
                    stroke="#475569"
                    strokeWidth="2"
                  />

                  {/* Stage 1 (Layout): High-Contrast Orange Laser Scan + Corner Reticles */}
                  {isLayout && (
                    <g clipPath="url(#ds-dark-roof-clip)">
                      <polygon
                        points="178,116 426,122 410,210 160,202"
                        fill="#FF6600"
                        fillOpacity="0.14"
                        stroke="#FF6600"
                        strokeWidth="2.2"
                        strokeDasharray="7 5"
                      />
                      {/* Glowing Trailing Scan Beam */}
                      <rect
                        x="145"
                        y="102"
                        width="56"
                        height="122"
                        fill="url(#ds-laser-grad)"
                        className="ds-laser-beam"
                      />
                      {/* 4 Corner GIS Target Reticles */}
                      {[
                        [178, 116],
                        [426, 122],
                        [410, 210],
                        [160, 202],
                      ].map(([cx, cy], idx) => (
                        <g key={idx}>
                          <circle cx={cx} cy={cy} r="5" fill="#FF6600" fillOpacity="0.3" />
                          <circle cx={cx} cy={cy} r="2.2" fill="#FF9A4D" />
                        </g>
                      ))}
                    </g>
                  )}

                  {/* Stage 2+ (Panels): Crisp Staggered Solar Array Drop-In + Sunlight Glint */}
                  <g clipPath="url(#ds-dark-roof-clip)">
                    {ROOF_PANELS.map((p) => (
                      <g
                        key={p.id}
                        style={{
                          opacity: showPanels ? 1 : 0,
                          transform: showPanels
                            ? "translateY(0px) scale(1)"
                            : "translateY(-28px) scale(0.9)",
                          transformOrigin: `${p.x + 16}px ${p.y + 20}px`,
                          transition: `opacity 420ms ease ${p.delayMs}ms, transform 480ms cubic-bezier(.22,1,.36,1) ${p.delayMs}ms`,
                        }}
                      >
                        <polygon
                          points={`${p.x},${p.y} ${p.x + 33},${p.y + 1} ${p.x + 25},${p.y + 41} ${p.x - 8},${p.y + 40}`}
                          fill="url(#ds-cell-grad)"
                          stroke={activeTab === "panels" ? "#60A5FA" : "#475569"}
                          strokeWidth="1.2"
                        />
                        <line
                          x1={p.x + 16}
                          y1={p.y + 1}
                          x2={p.x + 9}
                          y2={p.y + 40}
                          stroke="#93C5FD"
                          strokeOpacity="0.38"
                          strokeWidth="0.7"
                        />
                        <line
                          x1={p.x - 4}
                          y1={p.y + 20}
                          x2={p.x + 29}
                          y2={p.y + 21}
                          stroke="#93C5FD"
                          strokeOpacity="0.38"
                          strokeWidth="0.7"
                        />
                      </g>
                    ))}

                    {showPanels && (
                      <rect
                        x="155"
                        y="102"
                        width="44"
                        height="125"
                        fill="#FFFFFF"
                        className="ds-glint-wave"
                      />
                    )}
                  </g>

                  {/* Dynamic High-Contrast HUD Pill Above Roof (Always Visible & Stage-Specific!) */}
                  <g>
                    <rect
                      x="158"
                      y="54"
                      width="284"
                      height="32"
                      rx="16"
                      fill={
                        isFinance
                          ? "#059669"
                          : activeTab === "battery"
                          ? "#0F2E28"
                          : "#121826"
                      }
                      stroke={
                        isFinance
                          ? "#34D399"
                          : activeTab === "battery"
                          ? "#2BD4A0"
                          : "#FF6600"
                      }
                      strokeWidth="1.2"
                    />
                    <text
                      x="300"
                      y="74"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="11.5"
                      fontWeight="700"
                      fontFamily="Inter, system-ui, sans-serif"
                    >
                      {activeMeta.badge}
                    </text>
                  </g>
                </svg>
              </div>

              {/* Bottom Telemetry Strip */}
              <div className="flex items-center justify-between px-5 py-2.5 bg-white border-t border-slate-100 text-[11px] text-slate-600">
                <div className="flex items-center gap-2">
                  <Sun className="w-3.5 h-3.5 text-[#FF6600] shrink-0" />
                  <strong className="text-slate-900">Your roof</strong>
                  <span className="truncate">{activeMeta.footerStatus}</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Overlapping Crisp-White Floating Order Summary Card ── */}
          <div
            className={`mt-5 sm:mt-0 sm:absolute sm:right-0 sm:bottom-0 w-full sm:w-[254px] rounded-[22px] bg-white/95 backdrop-blur-xl p-4 sm:p-5 border shadow-[0_24px_50px_-12px_rgba(15,23,42,0.2)] sp-animate-float transition-colors duration-300 ${
              isFinance ? "border-emerald-500 ring-2 ring-emerald-500/20" : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-slate-500">
              <span>Order Summary</span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            </div>

            <div className="mt-3.5 space-y-2.5">
              {/* Panels Row */}
              <div
                className={`flex items-center gap-3 rounded-xl p-2 transition-all ${
                  activeTab === "panels"
                    ? "bg-orange-50 ring-1 ring-[#FF6600]/40"
                    : "bg-slate-50"
                }`}
              >
                <div className="w-8 h-9 rounded-md bg-slate-900 border border-slate-600 grid grid-cols-2 grid-rows-3 gap-[1px] p-[2px] shrink-0">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <span key={i} className="bg-blue-400/45 rounded-[1px]" />
                  ))}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 leading-tight">
                    12 solar panels
                  </div>
                  <div className="text-[10px] text-slate-500 leading-snug">
                    Covers your whole electric bill
                  </div>
                </div>
              </div>

              {/* Battery Row */}
              <div
                className={`flex items-center gap-3 rounded-xl p-2 transition-all ${
                  activeTab === "battery"
                    ? "bg-emerald-50 ring-1 ring-emerald-500/45"
                    : "bg-slate-50"
                }`}
              >
                <div className="w-8 h-9 rounded-md bg-white border border-slate-200 flex items-center justify-center shrink-0">
                  <BatteryCharging
                    className={`w-4 h-4 ${
                      showBattery ? "text-emerald-600" : "text-slate-400"
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 leading-tight">
                    1 LiFePO4 battery
                  </div>
                  <div className="text-[10px] text-slate-500 leading-snug">
                    Lights stay on in an outage
                  </div>
                </div>
              </div>
            </div>

            {/* Live Price */}
            <div className="mt-4 pt-3 border-t border-slate-100">
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                  {monthlyPrice}
                </span>
                <span className="text-xs font-medium text-slate-500">/mo</span>
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-emerald-600">
                {monthlySavings}
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="mt-3.5 w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FF6600] px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_8px_20px_rgba(255,102,0,0.3)] hover:bg-[#EA580C] active:scale-[0.98] transition-all cursor-pointer"
            >
              Checkout <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="mt-2 text-center text-[10px] text-slate-500">
              ₹0 due today · PM Surya Ghar eligible
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default DesignStudioShowcase;
