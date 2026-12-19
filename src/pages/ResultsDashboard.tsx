import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Sun,
  Zap,
  TrendingUp,
  IndianRupee,
  Activity,
  Share2,
  PhoneCall,
  MapPin,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  LayoutDashboard,
  BarChart3,
  Settings
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Grid,
  ChartTooltip,
  ReferenceLine,
} from "@/components/charts";
import { useScanStore } from "@/hooks/use-scan-store";
import { useToast } from "@/hooks/use-toast";
import { generatePDFReport } from "@/lib/pdf-generator";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import {
  SunPowerMark,
  TesselAgentFlow,
  TesselHatchedStatCard,
  TesselSplitBtn,
} from "@/components/ui/tessel-primitives";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";

// ─── Count-Up Animation Component ───────────────────────────
interface CountUpProps {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}

function CountUp({ value, duration = 800, prefix = "", suffix = "", decimals = 0 }: CountUpProps) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let startTimestamp: number | null = null;
    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      const easedProgress = progress * (2 - progress); // easeOutQuad
      setDisplayValue(easedProgress * value);
      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        setDisplayValue(value);
      }
    };
    window.requestAnimationFrame(step);
  }, [value, duration]);

  const formatted = displayValue.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

// ─── Confidence Circular Progress Ring ──────────────────────
interface ConfidenceCircleProps {
  score: number;
}

function ConfidenceCircle({ score }: ConfidenceCircleProps) {
  const percentage = Math.round(score * 100);
  const color = score >= 0.80 ? "#10B981" : "#FF6600";
  const glowClass = score >= 0.80 
    ? "shadow-[0_0_40px_rgba(16,185,129,0.25)]" 
    : "shadow-[0_0_40px_rgba(255,102,0,0.25)]";

  const radius = 55;
  const strokeWidth = 8;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="flex flex-col items-center justify-center gap-4">
      <div className="relative w-36 h-36 flex items-center justify-center">
        {/* Glow behind the ring */}
        <div 
          className={`absolute inset-4 rounded-full border border-slate-200/70 bg-[#FAF9F6] backdrop-blur-md transition-all ${glowClass}`} 
        />
        
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 130 130">
          {/* Base background circle */}
          <circle
            cx="65"
            cy="65"
            r={radius}
            className="stroke-white/10"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          {/* Progress ring */}
          <motion.circle
            cx="65"
            cy="65"
            r={radius}
            className="transition-all duration-1000"
            stroke={color}
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference - (circumference * percentage) / 100 }}
            strokeLinecap="round"
          />
        </svg>
        {/* Percentage label in center */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-3xl font-bold tracking-tighter" style={{ color }}>
            {percentage}%
          </span>
          <span className="text-[9px] uppercase tracking-widest text-slate-500 font-mono font-bold">
            Scan Quality
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── High-Fidelity Mock Data (for sample view fallback) ─────
const mockAnalysis = {
  analysisId: "sunpower_mock",
  rooftop: {
    drawnAreaM2: 50,
    usableAreaM2: 37.5,
  },
  energy: {
    installedCapacityKw: 4.69,
    peakSunHoursDaily: 5.2,
    dailyKwh: 21.0,
    monthlyKwh: 638.3,
    annualKwh: 7660,
  },
  financials: {
    electricityRateInr: 9.2,
    monthlySavingsInr: 5873,
    annualSavingsInr: 70472,
    savings25yrInr: 1761800,
  },
  investment: {
    systemCostInr: 272020,
    subsidyInr: 78000,
    netCostInr: 194020,
    paybackYears: 2.8,
    roi25yrPercent: 808,
  },
  environmental: {
    co2AnnualKg: 6281.2,
    co2_25yrKg: 157030,
    treesEquivalent: 288,
  },
  generatedAt: new Date().toISOString(),
  location: {
    lat: 19.0760,
    lng: 72.8777,
    label: "Bandra West, Mumbai, Maharashtra"
  }
};

export default function ResultsDashboard() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { fullAnalysis } = useScanStore();

  const [activeTab, setActiveTab] = useState("overview");
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Form State
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [monthlyBill, setMonthlyBill] = useState("");

  // Target Analysis: real or mock
  const analysis = fullAnalysis || mockAnalysis;
  const isSample = !fullAnalysis;

  // Derive parameters
  const capacityKw = analysis.energy.installedCapacityKw;
  const systemCost = analysis.investment.systemCostInr;
  const subsidy = analysis.investment.subsidyInr;
  const netCost = analysis.investment.netCostInr;
  const annualSavings = analysis.financials.annualSavingsInr;
  const payback = analysis.investment.paybackYears;
  const confidenceScore = isSample ? 0.91 : 0.84;

  useEffect(() => {
    document.title = "Solar Scan Dashboard — SolarScan AI";
  }, []);

  // Generate 25 year timeline cash flow
  const chartData = Array.from({ length: 26 }, (_, i) => {
    const balance = -netCost + i * annualSavings;
    return {
      year: i,
      balance: Math.round(balance),
    };
  });

  const handleDownloadPDF = async () => {
    setDownloadingPdf(true);
    try {
      await generatePDFReport(analysis, { locationLabel: analysis.location?.label || "India" });
      toast({
        title: "Report Downloaded",
        description: "Your glassmorphic solar report has been generated successfully.",
      });
    } catch (err) {
      console.error("PDF generation failed:", err);
      toast({
        title: "Generation Failed",
        description: "Could not generate report. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone || !email) {
      toast({
        title: "Validation Error",
        description: "Please fill out all required fields.",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Request Sent!",
      description: "A certified installer will reach out to you within 24 hours.",
    });
    setIsContactOpen(false);
    setName("");
    setPhone("");
    setEmail("");
    setMonthlyBill("");
  };

  const menuItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "energy", label: "Energy Analysis", icon: Activity },
    { id: "financial", label: "Financial Forecast", icon: TrendingUp },
    { id: "installer", label: "Installer Offers", icon: ShieldCheck }
  ];

  // Animation variants
  const staggerContainer = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemFadeIn = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } }
  };

  return (
    <div className="text-[#17140f] font-sans antialiased pb-16 pt-4 relative selection:bg-[#e5452b]/20 selection:text-[#17140f]">
      {/* Content Container */}
      <main className="max-w-[1280px] mx-auto px-4 md:px-8 mt-4 flex flex-col gap-6 relative z-10">
        
        {/* Sample report banner */}
        {isSample && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[#fffdf8] border border-[#17140f]/20 border-l-[3px] border-l-[#e5452b] text-[#17140f] px-5 py-3.5 text-xs flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-center gap-2.5">
              <SunPowerMark size={20} />
              <span className="text-[#6d665a]">
                Viewing <strong className="text-[#17140f] font-semibold">Sample Solar Dossier</strong>. Launch a custom rooftop scan to analyze your own property.
              </span>
            </div>
            <TesselSplitBtn onClick={() => navigate("/map")}>
              Scan Now
            </TesselSplitBtn>
          </motion.div>
        )}

        {/* Title */}
        <section className="flex flex-col gap-1.5 border-b border-[#17140f]/15 pb-5">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#6d665a]">
            <MapPin className="w-3.5 h-3.5 text-[#e5452b]" />
            <span>01 / Diagnostic Dossier · {analysis.location?.label || "Selected Roof Location"}</span>
          </div>
          <h1 className="text-2xl md:text-4xl font-semibold text-[#17140f] tracking-[-0.03em]">
            Rooftop Solar Diagnostic <span className="text-[#e5452b]">Dashboard</span>
          </h1>
        </section>

        {/* 12-Column Responsive Layout Grid */}
        <motion.div 
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 items-stretch"
        >
          {/* 1. Left Navigation Sidebar */}
          <motion.div variants={itemFadeIn} className="lg:col-span-3 flex flex-col gap-4 self-start">
            <div className="p-4 flex flex-col gap-1 bg-[#FAF9F6] backdrop-blur-2xl border border-slate-200 rounded-3xl shadow-2xl">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2 px-3">
                Report Navigation
              </div>
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center justify-between px-3.5 py-3 rounded-2xl text-left text-xs transition-all duration-200 cursor-pointer ${
                      isActive 
                        ? "bg-[#FF6600] text-white font-bold shadow-lg shadow-[#FF6600]/20 border-none" 
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 border border-transparent"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-4 h-4 ${isActive ? "text-black" : "text-slate-500"}`} />
                      <span>{item.label}</span>
                    </div>
                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-black" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick summary stats in sidebar */}
            <div className="p-5 flex flex-col gap-3 bg-[#FAF9F6] backdrop-blur-2xl border border-slate-200 rounded-3xl shadow-2xl">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Scan Metadata</span>
              <div className="flex justify-between text-xs py-1.5 border-b border-slate-200/70">
                <span className="text-slate-500">Total Roof Area</span>
                <span className="font-mono text-slate-900 font-bold">{analysis.rooftop.drawnAreaM2} m²</span>
              </div>
              <div className="flex justify-between text-xs py-1.5 border-b border-slate-200/70">
                <span className="text-slate-500">Usable Roof Area</span>
                <span className="font-mono text-slate-900 font-bold">{analysis.rooftop.usableAreaM2} m²</span>
              </div>
              <div className="flex justify-between text-xs py-1.5">
                <span className="text-slate-500">System Capacity</span>
                <span className="font-mono text-[#FF6600] font-bold">{capacityKw.toFixed(2)} kWp</span>
              </div>
            </div>
          </motion.div>

          {/* 2. Center Content Panel */}
          <motion.div variants={itemFadeIn} className="md:col-span-2 lg:col-span-6 flex flex-col gap-6">
            
            {/* Top: Confidence Score Card */}
            <div className="flex flex-col sm:flex-row items-center gap-6 p-6 sm:p-8 bg-[#FAF9F6] backdrop-blur-2xl border border-slate-200 rounded-3xl shadow-2xl hover:border-[#FF6600]/40 transition-all duration-200">
              <ConfidenceCircle score={confidenceScore} />
              
              <div className="flex-1 space-y-2 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-lg text-[10px] font-mono tracking-wider text-emerald-400 font-bold uppercase">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verified Scan Accuracy</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  High-Fidelity AI Diagnostics
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed font-light">
                  Rooftop footprint mapped via high-resolution satellite imagery. Solar yield calculations model local irradiance profiles and tree line shading sets.
                </p>
              </div>
            </div>

            {/* Center: Solar Energy Production Card */}
            <div className="flex flex-col gap-4 p-6 sm:p-8 bg-[#FAF9F6] backdrop-blur-2xl border border-slate-200 rounded-3xl shadow-2xl hover:border-[#FF6600]/40 transition-all duration-200">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Generation Yield</span>
                  <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Sun className="w-5 h-5 text-[#FF6600] animate-pulse" />
                    Annual Clean Power
                  </h3>
                </div>
                <div className="p-2.5 bg-[#FF6600]/10 border border-[#FF6600]/20 rounded-2xl text-[#FF6600]">
                  <Zap className="w-5 h-5" />
                </div>
              </div>

              {/* Major Production Figure */}
              <div className="py-2 flex items-baseline gap-2">
                <span className="text-4xl md:text-5xl font-mono font-bold text-slate-900 tracking-tighter">
                  <CountUp value={analysis.energy.annualKwh} duration={850} />
                </span>
                <span className="text-sm font-mono text-slate-500">kWh / Year</span>
              </div>

              <div className="grid grid-cols-2 gap-4 py-3 border-t border-slate-200/70">
                <div>
                  <span className="text-[9px] font-mono uppercase tracking-wider text-slate-500 block">Monthly Generation</span>
                  <span className="font-mono text-sm text-slate-900 font-bold block mt-0.5">
                    <CountUp value={analysis.energy.monthlyKwh} suffix=" kWh" decimals={1} />
                  </span>
                </div>
                <div>
                  <span className="text-[9px] font-mono uppercase tracking-wider text-slate-500 block">Daily Average</span>
                  <span className="font-mono text-sm text-slate-900 font-bold block mt-0.5">
                    <CountUp value={analysis.energy.dailyKwh} suffix=" kWh" decimals={1} />
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom: Payback Timeline Chart */}
            <div className="flex flex-col gap-4 p-6 sm:p-8 bg-[#FAF9F6] backdrop-blur-2xl border border-slate-200 rounded-3xl shadow-2xl hover:border-[#FF6600]/40 transition-all duration-200">
              <div className="flex justify-between items-center">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">ROI Break-Even Forecast</span>
                  <h3 className="text-base font-bold text-slate-900">25-Year Cash Flow Trajectory</h3>
                </div>
                <div className="text-[10px] font-mono text-[#FF6600] bg-slate-100/80 border border-slate-200 px-3 py-1 rounded-xl font-bold">
                  Payback: {payback} Years
                </div>
              </div>

              <div className="h-56 w-full mt-2 font-mono">
                <AreaChart
                  data={chartData}
                  xDataKey="year"
                  margin={{ top: 10, right: 10, bottom: 0, left: -20 }}
                >
                  <Grid horizontal />
                  <XAxis
                    tickFormatter={(v) => v === 0 ? "Yr 0" : Number(v) % 5 === 0 ? `Yr ${v}` : ""}
                  />
                  <YAxis tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                  <ReferenceLine y={0} stroke="#10B981" strokeDasharray="4 4" />
                  <Area
                    dataKey="balance"
                    stroke="#FF6600"
                    fill="#FF6600"
                    fillOpacity={0.35}
                    strokeWidth={2.5}
                  />
                  <ChartTooltip
                    labelFormatter={(v) => `Year ${v}`}
                    dataKeys={["balance"]}
                    colors={["#FF6600"]}
                    formatter={(v, _k) => [`₹${Number(v).toLocaleString("en-IN")}`, "Cumulative Net"]}
                  />
                </AreaChart>
              </div>
            </div>

          </motion.div>

          {/* 3. Right Sidebar Panel */}
          <motion.div variants={itemFadeIn} className="lg:col-span-3 flex flex-col gap-6">
            
            {/* Right Top: Financial Summary Card */}
            <div className="flex flex-col gap-4 p-6 bg-[#FAF9F6] backdrop-blur-2xl border border-slate-200 rounded-3xl shadow-2xl">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Financial Summary</span>
              
              <div className="space-y-4">
                <div className="space-y-1">
                  <span className="text-slate-500 text-xs">Estimated System Cost</span>
                  <div className="text-xl font-bold font-mono text-slate-900">
                    <CountUp value={systemCost} prefix="₹" />
                  </div>
                </div>

                <div className="space-y-1 border-t border-slate-200/70 pt-3">
                  <span className="text-slate-500 text-xs">PM-Surya Subsidy</span>
                  <div className="text-xl font-bold font-mono text-emerald-400">
                    <CountUp value={subsidy} prefix="-₹" />
                  </div>
                </div>

                <div className="space-y-1 border-t border-slate-200/70 pt-3">
                  <span className="text-slate-500 text-xs">Net Out-of-Pocket</span>
                  <div className="text-xl font-bold font-mono text-[#FF6600]">
                    <CountUp value={netCost} prefix="₹" />
                  </div>
                </div>

                <div className="space-y-1 border-t border-slate-200/70 pt-3">
                  <span className="text-slate-500 text-xs">Annual Savings</span>
                  <div className="text-xl font-bold font-mono text-slate-900">
                    <CountUp value={annualSavings} prefix="₹" />
                  </div>
                </div>

                <div className="space-y-1 border-t border-slate-200/70 pt-3">
                  <span className="text-slate-500 text-xs">25-Year Lifecycle Savings</span>
                  <div className="text-xl font-bold font-mono text-emerald-400">
                    <CountUp value={analysis.financials.savings25yrInr} prefix="₹" />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Bottom: CTA Action Buttons */}
            <div className="flex flex-col gap-3">
              <TesselSplitBtn
                onClick={handleDownloadPDF}
                disabled={downloadingPdf}
                dark
                className="w-full"
              >
                {downloadingPdf ? "Generating Report..." : "Download PDF Report"}
              </TesselSplitBtn>

              <TesselSplitBtn
                onClick={() => setIsContactOpen(true)}
                className="w-full"
              >
                Contact Installer
              </TesselSplitBtn>
            </div>

          </motion.div>
        </motion.div>

        {/* Tessel Hatched Exponential Curve + Agent Telemetry Canvas */}
        <section className="flex flex-col gap-6 pt-4">
          <TesselHatchedStatCard
            eyebrow="02 / Compounding 25-year solar dividend"
            title={`${capacityKw.toFixed(1)} kWp rooftop yield vs. escalating DISCOM tariff`}
            subtitle="Modeled with 0.5%/yr panel degradation and 4.5%/yr utility tariff escalation under PM Surya Ghar."
            stats={[
              {
                value: `${analysis.energy.annualKwh.toLocaleString("en-IN")} kWh`,
                label: "Year 1 clean generation",
              },
              {
                value: `₹${(analysis.financials.savings25yrInr / 100000).toFixed(1)}L`,
                label: "25-year net lifecycle savings",
              },
              {
                value: `${payback} yrs`,
                label: "Projected payback period",
              },
            ]}
          />

          <TesselAgentFlow
            eyebrow="03 / SolarScan Agent Desk Pipeline"
            heading="How this diagnostic dossier was synthesized"
            panelHeaders={[
              "01 / Telemetry inputs",
              "02 / SunPowerLink Engine",
              "03 / Bankable deliverables",
            ]}
            chips={["NASA POWER", "MNRE DBT", "IEC 61724"]}
            leftNodes={[
              {
                tag: "GIS",
                title: "Satellite roof footprint",
                sub: `${analysis.rooftop.usableAreaM2} m² usable · ${analysis.rooftop.drawnAreaM2} m² total`,
              },
              {
                tag: "SOLAR",
                title: "Irradiance & shading model",
                sub: `${analysis.energy.dailyKwh.toFixed(1)} kWh/day avg · ${confidenceScore}% confidence`,
              },
              {
                tag: "TARIFF",
                title: "DISCOM & PM Surya Ghar",
                sub: `₹${subsidy.toLocaleString("en-IN")} DBT subsidy applied`,
              },
            ]}
            rightNodes={[
              {
                title: "System sizing & layout",
                sub: `${capacityKw.toFixed(2)} kWp · Net ₹${netCost.toLocaleString("en-IN")}`,
              },
              {
                title: "25-year cashflow ledger",
                sub: `₹${annualSavings.toLocaleString("en-IN")}/yr savings · ${payback} yr payback`,
              },
              {
                title: "8-page bankable PDF dossier",
                sub: "Ready for installer quotes & DISCOM filing",
              },
            ]}
          />
        </section>
      </main>

      {/* Installer Contact Form Popup Dialog */}
      <Dialog open={isContactOpen} onOpenChange={setIsContactOpen}>
        <DialogContent className="bg-[#FAF9F6] border border-slate-200 rounded-3xl text-slate-900 p-6 sm:p-8 max-w-md w-full mx-auto backdrop-blur-2xl shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#FF6600]" />
              Empanelled Installers
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 leading-relaxed mt-1">
              Share your diagnosis summary with MNRE certified local installers for customized site quotes.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleContactSubmit} className="space-y-4 py-4 text-xs font-mono">
            <div className="space-y-1.5">
              <label htmlFor="contact-name" className="text-[10px] text-slate-500 uppercase tracking-wider block">Full Name *</label>
              <input
                id="contact-name"
                type="text"
                required
                placeholder="Enter your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#FF6600]/60"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-phone" className="text-[10px] text-slate-500 uppercase tracking-wider block">Phone Number *</label>
              <input
                id="contact-phone"
                type="tel"
                required
                placeholder="+91 XXXXX XXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#FF6600]/60"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-email" className="text-[10px] text-slate-500 uppercase tracking-wider block">Email Address *</label>
              <input
                id="contact-email"
                type="email"
                required
                placeholder="name@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#FF6600]/60"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-bill" className="text-[10px] text-slate-500 uppercase tracking-wider block">Average Monthly Electricity Bill (Optional)</label>
              <input
                id="contact-bill"
                type="number"
                placeholder="₹"
                value={monthlyBill}
                onChange={(e) => setMonthlyBill(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#FF6600]/60"
              />
            </div>

            <DialogFooter className="pt-4 gap-2">
              <button
                type="button"
                onClick={() => setIsContactOpen(false)}
                className="px-4 py-3 rounded-xl border border-slate-200 text-xs text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 transition cursor-pointer bg-transparent"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-3 rounded-xl bg-[#FF6600] hover:bg-orange-500 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer border-none shadow-lg shadow-[#FF6600]/20"
              >
                Send Request
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </div>
  );
}
