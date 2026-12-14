import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Header } from "@/components/ui/header-3";

const CLAUSES = [
  {
    title: "1. Neutral Marketplace Role",
    body: "SolarScan AI operates an online rooftop solar design, financial estimation, and vetted local installer matching platform. Physical engineering surveys, DISCOM net-metering applications, and rooftop installations are executed by independent MNRE-empanelled EPC partners.",
  },
  {
    title: "2. Satellite & Financial Estimates",
    body: "Annual kWh yield, 25-year cashflow, and PM Surya Ghar subsidy projections are modeled from NASA POWER irradiance, traced rooftop polygons, and published state DISCOM tariffs. Final site-verified system output is confirmed during the on-site EPC engineering survey.",
  },
  {
    title: "3. User-Directed Installer Sharing (DPDP Compliance)",
    body: "We never sell your phone number to spam call centers. Your contact and rooftop specifications are shared only when you explicitly request quotes, place an order, or enroll in Care+, strictly with verified local installers serving your city.",
  },
  {
    title: "4. Report Unlocks & Booking Deposits",
    body: "Digital feasibility report purchases grant instant access to the 8-page bankable PDF and interactive financial tables. Any future installation booking deposit is transparently itemized prior to checkout.",
  },
];

export default function TermsPage() {
  useEffect(() => {
    document.title = "User Agreement & Terms | SolarScan AI";
  }, []);

  return (
    <div className="min-h-[100dvh] bg-[#050505] text-white antialiased overflow-x-clip">
      <Header />

      <main className="mx-auto max-w-3xl px-6 pt-28 pb-20">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#FF8B3D] mb-2">
          Legal &amp; Marketplace Terms
        </p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-4">
          User Agreement
        </h1>
        <p className="text-sm text-white/65 mb-10">
          Effective Date: December 2026 · Governs use of the SolarScan AI rooftop solar marketplace and estimation tools.
        </p>

        <div className="space-y-6">
          {CLAUSES.map((c) => (
            <section
              key={c.title}
              className="rounded-2xl border border-white/10 bg-[#0B0B0F] p-6"
            >
              <h2 className="text-lg font-bold text-white mb-2">{c.title}</h2>
              <p className="text-sm text-white/70 leading-relaxed">{c.body}</p>
            </section>
          ))}
        </div>

        <div className="mt-10 text-xs text-white/60">
          Questions about these terms?{" "}
          <Link to="/contact" className="text-[#FF8B3D] underline hover:text-white">
            Contact our team
          </Link>{" "}
          or review our{" "}
          <Link to="/privacy" className="text-[#FF8B3D] underline hover:text-white">
            Privacy Policy
          </Link>
          .
        </div>
      </main>
    </div>
  );
}
