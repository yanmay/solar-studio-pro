import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/ui/header-3";
import { ArrowRight, CheckCircle2, Compass, ShieldCheck, XCircle } from "lucide-react";

const COMPARISON_ROWS = [
  {
    aspect: "Pricing Transparency",
    legacy: "Hidden until 2–3 home sales visits; 20–30% broker commission baked in.",
    ours: "Published live in 60 seconds with gross cost, PM Surya Ghar DBT, and net ₹/W.",
  },
  {
    aspect: "Engineering Accuracy",
    legacy: "Back-of-envelope Excel sheet with flat assumptions and ignored shading.",
    ours: "NASA POWER satellite irradiance, traced roof polygon, temperature & wind derating.",
  },
  {
    aspect: "Installer Selection",
    legacy: "Whoever knocked on your door first — zero independent vetting.",
    ours: "Neutral matching to MNRE-empanelled, GSTIN-verified local EPCs with 4.5★+ ratings.",
  },
  {
    aspect: "Timeline to Quote",
    legacy: "7–21 days of follow-up calls and opaque PDF revisions.",
    ours: "60 seconds online + downloadable 8-page bankable feasibility report.",
  },
];

export default function AboutPage() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "About the Homeowner Solar Marketplace | SolarScan AI";
  }, []);

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-slate-900 antialiased overflow-x-clip">
      <Header />

      {/* Hero */}
      <section className="relative pt-28 pb-20 px-6 border-b border-white/[0.07]">
        <div className="mx-auto max-w-5xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FF6600]/35 bg-[#FF6600]/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#EA580C] mb-5">
            <Compass className="h-3.5 w-3.5" /> India's Neutral Rooftop Solar Marketplace
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.08] text-balance">
            Traditional solar takes weeks. <span className="text-[#FF6600]">We take 60 seconds.</span>
          </h1>
          <p className="mt-5 mx-auto max-w-2xl text-sm sm:text-lg text-slate-700 leading-relaxed text-balance">
            Same Tier-1 ALMM panels. Same 30-year warranties. Radically transparent online pricing — because we are the neutral technology platform, not a commission-driven dealer.
          </p>
        </div>
      </section>

      {/* Legacy vs Marketplace Table */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <div className="mb-10">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#EA580C] mb-2">
            Why Solar Had to Move Online
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Legacy EPC sales vs. Direct Marketplace.
          </h2>
        </div>

        <div className="space-y-4">
          {COMPARISON_ROWS.map((row) => (
            <div
              key={row.aspect}
              className="grid grid-cols-1 md:grid-cols-12 gap-4 rounded-2xl border border-slate-200 bg-white shadow-sm p-5 items-center"
            >
              <div className="md:col-span-3 font-mono text-xs font-bold uppercase tracking-wider text-slate-800">
                {row.aspect}
              </div>
              <div className="md:col-span-4 flex items-start gap-2 text-xs sm:text-sm text-slate-600">
                <XCircle className="h-4 w-4 text-red-400/80 shrink-0 mt-0.5" />
                <span>{row.legacy}</span>
              </div>
              <div className="md:col-span-5 flex items-start gap-2 text-xs sm:text-sm text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{row.ours}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#0A1A3D] py-16 px-6 text-center">
        <div className="mx-auto max-w-3xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-emerald-300 mb-3">
            <ShieldCheck className="h-4 w-4" /> Free for homeowners · Zero sales pressure
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
            Ready to go solar the transparent way?
          </h2>
          <button
            type="button"
            onClick={() => navigate("/get-started")}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#FF6600] px-7 py-3.5 text-sm font-bold text-black hover:bg-[#ff7a1a] transition-colors cursor-pointer"
          >
            Design My System Now <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
