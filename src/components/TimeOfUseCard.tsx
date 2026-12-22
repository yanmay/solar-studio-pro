import { useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Grid,
  ChartTooltip,
} from "@/components/charts";
import { Clock, Lightbulb, TrendingUp, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { buildTimeOfUse } from "@/lib/time-of-use";

interface Props {
  dailyGenKwh: number;
  dailyLoadKwh?: number;
  lat?: number;
}

const TimeOfUseCard = ({ dailyGenKwh, dailyLoadKwh, lat }: Props) => {
  const load = dailyLoadKwh ?? dailyGenKwh;
  const result = useMemo(() => buildTimeOfUse(dailyGenKwh, load, lat ?? 20), [dailyGenKwh, load, lat]);

  const chartData = result.curve
    .filter((_, i) => i % 2 === 0)
    .map((c) => ({
      hour: c.hour,
      label: `${Math.floor(c.hour).toString().padStart(2, "0")}:${(c.hour % 1) * 60 === 30 ? "30" : "00"}`,
      gen: c.genKwh * 2,
      load: c.loadKwh * 2,
      self: c.selfKwh * 2,
    }));

  const peakIdx = chartData.reduce((best, d, i) => (d.self > chartData[best].self ? i : best), 0);
  const peakStart = Math.max(0, peakIdx - 2);
  const peakEnd = Math.min(chartData.length - 1, peakIdx + 2);

  return (
    <div
      className="bg-[#fffdf8] border border-[#17140f]/20 rounded-xl p-6 sm:p-8 mb-8 text-[#17140f] shadow-[0_20px_50px_-28px_rgba(60,30,10,0.22)] transition-all duration-300 relative overflow-hidden"
      role="region"
      aria-label="Time-of-use scheduling"
    >
      <div className="flex items-center gap-2.5 mb-1.5">
        <div className="w-9 h-9 rounded-lg bg-[#e5452b]/10 border border-[#e5452b]/25 text-[#e5452b] flex items-center justify-center">
          <Clock className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#17140f] tracking-tight">When To Use Your Power</h2>
          <p className="text-xs text-[#6d665a]">
            24-hour load vs generation curve. Shift heavy appliances (AC, EV, Geyser) into peak hours.
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-6">
        <div className="rounded-lg bg-[#f5f1e8] border border-[#2a9a63]/30 p-4">
          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#1e5c3e]">
            <TrendingUp className="w-3.5 h-3.5 text-[#2a9a63]" /> Self-Use Ratio
          </div>
          <div className="font-mono text-2xl font-bold text-[#2a9a63] mt-1">{result.selfConsumptionPct}%</div>
          <div className="text-[10px] font-mono text-[#6d665a] mt-0.5">Of total solar generation</div>
        </div>

        <div className="rounded-lg bg-[#f5f1e8] border border-[#0284c7]/25 p-4">
          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#0369a1]">
            <ArrowUpFromLine className="w-3.5 h-3.5 text-[#0284c7]" /> Grid Export
          </div>
          <div className="font-mono text-2xl font-bold text-[#0369a1] mt-1">{result.gridExportKwh} kWh</div>
          <div className="text-[10px] font-mono text-[#6d665a] mt-0.5">Surplus sent to DISCOM / day</div>
        </div>

        <div className="rounded-lg bg-[#f5f1e8] border border-[#e5452b]/30 p-4">
          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#c9341c]">
            <ArrowDownToLine className="w-3.5 h-3.5 text-[#e5452b]" /> Grid Import
          </div>
          <div className="font-mono text-2xl font-bold text-[#e5452b] mt-1">{result.gridImportKwh} kWh</div>
          <div className="text-[10px] font-mono text-[#6d665a] mt-0.5">Night/cloudy draw / day</div>
        </div>
      </div>

      {/* Chart legend */}
      <div className="flex items-center justify-end gap-5 text-xs font-mono mb-2">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#e5452b]" />
          <span className="text-[#4a443b]">Solar Generation</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0284c7]" />
          <span className="text-[#4a443b]">House Load</span>
        </div>
      </div>

      {/* Chart */}
      <div className="w-full h-[230px] sm:h-[270px]">
        <AreaChart
          data={chartData}
          xDataKey="hour"
          margin={{ top: 12, right: 16, bottom: 24, left: 52 }}
        >
          <Grid horizontal />
          <XAxis
            numTicks={6}
            tickFormatter={(h) =>
              `${Math.floor(Number(h)).toString().padStart(2, "0")}:00`
            }
          />
          <YAxis
            tickFormatter={(v) => `${Number(v).toFixed(1)} kW`}
          />
          <Area
            dataKey="gen"
            stroke="#e5452b"
            fill="#e5452b"
            fillOpacity={0.28}
            strokeWidth={2}
          />
          <Area
            dataKey="load"
            stroke="#0284c7"
            fill="#0284c7"
            fillOpacity={0.18}
            strokeWidth={2}
          />
          <ChartTooltip
            dataKeys={["gen", "load"]}
            colors={["#e5452b", "#0284c7"]}
            labelFormatter={(h) => {
              const hr = Math.floor(Number(h));
              const m = Math.round((Number(h) % 1) * 60);
              return `Time: ${hr.toString().padStart(2, "0")}:${m === 30 ? "30" : "00"}`;
            }}
            formatter={(v, k) => [
              `${Number(v).toFixed(2)} kW`,
              k === "gen" ? "Solar Generation" : "House Load",
            ]}
          />
        </AreaChart>
      </div>

      {/* Recommendation Footer */}
      <div className="mt-4 pt-4 border-t border-[#17140f]/12 flex items-center gap-2 text-xs text-[#1e5c3e] font-mono">
        <Lightbulb className="w-4 h-4 shrink-0 text-[#2a9a63]" />
        <span>
          Optimal window: Run Heavy loads between {chartData[peakStart]?.label} – {chartData[peakEnd]?.label} for maximum self-consumption.
        </span>
      </div>
    </div>
  );
};

export default TimeOfUseCard;
