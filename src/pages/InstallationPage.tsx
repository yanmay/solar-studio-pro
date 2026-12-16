import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/ui/header-3";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Headphones,
  ShieldCheck,
  Star,
  Wrench,
  Zap,
} from "lucide-react";

const INSTALL_STEPS = [
  {
    step: "01",
    title: "Lock Online Design & Price",
    time: "Day 1 (60 Seconds)",
    desc: "Trace your roof on satellite view, select cash or 7% SBI Surya Ghar EMI, and lock your transparent quote with zero sales visits.",
  },
  {
    step: "02",
    title: "On-Site Engineering Survey",
    time: "Days 2–4",
    desc: "Your matched MNRE-empanelled local EPC visits to verify roof dimensions, shading, earthing pit, and inverter placement.",
  },
  {
    step: "03",
    title: "1-Day Installation & Net-Meter",
    time: "Days 7–14",
    desc: "Certified technicians install the hot-dip galvanized structure, ALMM Tier-1 panels, ACDB/DCDB protection, and file DISCOM net-metering.",
  },
  {
    step: "04",
    title: "Power-On & ₹78,000 DBT Subsidy",
    time: "Days 15–35",
    desc: "Bi-directional meter is commissioned, your solar app goes live, and the PM Surya Ghar subsidy is credited directly to your bank account.",
  },
];

const VETTING_STANDARDS = [
  { icon: ShieldCheck, title: "MNRE & DISCOM Empanelled", desc: "Active registration on the National Portal for PM Surya Ghar subsidy disbursement." },
  { icon: FileCheck2, title: "Verified GSTIN & Insurance", desc: "Every partner passes GSTIN compliance, legal entity verification, and workmanship liability checks." },
  { icon: Wrench, title: "100+ Completed Rooftops", desc: "Proven track record of residential RCC and tin-shed solar installations in your city." },
  { icon: Star, title: "4.5★+ Verified Rating", desc: "Continuous homeowner post-install ratings; partners below threshold are automatically paused." },
  { icon: Award, title: "5-Year Workmanship Cover", desc: "Leak-proof anchoring, proper DC/AC surge protection, and earthing guaranteed for 5 years." },
  { icon: Headphones, title: "Dedicated Project Support", desc: "Single point of contact from DISCOM feasibility paperwork through final subsidy credit." },
];

const INCLUDED_HARDWARE = [
  "MNRE ALMM List-I Tier-1 550Wp+ TOPCon Solar Modules",
  "String or Hybrid Smart Wi-Fi Inverter (5–10 Yr Warranty)",
  "Hot-Dip Galvanized Elevated RCC Structure (IS 875 Wind Rated)",
  "DCDB & ACDB Protection Boxes with Type-2 SPD & MCB",
  "3-Pit Chemical Earthing + Copper Lightning Arrester",
  "UV-Resistant 4 sq.mm DC Solar Cables & MC4 Connectors",
  "Complete DISCOM Net-Metering & PM Surya Ghar Portal Filing",
];

export default function InstallationPage() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Vetted Local Solar Installers | SolarScan AI";
  }, []);

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-slate-900 antialiased overflow-x-clip">
      <Header />

      {/* Hero */}
      <section className="relative pt-28 pb-20 px-6 border-b border-white/[0.07]">
        <div className="mx-auto max-w-5xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FF6600]/35 bg-[#FF6600]/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#EA580C] mb-5">
            <ClipboardCheck className="h-3.5 w-3.5" /> White-Glove Local Execution
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.08] text-balance">
            India's most trusted <span className="text-[#FF6600]">local installers.</span>
          </h1>
          <p className="mt-5 mx-auto max-w-2xl text-sm sm:text-lg text-slate-700 leading-relaxed text-balance">
            You design and lock your price online — then an MNRE-empanelled local EPC executes your site survey, DISCOM net-metering, and 1-day rooftop install.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FF6600] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#ff7a1a] transition-colors cursor-pointer"
            >
              Design & Match My Installer <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate("/installer/signup")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-6 py-3.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Apply as an EPC Partner
            </button>
          </div>
        </div>
      </section>

      {/* 4-Step Timeline */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <div className="mb-12">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#EA580C] mb-2">
            Order to Power-On
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Four steps from order to power-on.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {INSTALL_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="font-mono text-xs font-bold text-[#EA580C]">
                    STEP {item.step}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] text-slate-700">
                    {item.time}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6 Vetting Standards */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <div className="mb-12">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-600 mb-2">
            Zero Compromise Quality
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            The standard every installer has to meet.
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {VETTING_STANDARDS.map((v) => {
            const Icon = v.icon;
            return (
              <div
                key={v.title}
                className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300 mb-4">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="text-base font-bold text-slate-900">{v.title}</h3>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {v.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Included Hardware */}
      <section className="mx-auto max-w-5xl px-6 py-20">
        <div className="rounded-2xl border border-white/12 bg-white shadow-sm p-8">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#EA580C] mb-2">
            <Zap className="h-3.5 w-3.5" /> Turnkey Scope
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-6">
            Everything included in your turnkey installation.
          </h2>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-sm text-slate-800">
            {INCLUDED_HARDWARE.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
