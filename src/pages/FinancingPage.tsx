import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/ui/header-3";
import { calcPMSuryaSubsidy } from "@/lib/pm-surya-subsidy";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  IndianRupee,
  Landmark,
  Wallet,
} from "lucide-react";

const FINANCING_FAQS = [
  {
    q: "How do I qualify for the 7% JanSamarth / SBI Surya Ghar loan?",
    a: "Indian homeowners installing residential rooftop solar up to 3 kWp can apply online via the JanSamarth portal for collateral-free loans up to ₹2 Lakh at ~7% p.a. with up to 10-year tenure.",
  },
  {
    q: "When is the ₹78,000 PM Surya Ghar subsidy credited?",
    a: "Once your DISCOM commissions the net-meter and the EPC uploads the commissioning report on the National Portal, the subsidy is transferred directly to your bank account (DBT) in ~30 days.",
  },
  {
    q: "Is Pay-in-Full or a 7% Solar Loan better?",
    a: "Pay-in-Full gives the highest 25-year lifetime savings (zero interest). A 7% ₹0-down loan preserves your cash while your monthly electricity bill savings typically cover the EMI from Day 1.",
  },
  {
    q: "Are there any hidden dealer commissions or platform fees?",
    a: "Never. Your quote breaks down exact equipment cost, turnkey installation, GST, and PM Surya Ghar subsidy transparently before you place an order.",
  },
];

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function calcMonthlyEmi(principal: number, annualRatePct: number, years: number): number {
  if (principal <= 0) return 0;
  const r = annualRatePct / 12 / 100;
  const n = years * 12;
  return (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
}

export default function FinancingPage() {
  const navigate = useNavigate();
  const [kwp, setKwp] = useState(5);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    document.title = "Solar Plans, Subsidies & 7% Loans | SolarScan AI";
  }, []);

  const costPerKw = kwp <= 3 ? 60000 : kwp <= 6 ? 56000 : 52000;
  const grossCost = kwp * costPerKw;
  const subsidy = calcPMSuryaSubsidy(kwp);
  const netCost = Math.max(0, grossCost - subsidy);
  const monthlySavings = Math.round(kwp * 122 * 8.2); // ~122 kWh/kWp/mo @ ₹8.2/kWh
  const emi10Yr = calcMonthlyEmi(netCost, 7.0, 10);
  const paybackYrs = (netCost / (monthlySavings * 12)).toFixed(1);

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-slate-900 antialiased overflow-x-clip">
      <Header />

      {/* Hero */}
      <section className="relative pt-28 pb-20 px-6 border-b border-white/[0.07]">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 50% 0%, rgba(10,26,61,0.7) 0%, transparent 65%)",
          }}
        />
        <div className="relative mx-auto max-w-5xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300 mb-5">
            <IndianRupee className="h-3.5 w-3.5" /> PM Surya Ghar + 7% Solar Loans
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.08] text-balance">
            Solar has never been <span className="text-[#FF6600]">more accessible.</span>
          </h1>
          <p className="mt-5 mx-auto max-w-2xl text-sm sm:text-lg text-slate-700 leading-relaxed text-balance">
            Compare ₹0-Down 7% JanSamarth solar loans vs Pay-in-Full cash pricing on your exact system size — with up to ₹78,000 national subsidy auto-applied.
          </p>
        </div>
      </section>

      {/* Interactive India Subsidy & Payment Comparison */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <div className="rounded-2xl border border-white/12 bg-white shadow-sm p-6 sm:p-8 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#EA580C]">
                Live Subsidy & EMI Estimator
              </p>
              <h2 className="text-2xl font-bold text-slate-900 mt-1">
                System Size: <span className="font-mono text-[#EA580C]">{kwp} kWp</span>
              </h2>
            </div>
            <div className="flex items-center gap-4 font-mono text-xs">
              <span className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-emerald-300 font-bold">
                PM Surya Ghar DBT: −{inr(subsidy)}
              </span>
              <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-slate-800">
                Est. Savings: {inr(monthlySavings)}/mo
              </span>
            </div>
          </div>

          <label htmlFor="kwp-slider" className="sr-only">
            Select rooftop system size in kWp
          </label>
          <input
            id="kwp-slider"
            type="range"
            min={1}
            max={10}
            step={1}
            value={kwp}
            onChange={(e) => setKwp(Number(e.target.value))}
            className="w-full accent-[#FF6600] cursor-pointer"
          />
          <div className="mt-2 flex justify-between font-mono text-[11px] text-slate-500">
            <span>1 kWp</span>
            <span>3 kWp (Max ₹78k DBT)</span>
            <span>5 kWp</span>
            <span>10 kWp</span>
          </div>
        </div>

        {/* Two Ways to Pay */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Option 1: ₹0 Down 7% Solar Loan */}
          <div className="rounded-2xl border-2 border-[#FF6600]/60 bg-gradient-to-br from-[#FF6600]/12 via-[#0B0B0F] to-[#08080B] p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#EA580C]">
                  <Landmark className="h-4 w-4" /> ₹0 Down 7% Solar Loan
                </span>
                <span className="rounded-full bg-[#FF6600] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
                  Cash-Flow Positive
                </span>
              </div>
              <div className="font-mono text-4xl font-extrabold text-slate-900">
                {inr(emi10Yr)}
                <span className="text-sm font-normal text-slate-600"> / month (10 yr @ 7%)</span>
              </div>
              <p className="mt-2 text-xs text-emerald-300 font-mono">
                Net monthly cashflow: +{inr(Math.max(0, monthlySavings - emi10Yr))}/mo from Day 1
              </p>

              <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-slate-800">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ₹0 down payment · Collateral-free via JanSamarth / SBI
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  Full {inr(subsidy)} PM Surya Ghar subsidy credited to reduce principal
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  100% system ownership & zero prepayment penalty
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="mt-7 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FF6600] text-xs font-bold text-white hover:bg-[#ff7a1a] transition-colors cursor-pointer"
            >
              Lock ₹0-Down Quote on My Roof <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Option 2: Pay in Full */}
          <div className="rounded-2xl border border-white/12 bg-white shadow-sm p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-slate-700">
                  <Wallet className="h-4 w-4 text-emerald-600" /> Pay in Full (Cash / UPI)
                </span>
                <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-slate-800">
                  Max 25-Yr ROI
                </span>
              </div>
              <div className="font-mono text-4xl font-extrabold text-slate-900">
                {inr(netCost)}
                <span className="text-sm font-normal text-slate-600"> net after subsidy</span>
              </div>
              <p className="mt-2 text-xs text-slate-600 font-mono">
                Gross {inr(grossCost)} − {inr(subsidy)} DBT · Simple payback {paybackYrs} yrs
              </p>

              <ul className="mt-6 space-y-2.5 text-xs sm:text-sm text-slate-800">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  Zero interest · Highest 25-year cumulative returns
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  Milestone-based payments (survey → delivery → commissioning)
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  Same 30-year panel & 5-year workmanship coverage
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => navigate("/map")}
              className="mt-7 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100/80 text-xs font-bold text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Calculate Exact Cash ROI <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 mb-8">
          Plans & pricing, explained simply.
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-2">
          {FINANCING_FAQS.map((f, idx) => {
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
