import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BatteryCharging,
  Building2,
  Car,
  Landmark,
  MapPin,
  Plus,
  Sun,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { Header } from "@/components/ui/header-3";
import {
  STATE_SUBSIDY_RULES,
  calcCombinedSubsidy,
} from "@/lib/state-subsidies";
import {
  EV_PROFILES,
  calcEvChargingImpact,
  type EvProfileId,
} from "@/lib/ev-charging";

export interface PortfolioProperty {
  id: string;
  name: string;
  city: string;
  stateCode: string;
  kwp: number;
  tariffInr: number;
  batteryKwh: 0 | 5 | 10;
  evProfile: EvProfileId;
}

const STORAGE_KEY = "sunpower-portfolio-v1";

const DEFAULT_PROPERTIES: PortfolioProperty[] = [
  {
    id: "prop-pune",
    name: "Koregaon Park Villa",
    city: "Pune",
    stateCode: "MH",
    kwp: 5.5,
    tariffInr: 9.2,
    batteryKwh: 5,
    evProfile: "4w",
  },
  {
    id: "prop-lucknow",
    name: "Gomti Nagar Residence",
    city: "Lucknow",
    stateCode: "UP",
    kwp: 3.0,
    tariffInr: 7.5,
    batteryKwh: 0,
    evProfile: "2w",
  },
  {
    id: "prop-dehradun",
    name: "Rajpur Road Duplex",
    city: "Dehradun",
    stateCode: "UK",
    kwp: 4.0,
    tariffInr: 7.8,
    batteryKwh: 5,
    evProfile: "none",
  },
];

function computePropertyMetrics(prop: PortfolioProperty) {
  const ratePerKw = prop.kwp <= 3 ? 62000 : prop.kwp <= 6 ? 56000 : 52000;
  const batteryCost = prop.batteryKwh === 5 ? 135000 : prop.batteryKwh === 10 ? 255000 : 0;
  const grossInr = Math.round(prop.kwp * ratePerKw) + batteryCost;
  const subsidy = calcCombinedSubsidy(prop.kwp, prop.stateCode);
  const netInr = Math.max(0, grossInr - subsidy.totalSubsidyInr);
  const annualKwh = Math.round(prop.kwp * 1460);
  const ev = calcEvChargingImpact(prop.evProfile);
  const annualSavingsInr = Math.round(annualKwh * prop.tariffInr) + ev.annualFuelSavingsInr;
  const paybackYrs = annualSavingsInr > 0 ? Math.round((netInr / annualSavingsInr) * 10) / 10 : 0;

  return {
    grossInr,
    subsidy,
    netInr,
    annualKwh,
    ev,
    annualSavingsInr,
    paybackYrs,
  };
}

export default function PortfolioPage() {
  const [properties, setProperties] = useState<PortfolioProperty[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback to defaults
    }
    return DEFAULT_PROPERTIES;
  });

  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [stateCode, setStateCode] = useState("UP");
  const [kwp, setKwp] = useState("5");
  const [batteryKwh, setBatteryKwh] = useState<0 | 5 | 10>(0);
  const [evProfile, setEvProfile] = useState<EvProfileId>("none");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(properties));
    } catch {
      // ignore storage quota errors
    }
  }, [properties]);

  const enriched = useMemo(
    () => properties.map((p) => ({ prop: p, metrics: computePropertyMetrics(p) })),
    [properties]
  );

  const totals = useMemo(() => {
    return enriched.reduce(
      (acc, item) => ({
        kwp: Math.round((acc.kwp + item.prop.kwp) * 10) / 10,
        annualKwh: acc.annualKwh + item.metrics.annualKwh,
        subsidyInr: acc.subsidyInr + item.metrics.subsidy.totalSubsidyInr,
        netInr: acc.netInr + item.metrics.netInr,
        annualSavingsInr: acc.annualSavingsInr + item.metrics.annualSavingsInr,
      }),
      { kwp: 0, annualKwh: 0, subsidyInr: 0, netInr: 0, annualSavingsInr: 0 }
    );
  }, [enriched]);

  const handleAddProperty = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const parsedKw = parseFloat(kwp);
    if (name.trim().length < 2) {
      setErrorMsg("Enter a property name.");
      return;
    }
    if (!Number.isFinite(parsedKw) || parsedKw < 1 || parsedKw > 50) {
      setErrorMsg("System size must be between 1 and 50 kWp.");
      return;
    }

    const next: PortfolioProperty = {
      id: `prop-${Date.now()}`,
      name: name.trim(),
      city: city.trim() || "India",
      stateCode,
      kwp: Math.round(parsedKw * 10) / 10,
      tariffInr: 8.5,
      batteryKwh,
      evProfile,
    };
    setProperties((prev) => [...prev, next]);
    setName("");
    setCity("");
    setKwp("5");
    setBatteryKwh(0);
    setEvProfile("none");
    setShowAdd(false);
  };

  const handleRemove = (id: string) => {
    setProperties((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-slate-900 antialiased overflow-x-clip">
      <Header />

      <main className="mx-auto max-w-6xl px-5 sm:px-8 pt-28 pb-20">
        {/* Hero */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-200">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF6600]/35 bg-[#FF6600]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#EA580C] mb-4">
              <Building2 className="w-3.5 h-3.5" /> Multi-Property Solar Portfolio
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900">
              Manage every rooftop in one view.
            </h1>
            <p className="mt-3 max-w-2xl text-sm sm:text-base text-slate-600">
              Compare PM Surya Ghar + state top-up subsidies, LiFePO4 backup, and EV charging ROI across your homes, rental properties, or society roofs.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-2 rounded-full bg-[#FF6600] px-5 py-3 text-sm font-bold text-white hover:bg-[#FF7A1F] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Property
            </button>
            <Link
              to="/map"
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-900 hover:border-slate-300 transition-colors"
            >
              Scan New Roof <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Aggregate Portfolio KPIs */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-5 gap-3.5">
          {[
            {
              label: "Total Capacity",
              value: `${totals.kwp.toFixed(1)} kWp`,
              sub: `${properties.length} properties`,
              accent: "text-slate-900",
            },
            {
              label: "Annual Generation",
              value: `${totals.annualKwh.toLocaleString("en-IN")} kWh`,
              sub: "Estimated clean yield",
              accent: "text-slate-900",
            },
            {
              label: "Combined Subsidies",
              value: `₹${totals.subsidyInr.toLocaleString("en-IN")}`,
              sub: "Central + State top-ups",
              accent: "text-emerald-600",
            },
            {
              label: "Net Investment",
              value: `₹${totals.netInr.toLocaleString("en-IN")}`,
              sub: "After all subsidies",
              accent: "text-slate-900",
            },
            {
              label: "Annual Savings",
              value: `₹${totals.annualSavingsInr.toLocaleString("en-IN")}`,
              sub: "Bill + EV petrol saved",
              accent: "text-[#EA580C]",
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4"
            >
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                {kpi.label}
              </div>
              <div className={`mt-1.5 text-xl sm:text-2xl font-extrabold tabular-nums ${kpi.accent}`}>
                {kpi.value}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">{kpi.sub}</div>
            </div>
          ))}
        </div>

        {/* Add Property Drawer */}
        {showAdd && (
          <form
            onSubmit={handleAddProperty}
            noValidate
            className="mt-6 rounded-3xl border border-[#FF6600]/40 bg-white shadow-sm p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end"
          >
            <div className="lg:col-span-2">
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-600 mb-1.5">
                Property Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Indiranagar Home"
                aria-label="Property Name"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#FF6600] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-600 mb-1.5">
                City
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Bengaluru"
                aria-label="City"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#FF6600] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-600 mb-1.5">
                State
              </label>
              <select
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
                aria-label="Property State"
                className="w-full rounded-xl border border-slate-200 bg-white shadow-sm px-3 py-2.5 text-sm text-slate-900 focus:border-[#FF6600] focus:outline-none"
              >
                {STATE_SUBSIDY_RULES.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.stateName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-600 mb-1.5">
                Size (kWp)
              </label>
              <input
                type="number"
                step="0.5"
                min="1"
                max="50"
                value={kwp}
                onChange={(e) => setKwp(e.target.value)}
                aria-label="System Size kWp"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#FF6600] focus:outline-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#FF6600] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#FF7A1F] cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-3 items-center pt-1">
              <span className="text-xs font-mono text-slate-500">Battery:</span>
              {([0, 5, 10] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBatteryKwh(b)}
                  className={`rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${
                    batteryKwh === b
                      ? "border-[#FF6600] bg-orange-50 text-slate-900"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  {b === 0 ? "None" : `${b} kWh`}
                </button>
              ))}
            </div>

            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-2 items-center pt-1">
              <span className="text-xs font-mono text-slate-500">EV:</span>
              {EV_PROFILES.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setEvProfile(ev.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${
                    evProfile === ev.id
                      ? "border-[#FF6600] bg-orange-50 text-slate-900"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  {ev.label}
                </button>
              ))}
            </div>

            {errorMsg && (
              <p role="alert" className="sm:col-span-2 lg:col-span-6 text-xs font-medium text-red-600">
                {errorMsg}
              </p>
            )}
          </form>
        )}

        {/* Property Cards */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {enriched.map(({ prop, metrics }) => (
            <article
              key={prop.id}
              className="rounded-3xl border border-slate-200 bg-white shadow-sm p-6 flex flex-col justify-between gap-5 hover:border-slate-300 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{prop.name}</h2>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <MapPin className="w-3.5 h-3.5 text-[#FF6600]" />
                      <span>
                        {prop.city}, {metrics.subsidy.stateName}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(prop.id)}
                    aria-label={`Remove ${prop.name}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100/80 hover:text-red-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Spec Badges */}
                <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-900">
                    <Sun className="w-3 h-3 text-[#FF6600]" /> {prop.kwp.toFixed(1)} kWp
                  </span>
                  {prop.batteryKwh > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-900">
                      <BatteryCharging className="w-3 h-3 text-emerald-600" /> {prop.batteryKwh} kWh
                    </span>
                  )}
                  {prop.evProfile !== "none" && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-[#FF6600]/30 bg-[#FF6600]/10 px-2.5 py-1 text-[#EA580C]">
                      <Car className="w-3 h-3" /> {metrics.ev.profile.label}
                    </span>
                  )}
                </div>

                {/* Financials */}
                <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-xs">
                  <div className="flex justify-between text-slate-700">
                    <span className="flex items-center gap-1.5">
                      <Landmark className="w-3.5 h-3.5 text-emerald-600" /> Subsidy ({metrics.subsidy.stateCode})
                    </span>
                    <span className="font-mono font-semibold text-emerald-600 tabular-nums">
                      -₹{metrics.subsidy.totalSubsidyInr.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-700">
                    <span>Net Cost</span>
                    <span className="font-mono text-slate-900 tabular-nums">
                      ₹{metrics.netInr.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-700">
                    <span className="flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-[#EA580C]" /> Annual Savings
                    </span>
                    <span className="font-mono font-bold text-[#EA580C] tabular-nums">
                      ₹{metrics.annualSavingsInr.toLocaleString("en-IN")}/yr
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Estimated Payback</span>
                    <span className="font-mono tabular-nums">~{metrics.paybackYrs} yrs</span>
                  </div>
                </div>
              </div>

              <Link
                to="/get-started"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-900 hover:border-[#FF6600] hover:text-[#EA580C] transition-colors"
              >
                Lock Installer Quote <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
