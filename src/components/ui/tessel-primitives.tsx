import * as React from "react";
import { Link } from "react-router-dom";

const useIso = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

const reduced = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function SunPowerMark({
  size = 26,
  inverted = false,
}: {
  size?: number;
  inverted?: boolean;
}) {
  return (
    <svg
      width={size}
      height={Math.round(size * 0.78)}
      viewBox="18 26 64 45"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M 21.5 67 L 58.5 30 L 76.5 48 L 67.1 48 L 58.5 39.4 L 30.9 67 Z"
        fill={inverted ? "#FFFFFF" : "#17140f"}
      />
      <polygon points="55,49 65.5,49 57.5,57 47,57" fill="#FF6600" />
      <polygon points="67.5,49 78,49 70,57 59.5,57" fill="#FF6600" />
      <polygon points="47,59 57.5,59 49.5,67 39,67" fill="#FF6600" />
    </svg>
  );
}

export function TesselArrow() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="ts-btn-svg">
      <path
        d="M1.5 6h8.2M6.6 2.6L10 6 6.6 9.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TesselCheck() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2.4 6.3l2.4 2.3 4.8-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TesselSplitBtn({
  to,
  href,
  onClick,
  type = "button",
  dark = false,
  disabled = false,
  className = "",
  children,
}: {
  to?: string;
  href?: string;
  onClick?: (e: React.MouseEvent) => void;
  type?: "button" | "submit";
  dark?: boolean;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const cls = `ts-split-btn ${dark ? "ts-split-btn--dark" : ""} ${className}`.trim();
  const inner = (
    <>
      <span className="ts-split-btn__l">{children}</span>
      <span className="ts-split-btn__a">
        <TesselArrow />
      </span>
    </>
  );

  if (to) {
    return (
      <Link to={to} onClick={onClick} className={cls}>
        {inner}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} onClick={onClick} className={cls}>
        {inner}
      </a>
    );
  }
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

export function TesselDossierPanel({
  leftLabel,
  centerLabel,
  rightLabel,
  children,
  className = "",
}: {
  leftLabel: string;
  centerLabel?: string;
  rightLabel?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`border border-[#17140f]/20 bg-[#fffdf8] ${className}`}>
      <div className="grid grid-cols-3 border-b border-[#17140f]/12 px-5 py-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6d665a]">
        <span>{leftLabel}</span>
        <span className="text-center">{centerLabel || ""}</span>
        <span className="text-right">{rightLabel || ""}</span>
      </div>
      <div>{children}</div>
    </div>
  );
}

/* ------------------------------------------- Reusable Agent Canvas Diagram */

export interface AgentFlowNode {
  tag?: string;
  title: string;
  sub?: string;
}

function makeConnector(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  vertical: boolean
): string {
  const r = (n: number) => Math.round(n * 10) / 10;
  if (vertical) {
    const m = (y2 - y1) / 2;
    return `M${r(x1)} ${r(y1)}C${r(x1)} ${r(y1 + m)} ${r(x2)} ${r(y2 - m)} ${r(x2)} ${r(y2)}`;
  }
  const m = (x2 - x1) / 2;
  return `M${r(x1)} ${r(y1)}C${r(x1 + m)} ${r(y1)} ${r(x2 - m)} ${r(y2)} ${r(x2)} ${r(y2)}`;
}

export function TesselAgentFlow({
  eyebrow = "01 / Agent Telemetry Pipeline",
  heading,
  panelHeaders = ["01 / Inputs arrive", "02 / SolarScan Agent Desk", "03 / Validated outputs"],
  chips = ["Scan", "Model", "Verify"],
  leftNodes,
  rightNodes,
}: {
  eyebrow?: string;
  heading?: string;
  panelHeaders?: [string, string, string];
  chips?: string[];
  leftNodes: AgentFlowNode[];
  rightNodes: AgentFlowNode[];
}) {
  const box = React.useRef<HTMLDivElement | null>(null);
  const hub = React.useRef<HTMLDivElement | null>(null);
  const lefts = React.useRef<(HTMLDivElement | null)[]>([]);
  const rights = React.useRef<(HTMLDivElement | null)[]>([]);
  const [wires, setWires] = React.useState<
    { id: string; d: string; delay: number; px: number; py: number }[]
  >([]);
  const [size, setSize] = React.useState({ w: 960, h: 320 });
  const [hot, setHot] = React.useState("");
  const [visible, setVisible] = React.useState(false);
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");

  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (reduced() || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useIso(() => {
    const el = box.current;
    if (!el) return;
    const at = (n: HTMLElement) => {
      let x = 0,
        y = 0;
      let c: HTMLElement | null = n;
      while (c && c !== el) {
        x += c.offsetLeft;
        y += c.offsetTop;
        c = c.offsetParent as HTMLElement | null;
      }
      return {
        left: x,
        top: y,
        right: x + n.offsetWidth,
        bottom: y + n.offsetHeight,
        width: n.offsetWidth,
        height: n.offsetHeight,
      };
    };
    const measure = () => {
      const w = el.offsetWidth;
      const hBox = el.offsetHeight;
      const h = hub.current ? at(hub.current) : null;
      if (!h || w < 10) return;
      const firstL = lefts.current[0] ? at(lefts.current[0]) : null;
      const vertical = !firstL || firstL.right > h.left;
      const out: { id: string; d: string; delay: number; px: number; py: number }[] = [];

      lefts.current.forEach((n, i) => {
        if (!n) return;
        const r = at(n);
        const d = vertical
          ? makeConnector(r.left + r.width / 2, r.bottom, h.left + h.width / 2, h.top, true)
          : makeConnector(r.right, r.top + r.height / 2, h.left, h.top + h.height / 2, false);
        out.push({
          id: "L" + i,
          d,
          delay: i * 0.1,
          px: vertical ? r.left + r.width / 2 : r.right,
          py: vertical ? r.bottom : r.top + r.height / 2,
        });
      });

      rights.current.forEach((n, i) => {
        if (!n) return;
        const r = at(n);
        const d = vertical
          ? makeConnector(h.left + h.width / 2, h.bottom, r.left + r.width / 2, r.top, true)
          : makeConnector(h.right, h.top + h.height / 2, r.left, r.top + r.height / 2, false);
        out.push({
          id: "R" + i,
          d,
          delay: 0.45 + i * 0.1,
          px: vertical ? r.left + r.width / 2 : r.left,
          py: vertical ? r.top : r.top + r.height / 2,
        });
      });

      setSize({ w: Math.round(w), h: Math.round(hBox) });
      setWires(out);
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [leftNodes.length, rightNodes.length]);

  return (
    <div className="w-full">
      {eyebrow && (
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6d665a]">
          {eyebrow}
        </p>
      )}
      {heading && (
        <h2 className="mt-2.5 text-2xl sm:text-3xl font-medium tracking-[-0.03em] text-[#17140f]">
          {heading}
        </h2>
      )}

      <div className="mt-5 border border-[#17140f]/20 bg-[#fffdf8]/75">
        <div className="hidden sm:grid grid-cols-3 border-b border-[#17140f]/12 px-5 py-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6d665a]">
          <span>{panelHeaders[0]}</span>
          <span className="text-center">{panelHeaders[1]}</span>
          <span className="text-right">{panelHeaders[2]}</span>
        </div>

        <div
          ref={box}
          onPointerLeave={() => setHot("")}
          className={`relative grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_140px_minmax(0,1fr)] items-center gap-8 md:gap-5 p-5 sm:p-7 ${
            visible ? "ts-flow-in" : ""
          }`}
        >
          <svg
            className="pointer-events-none absolute left-0 top-0 overflow-visible"
            width={size.w}
            height={size.h}
            viewBox={`0 0 ${size.w} ${size.h}`}
            aria-hidden="true"
          >
            {wires.map((w) => (
              <path
                key={w.id}
                id={uid + w.id}
                d={w.d}
                pathLength={1}
                className={`ts-flow-wire ${hot === w.id ? "is-hot" : ""}`}
                style={{ transitionDelay: `${0.2 + w.delay}s` }}
              />
            ))}
            {wires.map((w) => (
              <circle
                key={w.id}
                cx={w.px}
                cy={w.py}
                r="3.2"
                fill="#f5f1e8"
                stroke="#e5452b"
                strokeWidth="1.2"
              />
            ))}
            {visible && !reduced() && (
              <g fill="#e5452b" opacity="0.9">
                {wires.map((w, i) => (
                  <circle key={w.id} r="3">
                    <animateMotion
                      dur="2.6s"
                      begin={`${(w.id[0] === "L" ? 0.6 : 1.5) + (i % 4) * 0.35}s`}
                      repeatCount="indefinite"
                    >
                      <mpath href={`#${uid + w.id}`} />
                    </animateMotion>
                  </circle>
                ))}
              </g>
            )}
          </svg>

          {/* Left Input Column */}
          <div className="relative z-10 flex flex-col gap-3.5 md:max-w-[270px]">
            {leftNodes.map((node, i) => (
              <div
                key={node.title}
                ref={(n) => {
                  lefts.current[i] = n;
                }}
                onPointerEnter={() => setHot("L" + i)}
                className="flex items-center gap-3 border border-[#17140f]/20 bg-[#fffdf8] px-3.5 py-2.5 transition-all hover:border-[#e5452b]"
              >
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[4px] bg-[#2a9a63]/15 text-[#2a9a63] font-mono text-[10px] font-bold">
                  0{i + 1}
                </span>
                <div className="min-w-0">
                  {node.tag && (
                    <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#6d665a]">
                      {node.tag}
                    </div>
                  )}
                  <div className="text-[13px] font-medium tracking-[-0.01em] text-[#17140f] truncate">
                    {node.title}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Center Agent Hub */}
          <div className="relative z-10 flex flex-col items-center gap-3">
            <div
              ref={hub}
              className="relative flex h-[74px] w-[74px] items-center justify-center rounded-[14px] bg-[#17140f] shadow-[0_0_0_9px_rgba(229,69,43,0.12),0_16px_34px_-12px_rgba(23,20,15,0.45)]"
            >
              <SunPowerMark size={36} inverted />
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              {chips.map((c) => (
                <span
                  key={c}
                  className="whitespace-nowrap border border-[#17140f]/20 bg-[#fffdf8] px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#6d665a]"
                >
                  • {c}
                </span>
              ))}
            </div>
          </div>

          {/* Right Output Column */}
          <div className="relative z-10 flex flex-col gap-3 md:justify-self-end md:w-full md:max-w-[290px]">
            {rightNodes.map((node, i) => (
              <div
                key={node.title}
                ref={(n) => {
                  rights.current[i] = n;
                }}
                onPointerEnter={() => setHot("R" + i)}
                className="flex items-center justify-between gap-3 border border-[#17140f]/20 bg-[#fffdf8] px-3.5 py-2.5 transition-all hover:border-[#e5452b]"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-medium tracking-[-0.01em] text-[#17140f]">
                    {node.title}
                  </div>
                  {node.sub && (
                    <div className="text-[11.5px] text-[#6d665a] truncate">{node.sub}</div>
                  )}
                </div>
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#2a9a63]/15 text-[#2a9a63]">
                  <TesselCheck />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- Reusable Hatched Exponential Curve Card */

function buildHatch(n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    out.push(0.05 + (0.91 * (Math.exp(3.0 * t) - 1)) / (Math.exp(3.0) - 1));
  }
  return out;
}

export function TesselHatchedStatCard({
  eyebrow = "By the numbers",
  title,
  subtitle,
  stats,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  stats: { value: string; label: string }[];
}) {
  const bars = React.useMemo(() => buildHatch(96), []);
  const gid = "tsh" + React.useId().replace(/[^a-zA-Z0-9]/g, "");

  return (
    <div className="relative overflow-hidden border border-[#17140f]/20 bg-gradient-to-br from-[#fffdf8] to-[#f8e7d8] p-6 sm:p-10">
      <svg
        className="pointer-events-none absolute bottom-0 right-0 h-[78%] w-full text-[#e5452b] opacity-80"
        viewBox="0 0 960 320"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity=".48" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".04" />
          </linearGradient>
        </defs>
        <g fill={`url(#${gid})`}>
          {bars.map((b, i) => (
            <rect key={i} x={i * 10 + 2} y={320 - b * 320} width="1.4" height={b * 320} />
          ))}
        </g>
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          vectorEffect="non-scaling-stroke"
          d={
            `M0 ${(320 - bars[0] * 320).toFixed(1)}` +
            bars.map((b, i) => `L${i * 10 + 2.7} ${(320 - b * 320).toFixed(1)}`).join("")
          }
        />
      </svg>

      <div className="relative z-10 max-w-xl">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6d665a]">
          {eyebrow}
        </p>
        <h3 className="mt-2.5 text-xl sm:text-2xl font-medium tracking-[-0.025em] text-[#17140f]">
          <span>{title}</span>{" "}
          {subtitle && <span className="text-[#6d665a]">{subtitle}</span>}
        </h3>

        <dl className="mt-7 grid grid-cols-2 sm:grid-cols-4 gap-5">
          {stats.map((s) => (
            <div key={s.label} className="border-l border-[#17140f]/25 pl-3.5">
              <dt className="text-2xl sm:text-3xl font-medium tracking-[-0.035em] text-[#17140f] tabular-nums">
                {s.value}
              </dt>
              <dd className="mt-1 text-xs text-[#6d665a] leading-snug">{s.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

