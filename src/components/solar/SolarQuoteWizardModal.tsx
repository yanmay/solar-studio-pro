import * as React from "react";
import { Check, Download, RotateCcw, X, ArrowLeft, ArrowRight, Landmark, Wallet } from "lucide-react";
import { SunPowerMark, TesselSplitBtn } from "@/components/ui/tessel-primitives";

export interface SolarQuoteIntake {
  propertyType: "Residential" | "Commercial" | "Industrial";
  timeline: "Within 1 month" | "Within 3 months" | "Just exploring";
  fullName: string;
  phone: string;
  email: string;
  state: string;
  city: string;
  pincode: string;
  isEpc: boolean;
  provider: string;
  usageMode: "bill" | "units";
  usageValue: string;
  billPeriod: "Monthly" | "Every 2 months";
  roofType: "Flat / RCC" | "Slanted / Shed";
  plantType: "Hybrid" | "Off-grid" | "On-grid";
  panelBrand: string;
  panelWattage: number;
  paymentMode: "upfront" | "emi";
  expectSubsidy: boolean;
}

export const QUOTE_INTAKE_STORAGE_KEY = "sunpowerlink_quote_intake_v1";

const INDIAN_STATES = [
  "Maharashtra",
  "Gujarat",
  "Madhya Pradesh",
  "Karnataka",
  "Delhi",
  "Tamil Nadu",
  "Uttar Pradesh",
  "Rajasthan",
  "Telangana",
  "Kerala",
  "West Bengal",
  "Haryana",
  "Punjab",
  "Andhra Pradesh",
  "Uttarakhand",
  "Other",
];

const STATE_DISCOMS: Record<string, string[]> = {
  Gujarat: ["DGVCL", "MGVCL", "PGVCL", "Torrent Power", "UGVCL"],
  Maharashtra: ["MSEDCL (Mahavitaran)", "Adani Electricity Mumbai", "Tata Power", "BEST"],
  "Madhya Pradesh": ["MPMKVVCL (Madhya Kshetra)", "MPPKVVCL (Paschim Kshetra)", "MPPoKVVCL (Poorv Kshetra)"],
  Karnataka: ["BESCOM", "MESCOM", "HESCOM", "GESCOM", "CESC Mysuru"],
  Delhi: ["BSES Rajdhani", "BSES Yamuna", "Tata Power DDL"],
  "Tamil Nadu": ["TANGEDCO"],
  "Uttar Pradesh": ["UPPCL", "PVVNL", "MVVNL", "DVVNL", "NPCL"],
  Rajasthan: ["JVVNL", "AVVNL", "JdVVNL"],
  Telangana: ["TGSPDCL", "TGNPDCL"],
  Kerala: ["KSEB"],
  "West Bengal": ["WBSEDCL", "CESC Kolkata"],
  Haryana: ["DHBVN", "UHBVN"],
  Punjab: ["PSPCL"],
  "Andhra Pradesh": ["APSPDCL", "APEPDCL", "APCPDCL"],
  Uttarakhand: ["UPCL"],
};

const PANEL_BRANDS: Record<string, { wattages: number[]; inrPerKw: number }> = {
  ADANI: { wattages: [540, 550, 575, 585], inrPerKw: 54000 },
  "ADANI NDCR": { wattages: [540, 550, 575], inrPerKw: 50500 },
  APS: { wattages: [540, 550, 580], inrPerKw: 49500 },
  AVAADA: { wattages: [545, 560, 580], inrPerKw: 52000 },
  "AVAADA NDCR": { wattages: [545, 560], inrPerKw: 49000 },
  RAYZON: { wattages: [540, 550, 575], inrPerKw: 50000 },
  "RELIANCE KIT": { wattages: [690, 710], inrPerKw: 52500 },
  "SOLARIUM KIT": { wattages: [545, 575], inrPerKw: 51500 },
  VSOLE: { wattages: [540, 550], inrPerKw: 48500 },
  WAAREE: { wattages: [540, 550, 575, 585, 610], inrPerKw: 53500 },
  "WAAREE NDCR": { wattages: [540, 550, 575], inrPerKw: 50000 },
};

const DEFAULT_INTAKE: SolarQuoteIntake = {
  propertyType: "Residential",
  timeline: "Within 1 month",
  fullName: "",
  phone: "",
  email: "",
  state: "Maharashtra",
  city: "",
  pincode: "",
  isEpc: false,
  provider: "",
  usageMode: "bill",
  usageValue: "3500",
  billPeriod: "Monthly",
  roofType: "Flat / RCC",
  plantType: "On-grid",
  panelBrand: "RELIANCE KIT",
  panelWattage: 710,
  paymentMode: "upfront",
  expectSubsidy: true,
};

function computeEstimate(data: SolarQuoteIntake) {
  const rawVal = Math.max(500, Number(data.usageValue) || 3500);
  const monthlyBill =
    data.usageMode === "bill"
      ? data.billPeriod === "Every 2 months"
        ? rawVal / 2
        : rawVal
      : (data.billPeriod === "Every 2 months" ? rawVal / 2 : rawVal) * 9.5;

  const tariff = data.propertyType === "Residential" ? 9.5 : 11.5;
  const monthlyUnitsNeeded = monthlyBill / tariff;
  const rawKw = Math.max(1.5, Math.min(25, monthlyUnitsNeeded / 120));

  const brandInfo = PANEL_BRANDS[data.panelBrand] ?? PANEL_BRANDS["RELIANCE KIT"];
  const wattage = data.panelWattage || brandInfo.wattages[0];
  const panelCount = Math.max(3, Math.round((rawKw * 1000) / wattage));
  const systemKw = Number(((panelCount * wattage) / 1000).toFixed(2));

  const plantMultiplier =
    data.plantType === "Hybrid" ? 1.28 : data.plantType === "Off-grid" ? 1.22 : 1.0;
  const systemCost = Math.round(systemKw * brandInfo.inrPerKw * plantMultiplier);

  const eligibleForSubsidy =
    data.expectSubsidy &&
    data.propertyType === "Residential" &&
    data.plantType !== "Off-grid" &&
    !data.panelBrand.includes("NDCR");

  const subsidyInr = eligibleForSubsidy
    ? systemKw >= 3
      ? 78000
      : systemKw >= 2
        ? 60000
        : 30000
    : 0;

  const netCost = Math.max(0, systemCost - subsidyInr);
  const monthlyGenUnits = Math.round(systemKw * 121.6);
  const monthlySavings = Math.min(Math.round(monthlyBill), Math.round(monthlyGenUnits * tariff));
  const annualSavings = monthlySavings * 12;

  // 25-year compounded savings (5% tariff escalation, 1% O&M)
  let savings25yr = 0;
  for (let yr = 0; yr < 25; yr++) {
    savings25yr += annualSavings * Math.pow(1.045, yr) * Math.pow(0.995, yr) - systemCost * 0.01;
  }
  const profit25yr = Math.max(0, savings25yr - netCost);
  const paybackYears = annualSavings > 0 ? Number((netCost / annualSavings).toFixed(1)) : 4.0;

  // 7% SBI Surya Ghar loan over 10 years (120 months)
  const r = 0.07 / 12;
  const n = 120;
  const emiMonthly = Math.round((netCost * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1));

  return {
    panelCount,
    wattage,
    systemKw,
    systemCost,
    subsidyInr,
    netCost,
    monthlyGenUnits,
    monthlySavings,
    paybackYears,
    savings25yrLakhs: (savings25yr / 100000).toFixed(1),
    profit25yrLakhs: (profit25yr / 100000).toFixed(1),
    emiMonthly,
  };
}

export function SolarQuoteWizardModal({
  open,
  onClose,
  mode = "homepage",
  onComplete,
}: {
  open: boolean;
  onClose: () => void;
  mode?: "homepage" | "scan-roof";
  onComplete?: (data: SolarQuoteIntake) => void;
}) {
  const [step, setStep] = React.useState<1 | 2 | 3 | 4>(1);
  const [data, setData] = React.useState<SolarQuoteIntake>(() => {
    try {
      const saved = localStorage.getItem(QUOTE_INTAKE_STORAGE_KEY);
      if (saved) return { ...DEFAULT_INTAKE, ...JSON.parse(saved) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_INTAKE;
  });
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const discomList = STATE_DISCOMS[data.state] ?? ["State DISCOM", "Torrent Power", "Tata Power", "Other"];
  const brandWattages = PANEL_BRANDS[data.panelBrand]?.wattages ?? [540, 550, 575];
  const est = computeEstimate(data);

  const update = <K extends keyof SolarQuoteIntake>(key: K, value: SolarQuoteIntake[K]) => {
    setError("");
    setData((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "state") next.provider = "";
      if (key === "panelBrand") {
        const w = PANEL_BRANDS[value as string]?.wattages?.[0] ?? 550;
        next.panelWattage = w;
      }
      return next;
    });
  };

  const handleNext = () => {
    if (step === 1) {
      if (!data.fullName.trim() || !data.phone.trim() || !data.city.trim()) {
        setError("Please enter your full name, phone number, and city/area to continue.");
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!data.usageValue.trim() || Number(data.usageValue) <= 0) {
        setError("Please enter a valid electricity bill or monthly unit usage.");
        return;
      }
      setStep(3);
    } else if (step === 3) {
      if (!data.panelBrand) {
        setError("Please pick a solar panel brand.");
        return;
      }
      setStep(4);
    }
  };

  const handleDownloadQuotation = () => {
    try {
      localStorage.setItem(QUOTE_INTAKE_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
    const summary = [
      "SUNPOWERLINK — INDICATIVE SOLAR QUOTATION",
      "==========================================",
      `Name: ${data.fullName || "Homeowner"} (${data.phone || "N/A"})`,
      `Location: ${data.city || "India"}, ${data.state} ${data.pincode}`,
      `Property: ${data.propertyType} · Timeline: ${data.timeline}`,
      `DISCOM: ${data.provider || "Auto-detected"} · ${data.usageMode === "bill" ? `₹${data.usageValue}` : `${data.usageValue} kWh`} (${data.billPeriod})`,
      `Roof: ${data.roofType} · Plant: ${data.plantType}`,
      `Equipment: ${data.panelBrand} · ${est.panelCount} × ${est.wattage}W = ${est.systemKw} kW`,
      `System Cost: ₹${est.systemCost.toLocaleString("en-IN")}`,
      `PM Surya Ghar Subsidy: -₹${est.subsidyInr.toLocaleString("en-IN")}`,
      `Net Out-of-Pocket: ₹${est.netCost.toLocaleString("en-IN")}`,
      `Payment Mode: ${data.paymentMode === "emi" ? `Loan EMI (~₹${est.emiMonthly.toLocaleString("en-IN")}/mo @ 7%)` : "Pay Upfront"}`,
      `Monthly Savings: ₹${est.monthlySavings.toLocaleString("en-IN")}/mo · Payback: ${est.paybackYears} yrs`,
      `25-Year Savings: ₹${est.savings25yrLakhs} lakh · Net Profit: ₹${est.profit25yrLakhs} lakh`,
    ].join("\n");

    const blob = new Blob([summary], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SunPowerLink-Quotation-${est.systemKw}kW.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFinishToMap = () => {
    try {
      localStorage.setItem(QUOTE_INTAKE_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
    onComplete?.(data);
    onClose();
  };

  const stepsMeta = [
    { num: 1 as const, label: "Property" },
    { num: 2 as const, label: "Electricity" },
    { num: 3 as const, label: "Roof & Panels" },
    { num: 4 as const, label: "Payment" },
  ];

  const pillCls = (active: boolean) =>
    `px-3.5 py-2 text-[12.5px] font-medium border transition-colors cursor-pointer ${
      active
        ? "border-[#e5452b] bg-[#e5452b]/10 text-[#17140f] font-semibold"
        : "border-[#17140f]/20 bg-[#fffdf8] text-[#6d665a] hover:border-[#17140f]/45 hover:text-[#17140f]"
    }`;

  const inputCls =
    "w-full h-10 px-3 bg-[#fffdf8] border border-[#17140f]/20 text-[13px] text-[#17140f] placeholder:text-[#8c8374] focus:outline-none focus:border-[#e5452b]";

  return (
    <div
      className="fixed inset-0 z-[2500] flex items-center justify-center bg-[#17140f]/65 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Solar Quotation & Roof Scan Intake"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[920px] bg-[#f5f1e8] border-2 border-[#e5452b] shadow-[0_32px_90px_-24px_rgba(23,20,15,0.65)] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Dark Ink Stepper Bar (Tessel Desk Header) */}
        <div className="bg-[#17140f] text-[#fffdf8] px-5 py-3.5 flex items-center justify-between gap-4 border-b border-[#e5452b]/40">
          <div className="flex items-center gap-2.5 shrink-0">
            <SunPowerMark size={22} inverted />
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#fffdf8]/80 hidden sm:inline">
              {mode === "scan-roof" ? "Roof Scan Intake" : "Instant Solar Quote"}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-5 flex-1 justify-center">
            {stepsMeta.map((s, idx) => {
              const isDone = step > s.num;
              const isCurrent = step === s.num;
              return (
                <React.Fragment key={s.num}>
                  <button
                    type="button"
                    onClick={() => s.num < step && setStep(s.num)}
                    className={`flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.08em] bg-transparent border-0 p-0 ${
                      isCurrent
                        ? "text-[#fffdf8] font-bold"
                        : isDone
                          ? "text-[#e5452b] cursor-pointer"
                          : "text-[#fffdf8]/45 cursor-default"
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border ${
                        isCurrent
                          ? "bg-[#e5452b] border-[#e5452b] text-white"
                          : isDone
                            ? "bg-[#2a9a63] border-[#2a9a63] text-white"
                            : "border-[#fffdf8]/30 text-[#fffdf8]/60"
                      }`}
                    >
                      {isDone ? <Check className="w-3 h-3" /> : s.num}
                    </span>
                    <span className="hidden md:inline">{s.label}</span>
                  </button>
                  {idx < stepsMeta.length - 1 && (
                    <div
                      className={`h-px w-6 sm:w-12 ${
                        step > s.num ? "bg-[#2a9a63]" : "bg-[#fffdf8]/20"
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close quotation popup"
            className="w-7 h-7 flex items-center justify-center border border-[#fffdf8]/25 text-[#fffdf8]/80 hover:border-[#e5452b] hover:text-white transition-colors cursor-pointer bg-transparent"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-7 bg-[#fffdf8] space-y-5 max-h-[75vh] overflow-y-auto">
          {/* STEP 1 — PROPERTY */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-baseline gap-2.5 border-b border-[#17140f]/12 pb-3">
                <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#17140f]">
                  Your Details
                </h2>
                <span className="text-[12.5px] text-[#6d665a]">
                  Who the solar plant is for, and where it goes.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    Where will solar be installed? <span className="text-[#e5452b]">*</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(["Residential", "Commercial", "Industrial"] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => update("propertyType", opt)}
                        className={pillCls(data.propertyType === opt)}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    When do you plan to install? <span className="text-[#e5452b]">*</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(["Within 1 month", "Within 3 months", "Just exploring"] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => update("timeline", opt)}
                        className={pillCls(data.timeline === opt)}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    Full name <span className="text-[#e5452b]">*</span>
                  </label>
                  <input
                    type="text"
                    value={data.fullName}
                    onChange={(e) => update("fullName", e.target.value)}
                    placeholder="e.g. Rajesh Kulkarni"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    Phone number <span className="text-[#e5452b]">*</span>
                  </label>
                  <div className="flex">
                    <span className="inline-flex items-center px-2.5 bg-[#f5f1e8] border border-r-0 border-[#17140f]/20 font-mono text-[12px] text-[#17140f]">
                      🇮🇳 +91
                    </span>
                    <input
                      type="tel"
                      value={data.phone}
                      onChange={(e) => update("phone", e.target.value)}
                      placeholder="98765 43210"
                      className={inputCls}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    Email (optional)
                  </label>
                  <input
                    type="email"
                    value={data.email}
                    onChange={(e) => update("email", e.target.value)}
                    placeholder="name@example.com"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    State <span className="text-[#e5452b]">*</span>
                  </label>
                  <select
                    value={data.state}
                    onChange={(e) => update("state", e.target.value)}
                    className={inputCls}
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    City / area <span className="text-[#e5452b]">*</span>
                  </label>
                  <input
                    type="text"
                    value={data.city}
                    onChange={(e) => update("city", e.target.value)}
                    placeholder="e.g. Pune"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    Pincode
                  </label>
                  <input
                    type="text"
                    value={data.pincode}
                    onChange={(e) => update("pincode", e.target.value)}
                    placeholder="411001"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[11.5px] font-semibold text-[#17140f]">
                  Are you an EPC provider?
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => update("isEpc", false)}
                    className={pillCls(!data.isEpc)}
                  >
                    No
                  </button>
                  <button
                    type="button"
                    onClick={() => update("isEpc", true)}
                    className={pillCls(data.isEpc)}
                  >
                    Yes, I'm an EPC provider
                  </button>
                </div>
                <p className="text-[11px] text-[#6d665a]">
                  Select Yes to add your installer details for bulk or partner quotes.
                </p>
              </div>
            </div>
          )}

          {/* STEP 2 — ELECTRICITY */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-baseline gap-2.5 border-b border-[#17140f]/12 pb-3">
                <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#17140f]">
                  Electricity Usage
                </h2>
                <span className="text-[12.5px] text-[#6d665a]">
                  Take these from a recent electricity bill.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    Electricity provider (optional)
                  </label>
                  <select
                    value={data.provider}
                    onChange={(e) => update("provider", e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Select your provider ({data.state})</option>
                    {discomList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    I'll enter my usage as <span className="text-[#e5452b]">*</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => update("usageMode", "bill")}
                      className={pillCls(data.usageMode === "bill")}
                    >
                      Bill amount (₹)
                    </button>
                    <button
                      type="button"
                      onClick={() => update("usageMode", "units")}
                      className={pillCls(data.usageMode === "units")}
                    >
                      Units (kWh)
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    {data.usageMode === "bill" ? "Average bill amount" : "Average electricity units"}{" "}
                    <span className="text-[#e5452b]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={100}
                      value={data.usageValue}
                      onChange={(e) => update("usageValue", e.target.value)}
                      placeholder={data.usageMode === "bill" ? "e.g. 3500" : "e.g. 380"}
                      className={`${inputCls} pr-24`}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-[#6d665a]">
                      {data.usageMode === "bill" ? "₹ / period" : "kWh / period"}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6d665a]">
                    The amount on a typical {data.billPeriod.toLowerCase()} electricity bill.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    Bill period <span className="text-[#e5452b]">*</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(["Monthly", "Every 2 months"] as const).map((period) => (
                      <button
                        key={period}
                        type="button"
                        onClick={() => update("billPeriod", period)}
                        className={pillCls(data.billPeriod === period)}
                      >
                        {period}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3 — ROOF & PANELS */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-baseline gap-2.5 border-b border-[#17140f]/12 pb-3">
                <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#17140f]">
                  Roof &amp; Solar Panels
                </h2>
                <span className="text-[12.5px] text-[#6d665a]">
                  Your roof, the panels you want and the system size.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    Roof type <span className="text-[#e5452b]">*</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(["Flat / RCC", "Slanted / Shed"] as const).map((rt) => (
                      <button
                        key={rt}
                        type="button"
                        onClick={() => update("roofType", rt)}
                        className={pillCls(data.roofType === rt)}
                      >
                        {rt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    Plant type <span className="text-[#e5452b]">*</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(["Hybrid", "Off-grid", "On-grid"] as const).map((pt) => (
                      <button
                        key={pt}
                        type="button"
                        onClick={() => update("plantType", pt)}
                        className={`${pillCls(data.plantType === pt)} inline-flex items-center gap-1.5`}
                      >
                        <span>{pt}</span>
                        {pt === "On-grid" && (
                          <span className="bg-[#e5452b] text-white font-mono text-[8.5px] uppercase tracking-[0.1em] px-1.5 py-0.5">
                            Popular
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#6d665a]">
                    On-grid suits most homes and businesses with reliable grid power.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    Panel brand <span className="text-[#e5452b]">*</span>
                  </label>
                  <select
                    value={data.panelBrand}
                    onChange={(e) => update("panelBrand", e.target.value)}
                    className={inputCls}
                  >
                    {Object.keys(PANEL_BRANDS).map((brand) => (
                      <option key={brand} value={brand}>
                        {brand}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11.5px] font-semibold text-[#17140f]">
                    Panel wattage <span className="text-[#e5452b]">*</span>
                  </label>
                  <select
                    value={data.panelWattage}
                    onChange={(e) => update("panelWattage", Number(e.target.value))}
                    className={inputCls}
                  >
                    {brandWattages.map((w) => (
                      <option key={w} value={w}>
                        {w} Wp Mono PERC / TOPCon
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4 — PAYMENT & FINANCING */}
          {step === 4 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-baseline gap-2.5 border-b border-[#17140f]/12 pb-3">
                <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#17140f]">
                  Payment &amp; Financing
                </h2>
                <span className="text-[12.5px] text-[#6d665a]">
                  Choose how you'll pay — the estimate updates as you go.
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-[11.5px] font-semibold text-[#17140f]">
                        How will you pay? <span className="text-[#e5452b]">*</span>
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => update("paymentMode", "upfront")}
                          className={`${pillCls(data.paymentMode === "upfront")} text-left flex flex-col gap-0.5`}
                        >
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#17140f]">
                            <Wallet className="w-3.5 h-3.5 text-[#e5452b]" /> Pay upfront
                          </span>
                          <span className="text-[10.5px] text-[#6d665a]">No interest</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => update("paymentMode", "emi")}
                          className={`${pillCls(data.paymentMode === "emi")} text-left flex flex-col gap-0.5`}
                        >
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#17140f]">
                            <Landmark className="w-3.5 h-3.5 text-[#e5452b]" /> Loan (EMI)
                          </span>
                          <span className="text-[10.5px] text-[#6d665a]">Monthly payments</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[11.5px] font-semibold text-[#17140f]">
                        Expecting PM Surya Ghar subsidy? <span className="text-[#e5452b]">*</span>
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => update("expectSubsidy", true)}
                          className={pillCls(data.expectSubsidy)}
                        >
                          Yes, I'll apply
                        </button>
                        <button
                          type="button"
                          onClick={() => update("expectSubsidy", false)}
                          className={pillCls(!data.expectSubsidy)}
                        >
                          No / Not eligible
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-[#6d665a] leading-relaxed border-t border-[#17140f]/12 pt-3">
                    Indicative estimate based on current MNRE &amp; DISCOM schedules. Trace your roof on our satellite map next to lock exact panel placement and shadow-adjusted output.
                  </p>
                </div>

                {/* YOUR ESTIMATE Tessel Card */}
                <div className="lg:col-span-5 bg-[#f5f1e8] border border-[#17140f]/20 border-t-[3px] border-t-[#e5452b] p-4 space-y-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6d665a]">
                    Your Estimate
                  </div>
                  <div className="font-mono text-[11.5px] text-[#17140f] font-semibold">
                    {data.panelBrand} · {est.panelCount} × {est.wattage}W ·{" "}
                    <span className="text-[#e5452b]">{est.systemKw} kW</span>
                  </div>
                  <div className="flex justify-between items-baseline pt-1 border-t border-[#17140f]/12">
                    <span className="text-[12.5px] text-[#6d665a]">System cost</span>
                    <span className="font-mono text-[18px] font-bold text-[#17140f]">
                      ₹{est.systemCost.toLocaleString("en-IN")}
                    </span>
                  </div>
                  {est.subsidyInr > 0 && (
                    <div className="flex justify-between items-baseline text-[12px]">
                      <span className="text-[#2a9a63] font-medium">PM Surya Ghar DBT</span>
                      <span className="font-mono font-bold text-[#2a9a63]">
                        −₹{est.subsidyInr.toLocaleString("en-IN")}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-baseline pt-1.5 border-t border-[#17140f]/15">
                    <span className="text-[12px] font-semibold text-[#17140f]">
                      {data.paymentMode === "emi" ? "Est. 7% Surya Ghar EMI" : "Net out-of-pocket"}
                    </span>
                    <span className="font-mono text-[16px] font-bold text-[#e5452b]">
                      {data.paymentMode === "emi"
                        ? `₹${est.emiMonthly.toLocaleString("en-IN")}/mo`
                        : `₹${est.netCost.toLocaleString("en-IN")}`}
                    </span>
                  </div>
                </div>
              </div>

              {/* WHAT SOLAR DOES FOR YOU */}
              <div className="border border-[#17140f]/20 bg-[#f5f1e8]/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#17140f]">
                    What solar does for you
                  </span>
                  <span className="text-[12px] text-[#6d665a]">
                    Your {est.systemKw} kW system makes about{" "}
                    <strong className="text-[#17140f]">{est.monthlyGenUnits} units</strong> of electricity a month.
                  </span>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-[#fffdf8] border border-[#17140f]/15 p-3">
                    <div className="font-mono text-[17px] font-bold text-[#17140f]">
                      ₹{est.monthlySavings.toLocaleString("en-IN")} / mo
                    </div>
                    <div className="text-[11px] text-[#6d665a] mt-0.5">less on your electricity bill</div>
                  </div>
                  <div className="bg-[#fffdf8] border border-[#17140f]/15 p-3">
                    <div className="font-mono text-[17px] font-bold text-[#17140f]">
                      {est.paybackYears} years
                    </div>
                    <div className="text-[11px] text-[#6d665a] mt-0.5">to get back everything you pay</div>
                  </div>
                  <div className="bg-[#fffdf8] border border-[#17140f]/15 p-3">
                    <div className="font-mono text-[17px] font-bold text-[#17140f]">
                      ₹{est.savings25yrLakhs} lakh
                    </div>
                    <div className="text-[11px] text-[#6d665a] mt-0.5">saved on bills over 25 years</div>
                  </div>
                  <div className="bg-[#17140f] border border-[#17140f] p-3 text-[#fffdf8]">
                    <div className="font-mono text-[17px] font-bold text-[#e5452b]">
                      ₹{est.profit25yrLakhs} lakh
                    </div>
                    <div className="text-[11px] text-[#fffdf8]/75 mt-0.5">
                      your profit after paying for the system
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-[#e5452b]/10 border border-[#e5452b] px-3.5 py-2 text-[12px] text-[#17140f] font-medium">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-[#f5f1e8] border-t border-[#17140f]/15 px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#17140f] disabled:opacity-35 cursor-pointer bg-transparent border-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <button
              type="button"
              onClick={() => {
                setData(DEFAULT_INTAKE);
                setStep(1);
                setError("");
              }}
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#6d665a] hover:text-[#17140f] cursor-pointer bg-transparent border-0"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Start over
            </button>
            {mode === "scan-roof" && (
              <button
                type="button"
                onClick={onClose}
                className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#6d665a] hover:text-[#e5452b] underline cursor-pointer bg-transparent border-0"
              >
                Skip to map
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {step < 4 ? (
              <TesselSplitBtn onClick={handleNext} dark>
                Next Step
              </TesselSplitBtn>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleDownloadQuotation}
                  className="inline-flex items-center gap-1.5 h-[38px] px-4 border border-[#17140f]/25 bg-[#fffdf8] font-mono text-[11px] uppercase tracking-[0.1em] text-[#17140f] hover:border-[#e5452b] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#e5452b]" /> Download Quotation
                </button>
                <TesselSplitBtn onClick={handleFinishToMap}>
                  {mode === "scan-roof" ? "Start Roof Scan" : "Trace Roof on Map"}
                </TesselSplitBtn>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
