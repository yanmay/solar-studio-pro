import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/ui/header-3";
import {
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  ChevronDown,
  Clock,
  CloudLightning,
  ShieldCheck,
  Zap,
} from "lucide-react";

const BATTERY_TIERS = [
  {
    id: "5kwh",
    kwh: 5.12,
    label: "5 kWh Essential",
    priceInr: 135000,
    loads: "Fans, LED lights, Wi-Fi router, TV, 1 Refrigerator, 2 Laptops",
    backupHours: "8–12 hrs",
    bestFor: "2–3 BHK flats & homes with frequent 2–4 hr outages",
  },
  {
    id: "10kwh",
    kwh: 10.24,
    label: "10 kWh Whole-Home",
    priceInr: 255000,
    loads: "All essentials + 1.5 Ton Inverter AC + water pump + home office",
    backupHours: "12–18 hrs",
    bestFor: "Independent villas & Tier-2/3 cities with overnight outages",
    recommended: true,
  },
  {
    id: "15kwh",
    kwh: 15.36,
    label: "15 kWh Off-Grid Ready",
    priceInr: 365000,
    loads: "2 Inverter ACs, induction cooktop, EV slow-charge top-up & full home",
    backupHours: "20–28 hrs",
    bestFor: "Large bungalows, farmhouses & zero-grid-dependence goals",
  },
];

const BATTERY_FAQS = [
  {
    q: "Why LiFePO4 (LFP) instead of traditional lead-acid inverter batteries?",
    a: "LFP lithium packs last 6,000+ cycles (12–15 years), charge 3x faster from rooftop solar, require zero distilled water top-ups, emit no fumes, and deliver 95% round-trip efficiency.",
  },
  {
    q: "I already have on-grid solar — can I add a battery without changing panels?",
    a: "Yes. An AC-coupled hybrid battery or hybrid inverter retrofit connects alongside your existing solar array so you keep your panels and DISCOM net-metering intact.",
  },
  {
    q: "How fast does backup kick in when the grid fails?",
    a: "Under 10 milliseconds (UPS-grade switchover) — desktop PCs, Wi-Fi routers, and smart appliances stay online without rebooting.",
  },
  {
    q: "Does a battery help lower my electricity bill even without power cuts?",
    a: "Yes. Under Time-of-Day (ToD) tariffs in Maharashtra, Karnataka, and Delhi, storing cheap daytime solar and discharging during peak evening tariff hours maximizes self-consumption.",
  },
];

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export default function BatteriesPage() {
  const navigate = useNavigate();
  const [selectedTier, setSelectedTier] = useState("10kwh");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const active = BATTERY_TIERS.find((t) => t.id === selectedTier) || BATTERY_TIERS[1];

  useEffect(() => {
    document.title = "Home Battery Storage & Backup | SolarScan AI";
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
              "radial-gradient(ellipse at 50% 0%, rgba(16,185,129,0.14) 0%, transparent 60%)",
          }}
        />
        <div className="relative mx-auto max-w-5xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-400/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-300 mb-5">
            <BatteryCharging className="h-3.5 w-3.5" /> LiFePO4 Home Storage · 10-Yr Warranty
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.08] text-balance">
            Power your home, <span className="text-emerald-600">day and night.</span>
          </h1>
          <p className="mt-5 mx-auto max-w-2xl text-sm sm:text-lg text-slate-700 leading-relaxed text-balance">
            Store daytime sunshine for silent, zero-flicker outage backup and lower evening electricity bills — built for new solar systems or retrofits.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/map?focus=battery")}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-6 py-3.5 text-sm font-bold text-black hover:bg-emerald-300 active:scale-[0.98] transition-all cursor-pointer"
            >
              Size My Backup System <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-6 py-3.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Pair with Rooftop Solar
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Battery Tier Configurator */}
      <section id="configure" className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <div className="max-w-2xl mb-10">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-600 mb-2">
            Interactive Backup Sizer
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Choose your backup capacity.
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Compare 5 kWh, 10 kWh, and 15 kWh wall-mounted LiFePO4 modules with live runtime and transparent pricing.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {BATTERY_TIERS.map((tier) => {
            const isSelected = selectedTier === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setSelectedTier(tier.id)}
                aria-pressed={isSelected}
                className={`relative text-left rounded-2xl p-6 transition-all cursor-pointer ${
                  isSelected
                    ? "border-2 border-emerald-400 bg-emerald-400/[0.07] shadow-[0_16px_50px_rgba(16,185,129,0.12)]"
                    : "border border-slate-200 bg-white shadow-sm hover:border-slate-300"
                }`}
              >
                {tier.recommended && (
                  <span className="absolute -top-3 right-5 rounded-full bg-emerald-400 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-black">
                    Most Popular
                  </span>
                )}
                <div className="font-mono text-xs uppercase tracking-wider text-slate-600">
                  {tier.kwh} kWh LFP
                </div>
                <div className="mt-1 text-xl font-bold text-slate-900">{tier.label}</div>
                <div className="mt-3 font-mono text-2xl font-extrabold text-emerald-600">
                  {inr(tier.priceInr)}
                </div>
                <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-xs text-slate-700">
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <span>Typical Backup: <strong className="text-slate-900">{tier.backupHours}</strong></span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{tier.loads}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-600">
              Selected: {active.label} ({active.kwh} kWh)
            </div>
            <p className="mt-1 text-sm text-slate-700">{active.bestFor}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/map?focus=battery")}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF6600] px-6 py-3 text-xs font-bold text-white hover:bg-[#ff7a1a] transition-colors cursor-pointer shrink-0"
          >
            Add {active.kwh} kWh to My Roof Design <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* 3 Ways Batteries Save Money */}
      <section className="mx-auto max-w-6xl px-6 py-20 border-b border-white/[0.07]">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 mb-10">
          Batteries aren't just for outages.
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { icon: Zap, title: "Fill up when power is free", desc: "Capture excess midday rooftop solar instead of exporting at low feed-in rates." },
            { icon: CloudLightning, title: "Skip expensive peak hours", desc: "Automatically discharge during evening Time-of-Day peak slabs (6 PM – 10 PM)." },
            { icon: ShieldCheck, title: "Lower bills, every month", desc: "Push household solar self-consumption from ~40% up to 88% with zero noise or diesel." },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
                <Icon className="h-5 w-5 text-emerald-600 mb-4" />
                <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQs */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 mb-8">
          Battery backup, answered.
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-2">
          {BATTERY_FAQS.map((f, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={f.q} className="border-b border-slate-200 py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 hover:text-emerald-300 transition-colors cursor-pointer"
                >
                  <span>{f.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-600 transition-transform ${
                      isOpen ? "rotate-180 text-emerald-600" : ""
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
