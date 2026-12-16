import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BatteryCharging, MapPin, ShieldCheck, Wifi } from "lucide-react";

export type StudioTab = "layout" | "panels" | "battery" | "finance";

const TABS: { id: StudioTab; label: string; footerStatus: string }[] = [
  {
    id: "layout",
    label: "Layout",
    footerStatus: "Scanning rooftop geometry · 48 m² usable · no shade problems",
  },
  {
    id: "panels",
    label: "Panels",
    footerStatus: "12 × 550Wp ALMM TOPCon panels placed · 6.6 kWp peak output",
  },
  {
    id: "battery",
    label: "Battery",
    footerStatus: "5 kWh LiFePO4 wall backup active · <10ms outage switchover",
  },
  {
    id: "finance",
    label: "Finance",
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
    x: 204 + col * 37 - row * 9,
    y: 118 + row * 45 + col * 1.1,
    delayMs: idx * 55,
  };
});

export const DesignStudioShowcase: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<StudioTab>("panels");
  const [userPaused, setUserPaused] = useState(false);

  // Auto-cycle through Layout -> Panels -> Battery -> Finance unless user clicks a tab
  useEffect(() => {
    if (userPaused) return;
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
    }, 3400);

    return () => window.clearInterval(timer);
  }, [userPaused]);

  const handleTabClick = (tab: StudioTab) => {
    setUserPaused(true);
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
      className="relative w-full bg-[#F8F8FA] text-[#0D121F] py-20 md:py-28 overflow-x-clip border-y border-black/5"
    >
      {/* Subtle studio keyframes */}
      <style>{`
        @keyframes ds-scan-sweep {
          0%   { transform: translateX(-18px); opacity: 0; }
          15%  { opacity: 0.95; }
          85%  { opacity: 0.95; }
          100% { transform: translateX(235px); opacity: 0; }
        }
        @keyframes ds-glint {
          0%   { transform: translateX(-120px) skewX(-22deg); opacity: 0; }
          35%  { opacity: 0.35; }
          70%  { opacity: 0.35; }
          100% { transform: translateX(340px) skewX(-22deg); opacity: 0; }
        }
        @keyframes ds-energy-flow {
          to { stroke-dashoffset: -28; }
        }
        .ds-scan-line { animation: ds-scan-sweep 2.2s ease-in-out infinite; }
        .ds-glint-bar { animation: ds-glint 3.6s ease-in-out infinite; }
        .ds-energy-path { stroke-dasharray: 7 7; animation: ds-energy-flow 1.1s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .ds-scan-line, .ds-glint-bar, .ds-energy-path { animation: none !important; }
        }
      `}</style>

      <div className="mx-auto max-w-[1220px] px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
        {/* ── Left Column: Editorial Headline + Floating Pills ── */}
        <div className="lg:col-span-5 flex flex-col items-start text-left">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#FF6600]">
            A simpler way to go solar
          </span>

          <h2 className="mt-4 text-4xl sm:text-[2.85rem] font-extrabold tracking-[-0.03em] leading-[1.08] text-[#0D121F]">
            Design your system, see your price, and order online.
          </h2>

          <p className="mt-4 text-sm sm:text-base text-[#4A5264] leading-relaxed max-w-md">
            Watch your rooftop configure live in 60 seconds — ALMM Tier-1 panels, LiFePO4 backup, and PM Surya Ghar DBT calculated automatically.
          </p>

          {/* Signature Pills */}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="rounded-full bg-[#FF6600] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-[0_10px_24px_rgba(255,102,0,0.32)] hover:bg-[#EA5C00] active:scale-[0.98] transition-all cursor-pointer"
            >
              100% Online
            </button>
            <button
              type="button"
              onClick={() => navigate("/financing")}
              className="rounded-full bg-white border border-black/10 px-5 py-2.5 text-xs sm:text-sm font-bold text-[#0D121F] shadow-[0_8px_20px_rgba(13,18,31,0.08)] hover:border-black/25 active:scale-[0.98] transition-all cursor-pointer"
            >
              ₹0 Down Options
            </button>
          </div>

          {/* Interactive Step Dots */}
          <div className="mt-8 flex items-center gap-2 text-[11px] font-mono text-[#647087]">
            {TABS.map((t, i) => {
              const active = t.id === activeTab;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleTabClick(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-all cursor-pointer ${
                    active
                      ? "bg-[#0D121F] text-white font-semibold"
                      : "hover:bg-black/5 text-[#647087]"
                  }`}
                >
                  <span className="opacity-60">0{i + 1}</span>
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Right Column: iPad Design Studio + Overlapping Floating Order Summary ── */}
        <div className="lg:col-span-7 relative pb-8 sm:pb-12 lg:pr-6">
          {/* Ambient soft ground shadow behind iPad */}
          <div
            aria-hidden="true"
            className="absolute inset-x-8 -bottom-2 h-16 rounded-full bg-[#0D121F]/12 blur-2xl pointer-events-none"
          />

          {/* iPad Frame */}
          <div className="relative rounded-[26px] bg-[#141821] p-[6px] sm:p-[8px] shadow-[0_28px_70px_-18px_rgba(13,18,31,0.28)] border border-black/15">
            <div className="rounded-[20px] bg-white overflow-hidden">
              {/* iPad Status Bar */}
              <div className="flex items-center justify-between px-5 pt-2.5 pb-1 text-[10px] font-semibold text-[#5E687B] bg-white">
                <span>9:41</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono tracking-tight">SolarScan OS</span>
                  <Wifi className="w-3 h-3" />
                  <span className="inline-block w-4 h-2 rounded-[2px] border border-[#5E687B] p-[1px]">
                    <span className="block w-full h-full bg-[#0D121F] rounded-[1px]" />
                  </span>
                </div>
              </div>

              {/* Design Studio Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-black/5 bg-white">
                <div>
                  <div className="text-xs sm:text-sm font-bold text-[#0D121F] leading-tight">
                    Design Studio
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-[#6B768C]">
                    <MapPin className="w-2.5 h-2.5 text-[#FF6600]" />
                    <span>Koregaon Park, Pune</span>
                  </div>
                </div>

                {/* 4 Animated Tabs */}
                <div
                  role="tablist"
                  aria-label="Design Studio Stages"
                  className="flex items-center gap-1 bg-[#F3F5F8] p-1 rounded-full"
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
                            ? "bg-[#0D121F] text-white shadow-sm"
                            : "text-[#5D687D] hover:text-[#0D121F]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ── Live 3D Isometric House Canvas ── */}
              <div className="relative bg-gradient-to-b from-[#EDF3F9] via-[#F3F6FA] to-[#E8EEF5] px-2 sm:px-4 pt-3 pb-6 overflow-hidden">
                <svg
                  viewBox="0 0 640 340"
                  className="w-full h-auto max-h-[340px] select-none"
                  role="img"
                  aria-label="Animated 3D isometric home with solar panels and LiFePO4 battery"
                >
                  <defs>
                    <linearGradient id="ds-roof-grad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#262C38" />
                      <stop offset="100%" stopColor="#171B24" />
                    </linearGradient>
                    <linearGradient id="ds-panel-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3B4559" />
                      <stop offset="100%" stopColor="#1D2432" />
                    </linearGradient>
                    <linearGradient id="ds-tree-grad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#84B86E" />
                      <stop offset="100%" stopColor="#4F7F42" />
                    </linearGradient>
                    <radialGradient id="ds-shadow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#0D121F" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#0D121F" stopOpacity="0" />
                    </radialGradient>
                    <clipPath id="ds-roof-clip">
                      <polygon points="154,104 456,110 434,218 118,205" />
                    </clipPath>
                  </defs>

                  {/* Soft Ground Shadows */}
                  <ellipse cx="300" cy="296" rx="215" ry="26" fill="url(#ds-shadow)" />
                  <ellipse cx="104" cy="272" rx="34" ry="10" fill="url(#ds-shadow)" />

                  {/* Subtle Driveway */}
                  <polygon
                    points="128,274 268,284 224,335 55,320"
                    fill="#E2E7EF"
                    opacity="0.7"
                  />

                  {/* Left Architectural Tree */}
                  <g>
                    <rect x="100" y="230" width="8" height="42" rx="3" fill="#6F5643" />
                    <circle cx="104" cy="206" r="34" fill="url(#ds-tree-grad)" />
                    <circle cx="94" cy="196" r="16" fill="#9ED188" opacity="0.4" />
                  </g>

                  {/* House Main Body — Left/Front Stucco Wall */}
                  <polygon points="134,205 426,216 426,288 134,274" fill="#ECEAE5" />
                  {/* House Right Side Wall (Shaded) */}
                  <polygon points="426,216 470,192 470,264 426,288" fill="#D5D2CA" />
                  {/* Roof Under-eave Shadow */}
                  <polygon points="134,205 426,216 426,225 134,213" fill="#B8B5AE" opacity="0.55" />

                  {/* Garage Door */}
                  <g>
                    <polygon points="152,226 240,230 240,279 152,275" fill="#1C2230" />
                    <line x1="152" y1="242" x2="240" y2="246" stroke="#2D364A" strokeWidth="1.2" />
                    <line x1="152" y1="258" x2="240" y2="262" stroke="#2D364A" strokeWidth="1.2" />
                  </g>

                  {/* Warm Timber Louver Accent */}
                  <g>
                    {[0, 1, 2, 3, 4, 5].map((slat) => (
                      <rect
                        key={slat}
                        x="258"
                        y={214 + slat * 9}
                        width="24"
                        height="6"
                        rx="1"
                        fill="#C8844A"
                      />
                    ))}
                  </g>

                  {/* Front Door */}
                  <polygon points="304,234 328,235 328,283 304,282" fill="#8C5830" />
                  <circle cx="323" cy="260" r="1.8" fill="#F3D6B3" />

                  {/* Dual Front Windows (Glow warm when Battery Backup is active!) */}
                  <g>
                    <polygon
                      points="350,234 373,235 373,268 350,267"
                      fill={showBattery ? "#FDE68A" : "#9BB3C9"}
                      stroke="#1F2633"
                      strokeWidth="2"
                      className="transition-colors duration-500"
                    />
                    <polygon
                      points="380,235 403,236 403,269 380,268"
                      fill={showBattery ? "#FDE68A" : "#9BB3C9"}
                      stroke="#1F2633"
                      strokeWidth="2"
                      className="transition-colors duration-500"
                    />
                  </g>

                  {/* Front Hedge Planter */}
                  <polygon points="324,274 440,280 440,295 324,289" fill="#8CC084" />
                  <polygon points="324,274 440,280 448,274 334,269" fill="#A6D49F" />

                  {/* LiFePO4 Wall Battery on Side Wall (Animates in on Battery & Finance tabs) */}
                  <g
                    style={{
                      opacity: showBattery ? 1 : 0,
                      transform: showBattery ? "translateY(0px)" : "translateY(10px)",
                      transition: "opacity 450ms ease, transform 450ms cubic-bezier(.22,1,.36,1)",
                    }}
                  >
                    <polygon
                      points="436,226 458,215 458,258 436,269"
                      fill="#FFFFFF"
                      stroke="#CBD5E1"
                      strokeWidth="1.5"
                    />
                    {/* Pulsing Emerald Status Strip */}
                    <line
                      x1="441"
                      y1="232"
                      x2="441"
                      y2="262"
                      stroke="#10B981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    {/* Animated Energy Flow Line from Roof -> Battery */}
                    <path
                      d="M 412,196 L 447,204 L 447,222"
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      className="ds-energy-path"
                    />
                  </g>

                  {/* Sloped Isometric Roof */}
                  <polygon
                    points="154,104 456,110 434,218 118,205"
                    fill="url(#ds-roof-grad)"
                  />
                  {/* Roof Side Gable Depth */}
                  <polygon points="456,110 478,190 434,218" fill="#12161F" />
                  {/* Roof Ridge Highlight */}
                  <line
                    x1="154"
                    y1="104"
                    x2="456"
                    y2="110"
                    stroke="#475569"
                    strokeWidth="2"
                  />

                  {/* Layout Stage: Animated Orange Roof Scan Grid & Laser */}
                  {isLayout && (
                    <g clipPath="url(#ds-roof-clip)">
                      <polygon
                        points="182,114 428,120 412,208 164,200"
                        fill="#FF6600"
                        fillOpacity="0.12"
                        stroke="#FF6600"
                        strokeWidth="2"
                        strokeDasharray="6 5"
                      />
                      <rect
                        x="175"
                        y="102"
                        width="14"
                        height="120"
                        fill="#FF6600"
                        opacity="0.45"
                        className="ds-scan-line"
                      />
                    </g>
                  )}

                  {/* Panels Stage+: 12 Staggered Solar Panels Snapping onto Roof */}
                  <g clipPath="url(#ds-roof-clip)">
                    {ROOF_PANELS.map((p) => (
                      <g
                        key={p.id}
                        style={{
                          opacity: showPanels ? 1 : 0,
                          transform: showPanels
                            ? "translateY(0px) scale(1)"
                            : "translateY(-18px) scale(0.92)",
                          transformOrigin: `${p.x + 16}px ${p.y + 20}px`,
                          transition: `opacity 380ms ease ${p.delayMs}ms, transform 420ms cubic-bezier(.22,1,.36,1) ${p.delayMs}ms`,
                        }}
                      >
                        <polygon
                          points={`${p.x},${p.y} ${p.x + 33},${p.y + 1} ${p.x + 25},${p.y + 41} ${p.x - 8},${p.y + 40}`}
                          fill="url(#ds-panel-grad)"
                          stroke="#64748B"
                          strokeWidth="1"
                        />
                        {/* Subtle Busbar Cell Grid */}
                        <line
                          x1={p.x + 16}
                          y1={p.y + 1}
                          x2={p.x + 9}
                          y2={p.y + 40}
                          stroke="#94A3B8"
                          strokeOpacity="0.32"
                          strokeWidth="0.7"
                        />
                        <line
                          x1={p.x - 4}
                          y1={p.y + 20}
                          x2={p.x + 29}
                          y2={p.y + 21}
                          stroke="#94A3B8"
                          strokeOpacity="0.32"
                          strokeWidth="0.7"
                        />
                      </g>
                    ))}

                    {/* Specular Sunlight Glint Sweep Across Array */}
                    {showPanels && (
                      <rect
                        x="170"
                        y="100"
                        width="38"
                        height="125"
                        fill="#FFFFFF"
                        className="ds-glint-bar"
                      />
                    )}
                  </g>

                  {/* Floating Stage Pill inside Canvas */}
                  {isLayout && (
                    <g>
                      <rect x="206" y="64" width="184" height="28" rx="14" fill="#0D121F" />
                      <text
                        x="298"
                        y="82"
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="11"
                        fontWeight="600"
                        fontFamily="Inter, system-ui, sans-serif"
                      >
                        48 m² usable · 98% sun exposure
                      </text>
                    </g>
                  )}

                  {isFinance && (
                    <g>
                      <rect x="190" y="64" width="222" height="28" rx="14" fill="#059669" />
                      <text
                        x="301"
                        y="82"
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="Inter, system-ui, sans-serif"
                      >
                        PM Surya Ghar −₹78,000 DBT Applied
                      </text>
                    </g>
                  )}
                </svg>
              </div>

              {/* iPad Bottom Footer Bar */}
              <div className="flex items-center justify-between px-5 py-2.5 bg-white border-t border-black/5 text-[11px] text-[#525D73]">
                <div>
                  <strong className="text-[#0D121F] mr-2">Your roof</strong>
                  <span>{activeMeta.footerStatus}</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Overlapping Floating Order Summary Card ── */}
          <div
            className="mt-5 sm:mt-0 sm:absolute sm:right-0 sm:bottom-0 w-full sm:w-[248px] rounded-[22px] bg-white p-4 sm:p-5 border border-black/10 shadow-[0_24px_50px_-12px_rgba(13,18,31,0.24)] sp-animate-float"
          >
            <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#7A8499]">
              <span>Order Summary</span>
              <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
            </div>

            <div className="mt-3.5 space-y-2.5">
              {/* Panels Line */}
              <div
                className={`flex items-center gap-3 rounded-xl p-2 transition-all ${
                  activeTab === "panels"
                    ? "bg-[#FF6600]/8 ring-1 ring-[#FF6600]/35"
                    : "bg-[#F8F9FB]"
                }`}
              >
                <div className="w-8 h-9 rounded-md bg-[#181D27] border border-slate-500/40 grid grid-cols-2 grid-rows-3 gap-[1px] p-[2px] shrink-0">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <span key={i} className="bg-slate-600/50 rounded-[1px]" />
                  ))}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0D121F] leading-tight">
                    12 solar panels
                  </div>
                  <div className="text-[10px] text-[#647087] leading-snug">
                    Covers your whole electric bill
                  </div>
                </div>
              </div>

              {/* Battery Line */}
              <div
                className={`flex items-center gap-3 rounded-xl p-2 transition-all ${
                  activeTab === "battery"
                    ? "bg-[#059669]/10 ring-1 ring-[#059669]/40"
                    : "bg-[#F8F9FB]"
                }`}
              >
                <div className="w-8 h-9 rounded-md bg-white border border-black/15 shadow-inner flex items-center justify-center shrink-0">
                  <BatteryCharging
                    className={`w-4 h-4 ${
                      showBattery ? "text-[#059669]" : "text-[#94A3B8]"
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0D121F] leading-tight">
                    1 LiFePO4 battery
                  </div>
                  <div className="text-[10px] text-[#647087] leading-snug">
                    Lights stay on in an outage
                  </div>
                </div>
              </div>
            </div>

            {/* Live Price */}
            <div className="mt-4 pt-3 border-t border-black/5">
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-extrabold tracking-tight text-[#0D121F] tabular-nums">
                  {monthlyPrice}
                </span>
                <span className="text-xs font-medium text-[#647087]">/mo</span>
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-[#059669]">
                {monthlySavings}
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="mt-3.5 w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FF6600] px-4 py-2.5 text-xs font-bold text-white shadow-[0_8px_18px_rgba(255,102,0,0.3)] hover:bg-[#EA5C00] active:scale-[0.98] transition-all cursor-pointer"
            >
              Checkout <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="mt-2 text-center text-[10px] text-[#7A8499]">
              ₹0 due today · PM Surya Ghar eligible
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default DesignStudioShowcase;
