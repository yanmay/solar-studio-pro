import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/ui/header-3";
import { ArrowRight, BookOpen, Search } from "lucide-react";

const GUIDES = [
  {
    category: "Subsidy",
    title: "PM Surya Ghar Muft Bijli Yojana: Complete ₹78,000 DBT Checklist (2026)",
    summary: "Exact slab tiers (₹30k / ₹60k / ₹78k), ALMM panel verification, National Portal registration, and bank DBT timelines.",
    readTime: "4 min read",
    to: "/policy-tracker",
  },
  {
    category: "Buyer's Guide",
    title: "What to Check Before Signing Any Indian Solar Quote",
    summary: "Spot hidden dealer markups, verify TOPCon vs older Poly panels, confirm elevated RCC anchoring, and check inverter warranties.",
    readTime: "5 min read",
    to: "/products/solar-panels",
  },
  {
    category: "Financing",
    title: "7% SBI Surya Ghar Loan vs. Cash: Which Wins Over 25 Years?",
    summary: "Side-by-side cashflow comparison showing how ₹0-down JanSamarth loans turn cash-flow positive from Month 1.",
    readTime: "4 min read",
    to: "/financing",
  },
  {
    category: "State Costs",
    title: "Rooftop Solar Costs & Tariffs: Maharashtra, Karnataka, Gujarat & Delhi NCR",
    summary: "State-by-state ₹/kW turnkey benchmarks, MSEDCL / BESCOM / BSES net-metering rules, and typical 3–5 kWp payback.",
    readTime: "6 min read",
    to: "/market-insights",
  },
  {
    category: "Storage",
    title: "Solar + LiFePO4 Battery vs. Lead-Acid Inverter & Diesel Generator",
    summary: "10-year total cost of ownership, 10ms UPS switchover for ACs, and Time-of-Day evening tariff savings.",
    readTime: "5 min read",
    to: "/products/batteries",
  },
  {
    category: "Maintenance",
    title: "Solar Panel Cleaning, Shading & Orphaned System Rescue Guide",
    summary: "Why uncleaned rooftops lose up to 22% yield in dry summers and how quarterly diagnostics protect your 25-year ROI.",
    readTime: "3 min read",
    to: "/care-plus",
  },
];

export default function EducationPage() {
  const [query, setQuery] = useState("");

  useEffect(() => {
    document.title = "Solar Education Hub & Guides | SolarScan AI";
  }, []);

  const filtered = GUIDES.filter((g) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      g.title.toLowerCase().includes(q) ||
      g.summary.toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-slate-900 antialiased overflow-x-clip">
      <Header />

      {/* Hero + Live Search */}
      <section className="pt-28 pb-16 px-6 border-b border-white/[0.07]">
        <div className="mx-auto max-w-4xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FF6600]/35 bg-[#FF6600]/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#EA580C] mb-5">
            <BookOpen className="h-3.5 w-3.5" /> Homeowner Knowledge Base
          </span>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1]">
            Solar Guides &amp; <span className="text-[#FF6600]">Resources</span>
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-700 max-w-xl mx-auto">
            Plain-English guides on PM Surya Ghar subsidies, DISCOM net-metering, ALMM hardware, and solar financing — written for homeowners, not salespeople.
          </p>

          <div className="mt-8 mx-auto max-w-lg relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="education-search" className="sr-only">
              Search solar topics
            </label>
            <input
              id="education-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search topics (e.g. subsidy, battery, loan, Maharashtra)…"
              className="w-full rounded-xl border border-slate-200 bg-white shadow-sm pl-11 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#FF6600] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Guides Grid */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-10 text-center text-sm text-slate-600">
            No guides match "{query}". Try searching for "subsidy", "battery", or "loan".
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((g) => (
              <Link
                key={g.title}
                to={g.to}
                className="group rounded-2xl border border-slate-200 bg-white shadow-sm p-6 flex flex-col justify-between hover:border-[#FF6600]/50 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider mb-3">
                    <span className="rounded-full bg-[#FF6600]/15 px-2.5 py-0.5 font-bold text-[#EA580C]">
                      {g.category}
                    </span>
                    <span className="text-slate-500">{g.readTime}</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 group-hover:text-[#EA580C] transition-colors leading-snug">
                    {g.title}
                  </h2>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {g.summary}
                  </p>
                </div>
                <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 group-hover:text-[#EA580C] pt-4 border-t border-slate-200">
                  Read guide <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
