import { useState, useEffect, useRef } from "react";
import { TrendingUp, Clock, Wallet, Loader2, Sun } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { useScanStore } from "@/hooks/use-scan-store";
import { getDiscomRate } from "@/lib/discom-rates";
import { useToast } from "@/hooks/use-toast";
import {
  calcAnnualEnergy,
  calcAnnualSavings,
  calcSystemCost,
  calcSubsidyInr,
  calcPaybackYears,
  calcFinancials
} from "@/lib/solar-calc";
import { ELECTRICITY_RATE_INR } from "@/lib/solar-defaults";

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
      const easedProgress = progress * (2 - progress);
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

export default function SolarSimulator() {
  const { fullAnalysis } = useScanStore();
  const { toast } = useToast();

  const defaultCapacity = fullAnalysis?.energy.installedCapacityKw || 5;
  const defaultRate = fullAnalysis?.financials.electricityRateInr || ELECTRICITY_RATE_INR;
  const defaultShading = fullAnalysis?.computedShadingLoss ? Math.round(fullAnalysis.computedShadingLoss * 100) : 10;
  const peakSunHours = fullAnalysis?.energy.peakSunHoursDaily || 5.0;

  const [capacity, setCapacity] = useState(defaultCapacity);
  const [rate, setRate] = useState(defaultRate);
  const [shading, setShading] = useState(defaultShading);

  const [annualSavings, setAnnualSavings] = useState(0);
  const [paybackYears, setPaybackYears] = useState(0);
  const [totalSavings25Yr, setTotalSavings25Yr] = useState(0);
  const [calculating, setCalculating] = useState(false);

  const stateName = fullAnalysis?.location?.label
    ? (fullAnalysis.location.label.split(",").slice(-2, -1)[0]?.trim() || "India")
    : "India";
  const stateRate = getDiscomRate(stateName) || ELECTRICITY_RATE_INR;

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runSimulationCalculation = (capVal: number, rateVal: number, shadVal: number) => {
    setCalculating(true);
    if (timerRef.current) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(() => {
      try {
        const annualKwh = calcAnnualEnergy(capVal, peakSunHours, "auto", shadVal / 100);
        const savings = calcAnnualSavings(annualKwh, rateVal);
        const cost = calcSystemCost(capVal);
        const subsidy = calcSubsidyInr(capVal);
        const netCost = Math.max(0, cost - subsidy);

        const payback = calcPaybackYears(netCost, savings);
        const financials = calcFinancials(annualKwh, rateVal);

        setAnnualSavings(savings);
        setPaybackYears(payback);
        setTotalSavings25Yr(financials.yr25);
      } catch (err: any) {
        toast({
          title: "Calculation Error",
          description: err.message || "Failed to update financial estimates.",
          variant: "destructive"
        });
      } finally {
        setCalculating(false);
      }
    }, 150);
  };

  useEffect(() => {
    runSimulationCalculation(capacity, rate, shading);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [capacity, rate, shading]);

  const rateMin = 4;
  const rateMax = 15;
  const stateRatePercent = Math.max(0, Math.min(100, ((stateRate - rateMin) / (rateMax - rateMin)) * 100));

  const getSunColor = () => {
    if (shading <= 10) return "text-[#e5452b]";
    if (shading <= 25) return "text-amber-600";
    return "text-[#6d665a]";
  };

  return (
    <div className="w-full p-6 md:p-8 bg-[#fffdf8] border border-[#17140f]/20 rounded-xl text-[#17140f]">
      <div className="flex flex-col gap-6">
        <div className="flex justify-between items-center pb-4 border-b border-[#17140f]/12">
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6d665a]">Interactive Tool</span>
            <h2 className="text-xl font-bold text-[#17140f] tracking-tight">
              Solar Financial <span className="text-[#e5452b] font-serif italic">Simulator</span>
            </h2>
          </div>
          {calculating && (
            <div className="flex items-center gap-2 text-xs font-mono text-[#e5452b]">
              <Loader2 className="w-4 h-4 animate-spin text-[#e5452b]" />
              <span>Simulating...</span>
            </div>
          )}
        </div>

        <div className="flex flex-col lg:flex-row gap-8 items-stretch">
          <div className="flex-1 flex flex-col gap-8">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <label htmlFor="sim-size" className="text-xs font-semibold text-[#17140f]">System Size</label>
                <span className="font-mono text-sm text-[#e5452b] font-bold">
                  {capacity.toFixed(1)} kWp
                </span>
              </div>
              <div className="relative pt-1 px-1">
                <Slider
                  id="sim-size"
                  aria-label="System Size in Kilowatts"
                  min={1}
                  max={15}
                  step={0.5}
                  value={[capacity]}
                  onValueChange={(val) => setCapacity(val[0])}
                  className="cursor-pointer"
                />
              </div>
              <div className="flex justify-between text-[9px] font-mono text-[#6d665a]">
                <span>1 kWp</span>
                <span>8 kWp</span>
                <span>15 kWp</span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <label htmlFor="sim-rate" className="text-xs font-semibold text-[#17140f]">Your Electricity Rate</label>
                <span className="font-mono text-sm text-[#e5452b] font-bold">
                  ₹{rate.toFixed(1)} / kWh
                </span>
              </div>
              <div className="relative pt-1 px-1">
                <div
                  style={{ left: `${stateRatePercent}%` }}
                  className="absolute top-2 w-0.5 h-3 bg-[#e5452b] z-10 pointer-events-none group"
                  title={`${stateName} Average: ₹${stateRate}`}
                >
                  <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[8px] font-mono text-[#c9341c] whitespace-nowrap">
                    Avg (₹{stateRate})
                  </span>
                </div>
                <Slider
                  id="sim-rate"
                  aria-label="Electricity tariff rate in Rupees per Kilowatt hour"
                  min={rateMin}
                  max={rateMax}
                  step={0.5}
                  value={[rate]}
                  onValueChange={(val) => setRate(val[0])}
                  className="cursor-pointer"
                />
              </div>
              <div className="flex justify-between text-[9px] font-mono text-[#6d665a] pt-2">
                <span>₹{rateMin}</span>
                <span>₹10</span>
                <span>₹{rateMax}</span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-1.5">
                  <Sun className={`w-4 h-4 transition-all duration-300 ${getSunColor()}`} />
                  <label htmlFor="sim-shading" className="text-xs font-semibold text-[#17140f]">Shading/Loss Estimate</label>
                </div>
                <span className="font-mono text-sm text-[#e5452b] font-bold">
                  {shading}% Loss
                </span>
              </div>
              <div className="relative pt-1 px-1">
                <Slider
                  id="sim-shading"
                  aria-label="Shading and system power loss estimate percentage"
                  min={0}
                  max={40}
                  step={5}
                  value={[shading]}
                  onValueChange={(val) => setShading(val[0])}
                  className="cursor-pointer"
                />
              </div>
              <div className="flex justify-between text-[9px] font-mono text-[#6d665a]">
                <span>0% (Full Sun)</span>
                <span>20% (Partial Shade)</span>
                <span>40% (Heavy Shade)</span>
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col md:flex-row lg:flex-col gap-4 justify-between">
            <div className="flex-1 p-5 rounded-xl border border-[#17140f]/16 bg-[#f5f1e8] flex flex-col gap-1.5 relative overflow-hidden">
              <div className="absolute top-4 right-4 text-[#2a9a63] bg-[#c4ecd6] p-2 rounded-lg">
                <TrendingUp className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#6d665a]">Annual Savings</span>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-[#2a9a63] mt-1 tracking-tight">
                <CountUp value={annualSavings} prefix="₹" suffix=" / yr" />
              </div>
              <span className="text-[10px] font-mono text-[#6d665a]">Offset utility bill cash flow</span>
            </div>

            <div className="flex-1 p-5 rounded-xl border border-[#17140f]/16 bg-[#f5f1e8] flex flex-col gap-1.5 relative overflow-hidden">
              <div className="absolute top-4 right-4 text-[#c9341c] bg-[#e5452b]/12 p-2 rounded-lg">
                <Clock className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#6d665a]">Payback Period</span>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-[#17140f] mt-1 tracking-tight">
                <CountUp value={paybackYears} suffix=" Years" decimals={1} />
              </div>
              <span className="text-[10px] font-mono text-[#6d665a]">CapEx amortization speed</span>
            </div>

            <div className="flex-1 p-5 rounded-xl border border-[#17140f]/16 bg-[#f5f1e8] flex flex-col gap-1.5 relative overflow-hidden">
              <div className="absolute top-4 right-4 text-[#e5452b] bg-[#e5452b]/12 p-2 rounded-lg">
                <Wallet className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#6d665a]">25-Year Total Dividend</span>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-[#17140f] mt-1 tracking-tight">
                <CountUp value={totalSavings25Yr} prefix="₹" />
              </div>
              <span className="text-[10px] font-mono text-[#6d665a]">Lifecycle system net dividend</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
