import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/ui/header-3";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ShieldCheck,
  Smartphone,
  Sun,
  Wind,
  Zap,
} from "lucide-react";

const PANEL_SPECS = [
  { label: "Module Technology", value: "N-Type TOPCon Bifacial" },
  { label: "Peak Output", value: "550 Wp – 580 Wp" },
  { label: "Module Efficiency", value: "22.4% – 22.8%" },
  { label: "ALMM Status", value: "MNRE List-I Approved" },
  { label: "Temp Coefficient (Pmax)", value: "−0.29% / °C" },
  { label: "Wind / Hail Rating", value: "2,400 Pa / IS 875 Zone 5" },
  { label: "Product Warranty", value: "12 Years" },
  { label: "Performance Warranty", value: "30 Years (≥ 87.4%)" },
];

const PANEL_FAQS = [
  {
    q: "What does MNRE ALMM-approved Tier-1 mean?",
    a: "Only panels listed on the Ministry of New & Renewable Energy's Approved List of Models & Manufacturers (ALMM) qualify for the ₹78,000 PM Surya Ghar subsidy. Every module we supply is ALMM List-I certified.",
  },
  {
    q: "How do N-Type TOPCon panels perform in Indian summers (45°C+)?",
    a: "N-Type TOPCon cells have a lower temperature coefficient (−0.29%/°C vs −0.38%/°C for older Poly/Mono PERC), delivering 4–6% more real-world kWh during peak April–June heat.",
  },
  {
    q: "Will mounting panels damage my RCC terrace waterproofing?",
    a: "No. Our vetted EPC partners use chemical-anchored hot-dip galvanized elevated structures with epoxy waterproof sealing — keeping your terrace usable and 100% leak-free.",
  },
  {
    q: "How much roof area is needed per kWp?",
    a: "With high-efficiency 550Wp TOPCon modules, 1 kWp requires roughly 80–90 sq. ft. (7.5–8.5 m²) of shadow-free roof area. A typical 5 kWp home system fits comfortably on a 450 sq. ft. terrace.",
  },
  {
    q: "Can I track my solar generation from my phone?",
    a: "Yes. Every inverter ships with Wi-Fi / 4G telemetry so you can monitor live kW output, daily kWh, and monthly ₹ savings right from your phone.",
  },
  {
    q: "What if I want elevated pergola or ground-mounted panels?",
    a: "Both elevated RCC pergola structures (so you can still walk under the panels) and ground-mounted arrays for farmhouses are supported during site survey.",
  },
];

export default function SolarPanelsPage() {
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    document.title = "ALMM Tier-1 Solar Panels | SolarScan AI";
  }, []);

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-slate-900 antialiased overflow-x-clip">
      <Header />

      {/* Hero */}
      <section className="relative pt-28 pb-20 px-6 border-b border-white/[0.07]">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 50% 0%, rgba(255,102,0,0.14) 0%, transparent 60%)",
          }}
        />
        <div className="relative mx-auto max-w-5xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FF6600]/35 bg-[#FF6600]/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#EA580C] mb-5">
            <Sun className="h-3.5 w-3.5" /> MNRE ALMM List-I · Subsidy Eligible
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.08] text-balance">
            Tier-one panels, <span className="text-[#FF6600]">engineered to last.</span>
          </h1>
          <p className="mt-5 mx-auto max-w-2xl text-sm sm:text-lg text-slate-700 leading-relaxed text-balance">
            550Wp+ N-Type TOPCon bifacial modules built for Indian heat, monsoons, and coastal wind zones — backed by a 30-year linear performance warranty and zero dealer markup.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FF6600] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#ff7a1a] active:scale-[0.98] transition-all cursor-pointer"
            >
              Design My Roof in 60s <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate("/financing")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-6 py-3.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              See ₹0-Down Plans
            </button>
          </div>
        </div>
      </section>

      {/* 3 Pillars */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Zap,
              title: "Premium hardware, zero markup",
              desc: "Direct-to-installer sourcing from top ALMM Tier-1 Indian & global lines (Waaree, Tata Power Solar, Adani, Vikram) cuts 20–30% broker commissions.",
            },
            {
              icon: Wind,
              title: "Built for Indian monsoons & cyclones",
              desc: "Dual-glass IP68 construction with hot-dip galvanized structures engineered to IS 875 coastal wind standards up to 180 km/h.",
            },
            {
              icon: Smartphone,
              title: "Track every watt from your phone",
              desc: "Real-time Wi-Fi/4G inverter monitoring shows live kW generation, daily kWh export, and cumulative ₹ savings on iOS & Android.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl border border-[#FF6600]/30 bg-[#FF6600]/10 text-[#EA580C] mb-4">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="text-lg font-bold text-slate-900">{card.title}</h2>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {card.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Technical Specification Matrix */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <div className="mb-10">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#EA580C] mb-2">
            Verified Hardware Specs
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            What goes on your roof.
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PANEL_SPECS.map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-slate-200 bg-white shadow-sm p-5"
            >
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                {s.label}
              </div>
              <div className="mt-1.5 font-mono text-sm font-bold text-slate-900">
                {s.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2-Column Panel FAQs */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 mb-8">
          Solar panel questions, answered.
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-2">
          {PANEL_FAQS.map((f, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={f.q} className="border-b border-slate-200 py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 hover:text-[#EA580C] transition-colors cursor-pointer"
                >
                  <span>{f.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-600 transition-transform ${
                      isOpen ? "rotate-180 text-[#FF6600]" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
                    {f.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="bg-[#0A1A3D] py-16 px-6 text-center">
        <div className="mx-auto max-w-3xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-emerald-300 mb-3">
            <ShieldCheck className="h-4 w-4" /> 100% ALMM Certified · 30-Year Performance Guarantee
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
            See your panel layout and live price in 60 seconds.
          </h2>
          <button
            type="button"
            onClick={() => navigate("/map")}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#FF6600] px-7 py-3.5 text-sm font-bold text-black hover:bg-[#ff7a1a] transition-colors cursor-pointer"
          >
            Launch Satellite Designer <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
