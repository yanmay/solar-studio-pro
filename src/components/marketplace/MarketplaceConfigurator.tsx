import React, { useMemo, useState } from "react";
import {
  BatteryCharging,
  Car,
  CheckCircle2,
  CreditCard,
  Landmark,
  Lock,
  ShieldCheck,
  Sparkles,
  Sun,
  Wallet,
  Zap,
} from "lucide-react";
import {
  STATE_SUBSIDY_RULES,
  calcCombinedSubsidy,
  detectStateCode,
} from "@/lib/state-subsidies";
import {
  EV_PROFILES,
  calcEvChargingImpact,
  type EvProfileId,
} from "@/lib/ev-charging";

export type OffsetPct = 80 | 100 | 120;
export type BatteryKwh = 0 | 5 | 10;
export type PaymentShape = "loan" | "cash";

export interface MarketplaceConfiguratorProps {
  /** Base recommended system size in kWp (at 100% offset) */
  baseKw: number;
  /** Base annual generation in kWh (at 100% offset) */
  baseAnnualKwh: number;
  /** Electricity tariff in ₹/kWh */
  tariffInr: number;
  /** Location / city label for installer matching */
  locationLabel?: string;
  /** Optional scan ID for tracking */
  scanId?: string;
}

const BATTERY_OPTIONS: { kwh: BatteryKwh; label: string; sub: string; costInr: number }[] = [
  { kwh: 0, label: "No Battery", sub: "Grid-tied net metering", costInr: 0 },
  { kwh: 5, label: "5 kWh LiFePO4", sub: "~6 hrs backup · +₹1.35L", costInr: 135000 },
  { kwh: 10, label: "10 kWh LiFePO4", sub: "~12 hrs backup · +₹2.55L", costInr: 255000 },
];

const OFFSET_OPTIONS: { pct: OffsetPct; label: string; tag: string }[] = [
  { pct: 80, label: "80%", tag: "Budget Fit" },
  { pct: 100, label: "100%", tag: "Recommended" },
  { pct: 120, label: "120%", tag: "EV / Growth" },
];

/** Standard reducing-balance monthly EMI formula */
function calcMonthlyEmi(principal: number, annualRatePct: number, tenureYears: number): number {
  if (principal <= 0) return 0;
  const r = annualRatePct / 12 / 100;
  const n = tenureYears * 12;
  const factor = Math.pow(1 + r, n);
  return Math.round((principal * r * factor) / (factor - 1));
}

/** Realistic Indian turnkey benchmark ₹/kWp (Tier-1 ALMM + DISCOM net-metering) */
function estimateSolarGrossInr(kw: number): number {
  if (kw <= 0) return 0;
  const ratePerKw = kw <= 3 ? 62000 : kw <= 6 ? 56000 : 52000;
  return Math.round(kw * ratePerKw);
}

export const MarketplaceConfigurator: React.FC<MarketplaceConfiguratorProps> = ({
  baseKw,
  baseAnnualKwh,
  tariffInr,
  locationLabel = "Your City",
  scanId,
}) => {
  const safeBaseKw = Math.max(1, Number.isFinite(baseKw) && baseKw > 0 ? baseKw : 5);
  const safeBaseKwh =
    Number.isFinite(baseAnnualKwh) && baseAnnualKwh > 0 ? baseAnnualKwh : safeBaseKw * 1450;
  const safeTariff = Number.isFinite(tariffInr) && tariffInr > 0 ? tariffInr : 8.5;

  const [offsetPct, setOffsetPct] = useState<OffsetPct>(100);
  const [batteryKwh, setBatteryKwh] = useState<BatteryKwh>(0);
  const [paymentShape, setPaymentShape] = useState<PaymentShape>("loan");
  const [stateCode, setStateCode] = useState<string>(() =>
    detectStateCode(locationLabel)
  );
  const [evProfile, setEvProfile] = useState<EvProfileId>("none");

  // Lock-price & installer match drawer state
  const [orderOpen, setOrderOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [callbackWindow, setCallbackWindow] = useState("Morning (10 AM – 1 PM)");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lockedOrderId, setLockedOrderId] = useState<string | null>(null);

  const calc = useMemo(() => {
    const scale = offsetPct / 100;
    const ev = calcEvChargingImpact(evProfile);
    const configuredKw = Math.max(
      1,
      Math.round((safeBaseKw * scale + ev.extraKwRecommended) * 10) / 10
    );
    const panelCount = Math.max(2, Math.round((configuredKw * 1000) / 550));
    const annualKwh = Math.round(safeBaseKwh * scale + ev.annualEvKwh);
    const monthlyBillSavingsInr = Math.round((safeBaseKwh * scale * safeTariff) / 12);
    const monthlySavingsInr = monthlyBillSavingsInr + ev.monthlyFuelSavingsInr;

    const solarGrossInr = estimateSolarGrossInr(configuredKw);
    const batteryCostInr =
      BATTERY_OPTIONS.find((b) => b.kwh === batteryKwh)?.costInr ?? 0;
    const subsidy = calcCombinedSubsidy(configuredKw, stateCode);
    const subsidyInr = subsidy.totalSubsidyInr;
    const grossTotalInr = solarGrossInr + batteryCostInr;
    const netTotalInr = Math.max(0, grossTotalInr - subsidyInr);

    // 7% JanSamarth / SBI Solar Loan over 10 years on post-subsidy principal
    const monthlyEmiInr = calcMonthlyEmi(netTotalInr, 7.0, 10);
    const netMonthlyCashflowInr = monthlySavingsInr - monthlyEmiInr;
    const paybackYears =
      monthlySavingsInr > 0
        ? Math.round((netTotalInr / (monthlySavingsInr * 12)) * 10) / 10
        : 0;

    return {
      configuredKw,
      panelCount,
      annualKwh,
      monthlyBillSavingsInr,
      monthlySavingsInr,
      solarGrossInr,
      batteryCostInr,
      subsidy,
      subsidyInr,
      ev,
      grossTotalInr,
      netTotalInr,
      monthlyEmiInr,
      netMonthlyCashflowInr,
      paybackYears,
    };
  }, [offsetPct, batteryKwh, stateCode, evProfile, safeBaseKw, safeBaseKwh, safeTariff]);

  const handleLockPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (fullName.trim().length < 2) {
      setFormError("Please enter your full name.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(mobile.trim())) {
      setFormError("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    setSubmitting(true);
    const orderRef = `SPL-${Math.floor(100000 + Math.random() * 900000)}`;
    try {
      await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fullName.trim(),
          phone: mobile.trim(),
          city: locationLabel,
          scanId: scanId || orderRef,
          systemKw: calc.configuredKw,
          batteryKwh,
          evProfile,
          stateCode,
          paymentShape,
          offsetPct,
          netPriceInr: calc.netTotalInr,
          callbackWindow,
        }),
      }).catch(() => null);
      setLockedOrderId(orderRef);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Interactive Solar Marketplace Configurator"
      className="border border-[#17140f]/20 bg-[#fffdf8] shadow-[0_24px_50px_-30px_rgba(60,30,10,0.28)] sp-fade-up"
    >
      {/* Tessel 3-column dossier header strip */}
      <div className="hidden sm:grid grid-cols-3 border-b border-[#17140f]/12 bg-[#f5f1e8] px-6 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6d665a]">
        <span>01 / Direct configurator</span>
        <span className="text-center">02 / SolarScan Agent Desk</span>
        <span className="text-right">03 / Price locked 14 days</span>
      </div>

      <div className="p-5 sm:p-7">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#17140f]/12">
        <div>
          <span className="inline-flex items-center gap-1.5 border border-[#e5452b]/35 bg-[#e5452b]/10 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#c9341c] mb-2">
            <Sparkles className="w-3 h-3" /> Direct Marketplace Configurator
          </span>
          <h2 className="text-xl sm:text-2xl font-medium tracking-[-0.025em] text-[#17140f]">
            Customize your system &amp; lock direct pricing
          </h2>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#6d665a] font-mono">
          <ShieldCheck className="w-4 h-4 text-[#2a9a63] shrink-0" />
          <span>ALMM Tier-1 · Zero Salesman Markup</span>
        </div>
      </div>

      {/* Main 2-Column Configurator Grid */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Controls (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* 1. Energy Offset */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-700">
                <Sun className="w-3.5 h-3.5 text-[#FF6600]" /> 1. Bill Offset Target
              </span>
              <span className="text-xs font-mono text-emerald-600 tabular-nums">
                {calc.configuredKw.toFixed(1)} kWp · {calc.panelCount} × 550W Panels
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {OFFSET_OPTIONS.map((opt) => {
                const active = offsetPct === opt.pct;
                return (
                  <button
                    key={opt.pct}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setOffsetPct(opt.pct)}
                    className={`rounded-2xl border px-3 py-3 text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#FF6600] bg-orange-50 text-slate-900 shadow-[0_0_20px_rgba(255,102,0,0.18)]"
                        : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:text-slate-900"
                    }`}
                  >
                    <div className="text-base sm:text-lg font-extrabold tabular-nums">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{opt.tag}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Battery Backup */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-700">
                <BatteryCharging className="w-3.5 h-3.5 text-[#FF6600]" /> 2. LiFePO4 Battery Backup
              </span>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {batteryKwh === 0 ? "Grid-tied only" : `${batteryKwh} kWh hybrid`}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {BATTERY_OPTIONS.map((opt) => {
                const active = batteryKwh === opt.kwh;
                return (
                  <button
                    key={opt.kwh}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBatteryKwh(opt.kwh)}
                    className={`rounded-2xl border px-3.5 py-3 text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#FF6600] bg-orange-50 text-slate-900 shadow-[0_0_20px_rgba(255,102,0,0.18)]"
                        : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:text-slate-900"
                    }`}
                  >
                    <div className="text-sm font-bold">{opt.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{opt.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Payment Shape */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-700">
                <Wallet className="w-3.5 h-3.5 text-[#FF6600]" /> 3. Payment Shape
              </span>
              <span className="text-xs font-mono text-slate-500">
                PM Surya Ghar DBT auto-applied
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={paymentShape === "loan"}
                onClick={() => setPaymentShape("loan")}
                className={`rounded-2xl border px-4 py-3.5 text-left transition-all cursor-pointer flex items-start gap-3 ${
                  paymentShape === "loan"
                    ? "border-[#FF6600] bg-orange-50 text-slate-900 shadow-[0_0_20px_rgba(255,102,0,0.18)]"
                    : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                <CreditCard className="w-4 h-4 text-[#EA580C] mt-0.5 shrink-0" />
                <div>
                  <div className="text-sm font-bold">₹0 Down · 7% Loan</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    10-yr JanSamarth / SBI Solar Loan
                  </div>
                </div>
              </button>

              <button
                type="button"
                aria-pressed={paymentShape === "cash"}
                onClick={() => setPaymentShape("cash")}
                className={`rounded-2xl border px-4 py-3.5 text-left transition-all cursor-pointer flex items-start gap-3 ${
                  paymentShape === "cash"
                    ? "border-[#FF6600] bg-orange-50 text-slate-900 shadow-[0_0_20px_rgba(255,102,0,0.18)]"
                    : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                <Zap className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <div className="text-sm font-bold">Pay in Full</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Fastest payback (~{calc.paybackYears} yrs) · Zero interest
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* 4. EV Home Charging + State Subsidy Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-slate-200">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-slate-700">
                  <Car className="w-3.5 h-3.5 text-[#FF6600]" /> 4. EV Home Charging
                </span>
                {calc.ev.monthlyFuelSavingsInr > 0 && (
                  <span className="text-[11px] font-mono text-emerald-600 tabular-nums">
                    +₹{calc.ev.monthlyFuelSavingsInr.toLocaleString("en-IN")}/mo fuel saved
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {EV_PROFILES.map((ev) => {
                  const active = evProfile === ev.id;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setEvProfile(ev.id)}
                      className={`rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer ${
                        active
                          ? "border-[#FF6600] bg-orange-50 text-slate-900"
                          : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:text-slate-900"
                      }`}
                    >
                      <div className="text-xs font-bold">{ev.label}</div>
                      <div className="text-[10px] text-slate-500 truncate">{ev.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-slate-700">
                  <Landmark className="w-3.5 h-3.5 text-[#FF6600]" /> 5. State Subsidy
                </span>
                {calc.subsidy.stateTopUpInr > 0 && (
                  <span className="text-[11px] font-mono text-emerald-600 tabular-nums">
                    +₹{calc.subsidy.stateTopUpInr.toLocaleString("en-IN")} top-up
                  </span>
                )}
              </div>
              <select
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
                aria-label="Select state for solar subsidy"
                className="w-full rounded-xl border border-slate-200 bg-white shadow-sm px-3 py-2.5 text-xs text-slate-900 focus:border-[#FF6600] focus:outline-none"
              >
                {STATE_SUBSIDY_RULES.map((rule) => (
                  <option key={rule.code} value={rule.code}>
                    {rule.stateName}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-[11px] text-slate-500 leading-relaxed">
                {calc.subsidy.note}
              </p>
            </div>
          </div>
        </div>

        {/* Right Live Order Summary Card (5 cols) */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50 p-5 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-500 mb-1">
              <span>
                {paymentShape === "loan" ? "Estimated Monthly EMI" : "Net Turnkey Price"}
              </span>
              <span className="text-emerald-600">Price Locked 14 Days</span>
            </div>

            {paymentShape === "loan" ? (
              <div className="mt-1">
                <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                  ₹{calc.monthlyEmiInr.toLocaleString("en-IN")}
                  <span className="text-sm font-normal text-slate-500">/mo</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-700">
                  vs{" "}
                  <strong className="text-emerald-600 tabular-nums">
                    ₹{calc.monthlySavingsInr.toLocaleString("en-IN")}/mo
                  </strong>{" "}
                  bill savings{" "}
                  {calc.netMonthlyCashflowInr >= 0 ? (
                    <span className="text-emerald-600 font-semibold">
                      (+₹{calc.netMonthlyCashflowInr.toLocaleString("en-IN")}/mo net surplus)
                    </span>
                  ) : (
                    <span className="text-slate-600">
                      (₹{Math.abs(calc.netMonthlyCashflowInr).toLocaleString("en-IN")}/mo net outlay)
                    </span>
                  )}
                </p>
              </div>
            ) : (
              <div className="mt-1">
                <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                  ₹{calc.netTotalInr.toLocaleString("en-IN")}
                </div>
                <p className="mt-1.5 text-xs text-slate-700">
                  After ₹{calc.subsidyInr.toLocaleString("en-IN")} PM Surya Ghar DBT · Payback in{" "}
                  <strong className="text-emerald-600 tabular-nums">
                    ~{calc.paybackYears} yrs
                  </strong>
                </p>
              </div>
            )}

            {/* Line-item breakdown */}
            <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-xs">
              <div className="flex justify-between text-slate-700">
                <span>
                  {calc.configuredKw.toFixed(1)} kWp Solar ({calc.panelCount} panels)
                </span>
                <span className="font-mono tabular-nums">
                  ₹{calc.solarGrossInr.toLocaleString("en-IN")}
                </span>
              </div>
              {calc.batteryCostInr > 0 && (
                <div className="flex justify-between text-slate-700">
                  <span>{batteryKwh} kWh LiFePO4 Backup</span>
                  <span className="font-mono tabular-nums">
                    ₹{calc.batteryCostInr.toLocaleString("en-IN")}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-emerald-600">
                <span>PM Surya Ghar DBT Subsidy</span>
                <span className="font-mono tabular-nums">
                  -₹{calc.subsidy.centralSubsidyInr.toLocaleString("en-IN")}
                </span>
              </div>
              {calc.subsidy.stateTopUpInr > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>{calc.subsidy.stateName} State Top-Up</span>
                  <span className="font-mono tabular-nums">
                    -₹{calc.subsidy.stateTopUpInr.toLocaleString("en-IN")}
                  </span>
                </div>
              )}
              {calc.ev.annualFuelSavingsInr > 0 && (
                <div className="flex justify-between text-[#EA580C]">
                  <span>EV Solar Charging Fuel Saved</span>
                  <span className="font-mono tabular-nums">
                    ₹{calc.ev.annualFuelSavingsInr.toLocaleString("en-IN")}/yr
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
                <span>Net Turnkey Total</span>
                <span className="font-mono tabular-nums">
                  ₹{calc.netTotalInr.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>

          {/* Primary CTA or Inline Lock-Price Form */}
          {lockedOrderId ? (
            <div
              role="status"
              className="rounded-2xl border border-[#2BD4A0]/40 bg-[#2BD4A0]/10 p-4 text-left space-y-2"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-600">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Price Locked · Ref {lockedOrderId}</span>
              </div>
              <p className="text-xs text-slate-800 leading-relaxed">
                Your <strong>{calc.configuredKw.toFixed(1)} kWp</strong>{" "}
                {batteryKwh > 0 ? `+ ${batteryKwh} kWh battery ` : ""}configuration (₹
                {calc.netTotalInr.toLocaleString("en-IN")} net) is reserved for 14 days. An
                MNRE-empanelled EPC serving <strong>{locationLabel}</strong> will reach out during{" "}
                <strong>{callbackWindow}</strong>.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLockedOrderId(null);
                  setOrderOpen(false);
                }}
                className="text-[11px] font-mono underline text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                Adjust configuration
              </button>
            </div>
          ) : orderOpen ? (
            <form onSubmit={handleLockPrice} noValidate className="space-y-3 border-t border-slate-200 pt-4">
              <div className="text-xs font-semibold text-slate-900">
                Lock ₹{calc.netTotalInr.toLocaleString("en-IN")} &amp; match MNRE installer
              </div>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                aria-label="Full name"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#FF6600] focus:outline-none"
              />
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                placeholder="10-digit Indian mobile number"
                aria-label="10-digit Indian mobile number"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#FF6600] focus:outline-none"
              />
              <select
                value={callbackWindow}
                onChange={(e) => setCallbackWindow(e.target.value)}
                aria-label="Preferred callback window"
                className="w-full rounded-xl border border-slate-200 bg-white shadow-sm px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#FF6600] focus:outline-none"
              >
                <option value="Morning (10 AM – 1 PM)">Morning (10 AM – 1 PM)</option>
                <option value="Afternoon (2 PM – 5 PM)">Afternoon (2 PM – 5 PM)</option>
                <option value="Evening (5 PM – 8 PM)">Evening (5 PM – 8 PM)</option>
              </select>

              {formError && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {formError}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 rounded-full bg-[#FF6600] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#FF7A1F] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? "Locking price..." : "Confirm & Lock Price"}
                </button>
                <button
                  type="button"
                  onClick={() => setOrderOpen(false)}
                  className="rounded-full border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setOrderOpen(true)}
                className="ts-split-btn w-full justify-between"
              >
                <span className="ts-split-btn__l flex-1 justify-center gap-2">
                  <Lock className="w-3.5 h-3.5" />
                  Lock Price &amp; Match Vetted Local Installer
                </span>
                <span className="ts-split-btn__a">→</span>
              </button>
              <p className="text-center text-[11px] text-[#6d665a]">
                ₹0 upfront · Your details are shared only with your matched MNRE EPC
              </p>
            </div>
          )}
        </div>
      </div>
      </div>
    </section>
  );
};

export default MarketplaceConfigurator;

