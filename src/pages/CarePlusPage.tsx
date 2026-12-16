import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/ui/header-3";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";

const PAIN_QUOTES = [
  "\"My original solar installer stopped answering calls.\"",
  "\"My panels aren't generating like Year 1 and nobody will inspect them.\"",
  "\"My inverter threw a fault code and the warranty claim is stuck.\"",
  "\"I want to add a LiFePO4 backup battery or more panels to my roof.\"",
];

const CARE_STEPS = [
  {
    step: "01",
    title: "Enroll Your System",
    desc: "Share your city, kWp capacity, and inverter brand — even if you didn't buy your solar system through us.",
  },
  {
    step: "02",
    title: "Full Roof & Inverter Audit",
    desc: "A vetted local technician runs thermal/IV-curve diagnostics, checks earthing & SPD health, and cleans your array.",
  },
  {
    step: "03",
    title: "Year-Round Monitoring & Claims",
    desc: "Quarterly scheduled cleaning, generation-drop alerts, manufacturer warranty handling, and priority 48-hr dispatch.",
  },
];

const CARE_FAQS = [
  {
    q: "Do I need to have bought my solar system through this platform?",
    a: "No. Care+ is built specifically to rescue orphaned rooftop solar owners across India — regardless of which EPC originally installed your panels.",
  },
  {
    q: "How much generation can dirty panels actually lose in India?",
    a: "Dust, bird droppings, and urban pollution routinely cut rooftop output by 12–25% between monsoons. Scheduled deionized water cleaning pays for Care+ by itself.",
  },
  {
    q: "Can Care+ help me claim a manufacturer inverter or panel warranty?",
    a: "Yes. Our engineers pull fault logs, file RMA paperwork directly with the OEM, and handle physical swap-out so you don't chase service centers.",
  },
  {
    q: "What does annual Care+ AMC cost?",
    a: "Residential Care+ plans start at ₹4,999/year for systems up to 5 kWp (including 4 quarterly cleanings + 1 full electrical & thermal audit).",
  },
];

export default function CarePlusPage() {
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    document.title = "Care+: Solar AMC, Monitoring & Rescue | SolarScan AI";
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
              "radial-gradient(ellipse at 50% 0%, rgba(255,102,0,0.12) 0%, transparent 60%)",
          }}
        />
        <div className="relative mx-auto max-w-5xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FF6600]/35 bg-[#FF6600]/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#EA580C] mb-5">
            <HeartHandshake className="h-3.5 w-3.5" /> Solar Care+ · Lifetime AMC & Rescue
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.08] text-balance">
            A team behind your home, <span className="text-[#FF6600]">for life.</span>
          </h1>
          <p className="mt-5 mx-auto max-w-2xl text-sm sm:text-lg text-slate-700 leading-relaxed text-balance">
            Monitoring, quarterly cleaning, inverter diagnostics, and OEM warranty support — built for both new systems and orphaned solar homeowners whose original installer disappeared.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/contact?topic=care-plus")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FF6600] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#ff7a1a] transition-colors cursor-pointer"
            >
              Book System Diagnostic <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate("/products/batteries")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-6 py-3.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Add Battery to Existing Solar
            </button>
          </div>
        </div>
      </section>

      {/* Sound Familiar? (Orphaned Solar Customers) */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <div className="max-w-2xl mb-10">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#EA580C] mb-2">
            Sound Familiar?
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Built for orphaned solar customers.
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Thousands of Indian homeowners installed rooftop solar with small dealers who later shut down or stopped servicing. Care+ steps in as your permanent engineering team.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PAIN_QUOTES.map((quote) => (
            <div
              key={quote}
              className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6 text-sm sm:text-base font-medium text-slate-800 italic"
            >
              {quote}
            </div>
          ))}
        </div>
      </section>

      {/* How Care+ Works */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 mb-10">
          How Care+ works.
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {CARE_STEPS.map((s) => (
            <div key={s.step} className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
              <div className="font-mono text-xs font-bold text-[#EA580C] mb-3">STEP {s.step}</div>
              <h3 className="text-lg font-bold text-slate-900">{s.title}</h3>
              <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.05] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Activity className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-slate-900">Residential Care+ AMC — ₹4,999 / year</div>
              <p className="text-xs text-slate-700 mt-0.5">
                4× quarterly panel cleaning · Annual electrical & thermal health check · OEM warranty filing · 48-hr priority support.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate("/contact?topic=care-plus")}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-bold text-black hover:bg-emerald-300 transition-colors cursor-pointer shrink-0"
          >
            Enroll My Roof <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* FAQs */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 mb-8">
          Care+ FAQs.
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-2">
          {CARE_FAQS.map((f, idx) => {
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
                  <p className="mt-3 text-xs sm:text-sm text-slate-700 leading-relaxed">{f.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
