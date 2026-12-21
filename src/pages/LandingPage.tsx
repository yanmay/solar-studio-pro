import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { DesignStudioShowcase } from "@/components/marketplace/DesignStudioShowcase";
import {
  SolarQuoteWizardModal,
  type SolarQuoteIntake,
} from "@/components/solar/SolarQuoteWizardModal";

const SANS = '"Inter","Helvetica Neue",Helvetica,Arial,system-ui,sans-serif';
const MONO = 'ui-monospace,"JetBrains Mono","SF Mono",Menlo,Consolas,monospace';

const useIso = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

/* --------------------------------------------------------- pure motion math */

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function damp(cur: number, target: number, dt: number, tau: number): number {
  return cur + (target - cur) * (1 - Math.exp(-dt / tau));
}

export function readProgress(top: number, bottom: number, vh: number): number {
  const start = vh * 0.9;
  const end = vh * 0.55;
  const span = start - end + (bottom - top);
  return clamp01((start - top) / span);
}

export function wordInk(p: number, i: number, n: number): number {
  return clamp01(p * (n + 4) - i);
}

export const PRE_MIN = 1.45;

export function preTarget(t: number, ready: boolean): number {
  const k = clamp01(t / PRE_MIN);
  const e = 1 - Math.pow(1 - k, 2.2);
  return ready ? e : Math.min(e, 0.86);
}

export function preCount(p: number): string {
  const n = Math.round(clamp01(p) * 100);
  return (n < 10 ? "00" : n < 100 ? "0" : "") + n;
}

export function easeOut(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

export function queueStates(k: number): string[] {
  const p = ((k % 3) + 3) % 3;
  return p === 0
    ? ["done", "done", "flag", "wait"]
    : p === 1
      ? ["done", "done", "work", "wait"]
      : ["done", "done", "done", "work"];
}

export function signOff(k: number): number {
  return ((k % 3) + 3) % 3 === 0 ? k + 1 : k;
}

export function stepFill(p: number, i: number, n: number): number {
  return clamp01(p * n - i);
}

export function activeSection(tops: number[], vh: number): number {
  let a = -1;
  for (let i = 0; i < tops.length; i++) if (tops[i] <= vh * 0.4) a = i;
  return a;
}

export function connector(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  vertical: boolean
): string {
  const r = (n: number) => Math.round(n * 10) / 10;
  if (vertical) {
    const m = (y2 - y1) / 2;
    return (
      "M" +
      r(x1) +
      " " +
      r(y1) +
      "C" +
      r(x1) +
      " " +
      r(y1 + m) +
      " " +
      r(x2) +
      " " +
      r(y2 - m) +
      " " +
      r(x2) +
      " " +
      r(y2)
    );
  }
  const m = (x2 - x1) / 2;
  return (
    "M" +
    r(x1) +
    " " +
    r(y1) +
    "C" +
    r(x1 + m) +
    " " +
    r(y1) +
    " " +
    r(x2 - m) +
    " " +
    r(y2) +
    " " +
    r(x2) +
    " " +
    r(y2)
  );
}

export function hatch(n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    out.push(0.04 + (0.92 * (Math.exp(3.1 * t) - 1)) / (Math.exp(3.1) - 1));
  }
  return out;
}

const reduced = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* -------------------------------------------------------------------- icons */

function Mark({
  size = 26,
  inverted = false,
}: {
  size?: number;
  inverted?: boolean;
}) {
  return (
    <svg
      className="td-mark"
      width={size}
      height={Math.round(size * 0.78)}
      viewBox="18 26 64 45"
      fill="none"
      aria-hidden="true"
    >
      {/* SunPowerLink Roof Chevron */}
      <path
        d="M 21.5 67 L 58.5 30 L 76.5 48 L 67.1 48 L 58.5 39.4 L 30.9 67 Z"
        fill={inverted ? "#FFFFFF" : "#17140f"}
      />
      {/* SunPowerLink 3 Slanted Orange Solar Panels */}
      <polygon points="55,49 65.5,49 57.5,57 47,57" fill="#FF6600" />
      <polygon points="67.5,49 78,49 70,57 59.5,57" fill="#FF6600" />
      <polygon points="47,59 57.5,59 49.5,67 39,67" fill="#FF6600" />
    </svg>
  );
}

function Arrow() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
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

function Check() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path
        className="td-tick"
        pathLength={1}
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

function Glyph({ kind }: { kind: string }) {
  const p = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  if (kind === "pin")
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path d="M7 12.5s4-3.7 4-6.8a4 4 0 1 0-8 0c0 3.1 4 6.8 4 6.8z" {...p} />
        <circle cx="7" cy="5.7" r="1.4" {...p} />
      </svg>
    );
  if (kind === "bill")
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path d="M3 1.5h5l3 3v8H3z" {...p} />
        <path d="M8 1.5v3h3M5 7.5h4M5 9.8h2.6" {...p} />
      </svg>
    );
  if (kind === "ev")
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <rect x="2.2" y="3.2" width="8.6" height="7.6" rx="1.3" {...p} />
        <path d="M10.8 5.6h1.2v2.8h-1.2M6.8 5.2L5.3 7.2h2.2L6 9" {...p} />
      </svg>
    );
  if (kind === "array")
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <rect x="1.5" y="2" width="11" height="10" rx="1.4" {...p} />
        <path d="M1.5 6.8h11M5.2 2v10M8.8 2v10" {...p} />
      </svg>
    );
  if (kind === "dbt")
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path d="M2 5.2L7 2l5 3.2M3.2 5.5v5.5M7 5.5v5.5M10.8 5.5v5.5M2 11.5h10" {...p} />
      </svg>
    );
  if (kind === "loan")
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path d="M1.5 10.5c2.8 0 3.4-7 6-7s2.4 3.5 5 3.5" {...p} />
      </svg>
    );
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M2 7.5l3.2 3L12 3.5" {...p} />
    </svg>
  );
}

/* ------------------------------------------------------------------ content */

const NAV = [
  ["Agent Canvas", "#td-flow"],
  ["3D Studio", "#td-studio"],
  ["Process", "#td-steps"],
  ["Numbers", "#td-numbers"],
  ["Questions", "#td-faq"],
] as const;

const QUEUE = [
  {
    tag: "Pune · 5.5 kWp Rooftop",
    title: "NASA POWER irradiance & shadow pass",
    sub: { done: "Shipped · 8,140 kWh/yr yield modeled" },
  },
  {
    tag: "PM Surya Ghar · DBT",
    title: "Central ₹78K + State subsidy verified",
    sub: { done: "Shipped · subsidy stack locked" },
  },
  {
    tag: "Quote · 7% SBI Solar Loan",
    title: "10 × 550Wp ALMM TOPCon + ₹0-down EMI",
    sub: {
      flag: "Waiting on your sign-off",
      work: "Matching vetted MNRE installer",
      done: "Shipped · installer dossier dispatched",
    },
  },
  {
    tag: "DISCOM · Net-Metering",
    title: "Bidirectional meter packet prepared",
    sub: {
      wait: "Queued for 1-day install",
      work: "In progress · 3 of 4 DISCOM checks",
    },
  },
] as const;

const PARTNERS = [
  "NASA POWER API",
  "ISRO Bhuvan GIS",
  "PM Surya Ghar DBT",
  "MNRE ALMM Tier-1",
  "SBI 7% Surya Ghar Loan",
  "JanSamarth Portal",
  "LiFePO4 Hybrid Backup",
  "MSEDCL · BESCOM · UPNEDA",
];

const STATEMENT =
  "Most solar quotes hide behind inflated dealer markups and rooftop guesswork. SolarScan AI settles the satellite geometry, subsidies, and hardware pricing first, so your home goes from address to vetted local installation without a single sales visit.";

const LEFT = [
  { kind: "pin", tag: "Telemetry", title: "Rooftop coordinates & polygon" },
  { kind: "bill", tag: "Tariff sheet", title: "DISCOM slab & monthly bill" },
  { kind: "ev", tag: "Home load", title: "LiFePO4 outage & EV daily km" },
] as const;

const RIGHT = [
  { kind: "array", title: "3D Panel Array", sub: "550Wp TOPCon geometry & tilt" },
  { kind: "dbt", title: "Subsidy Stack", sub: "PM Surya Ghar + State top-up" },
  { kind: "loan", title: "₹0-Down EMI", sub: "7% SBI loan vs cash payback" },
  { kind: "ship", title: "MNRE Partner", sub: "GSTIN-verified 1-day install" },
] as const;

const STEPS = [
  {
    label: "01 / Scan",
    title: "Reads the roof, not an estimate table",
    body: "Enter any Indian address or pincode. Satellite polygon geometry measures usable RCC area, azimuth, tilt, and parapet shading.",
  },
  {
    label: "02 / Model",
    title: "25-year yield & DISCOM math on record",
    body: "NASA POWER climatology, temperature derating, 4.5% tariff escalation, and 0.5% TOPCon degradation compound year by year.",
  },
  {
    label: "03 / Configure",
    title: "Hardware, battery & EV sized live",
    body: "Toggle 80–120% bill offset, 5–10 kWh LiFePO4 backup, and EV charging while Central + State DBT updates automatically.",
  },
  {
    label: "04 / Install",
    title: "Locked price with an MNRE local EPC",
    body: "Zero cold-call lead resale. Lock direct marketplace pricing for 14 days and match with one vetted, GSTIN-verified local installer.",
  },
] as const;

const STATS = [
  { prefix: "₹", to: 78, suffix: "K", label: "central PM Surya Ghar DBT (+ state top-ups)" },
  { prefix: "", to: 60, suffix: " sec", label: "from address to 3D solar & loan dossier" },
  { prefix: "", to: 22, suffix: "%", label: "ALMM Tier-1 N-type TOPCon module efficiency" },
  { prefix: "", to: 30, suffix: " yr", label: "linear power output performance warranty" },
] as const;

const FAQ = [
  {
    q: "How accurate is a 60-second satellite solar quote?",
    a: "SolarScan AI combines high-resolution rooftop polygon geometry with NASA POWER 22-year satellite irradiance, regional ambient temperature derating, and your state DISCOM tariff slabs — landing within ±4% of an on-site engineer survey.",
  },
  {
    q: "How do I receive the ₹78,000 PM Surya Ghar subsidy?",
    a: "Under PM Surya Ghar Muft Bijli Yojana, residential systems receive ₹30,000/kW up to 2 kW and ₹18,000 for the 3rd kW (capped at ₹78,000, plus state top-ups in UP, Uttarakhand, Odisha, and Delhi). Your matched MNRE-empanelled EPC files the portal paperwork and DBT lands directly in your bank account.",
  },
  {
    q: "Will ten solar dealers spam my phone if I check my price?",
    a: "Never. Designing your system and comparing financing is 100% private without entering a phone number. Your contact details are shared only when you explicitly click Lock Price to match with a single vetted local MNRE installer.",
  },
  {
    q: "Can I add a LiFePO4 battery or rescue an orphaned solar system?",
    a: "Yes. You can pair 5 kWh or 10 kWh LiFePO4 storage with <10ms UPS switchover during checkout, or book Care+ (₹4,999/yr) if your original solar installer shut down or stopped servicing your roof.",
  },
] as const;

const FOOT = [
  [
    "Marketplace",
    [
      ["Design Studio", "/get-started"],
      ["Satellite Analyzer", "/map"],
      ["Solar Panels", "/products/solar-panels"],
      ["LiFePO4 Batteries", "/products/batteries"],
      ["Portfolio Manager", "/portfolio"],
    ],
  ],
  [
    "Ownership",
    [
      ["Plans & Financing", "/financing"],
      ["1-Day Installation", "/installation"],
      ["Care+ AMC Rescue", "/care-plus"],
      ["Saved Scans", "/my-scans"],
    ],
  ],
  [
    "Intelligence",
    [
      ["Education Hub", "/education"],
      ["Market Insights", "/market-insights"],
      ["Policy Tracker", "/policy-tracker"],
      ["API Docs", "/api/docs"],
    ],
  ],
  [
    "Company",
    [
      ["About SolarScan", "/about"],
      ["Talk to Us", "/contact"],
      ["Installer Partners", "/installer/signup"],
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
    ],
  ],
] as const;

/* -------------------------------------------------------------- small parts */

function SplitBtn({
  to,
  children,
  dark = false,
  onClick,
}: {
  to: string;
  children: React.ReactNode;
  dark?: boolean;
  onClick?: () => void;
}) {
  return (
    <Link className={"td-btn" + (dark ? " td-btn-dark" : "")} to={to} onClick={onClick}>
      <span className="td-btn-l">{children}</span>
      <span className="td-btn-a">
        <Arrow />
      </span>
    </Link>
  );
}

function CountUp({
  prefix = "",
  to,
  suffix,
  run,
}: {
  prefix?: string;
  to: number;
  suffix: string;
  run: boolean;
}) {
  const [v, setV] = React.useState(0);
  React.useEffect(() => {
    if (!run) return;
    if (reduced()) {
      setV(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = easeOut((t - t0) / 2000);
      setV(Math.round(to * k));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, to]);

  return (
    <span className="td-count">
      <span className="td-count-size" aria-hidden="true">
        {prefix + to + suffix}
      </span>
      <span className="td-count-val">{prefix + v + suffix}</span>
    </span>
  );
}

/* ---------------------------------------------------------------- hero room */

function Room() {
  const W = 1440,
    H = 700,
    vx = 720,
    vy = 250;
  const frames = [0.16, 0.3, 0.5, 0.76, 1.08];
  const box = (s: number) => {
    const x0 = vx - vx * s * 1.05,
      x1 = vx + vx * s * 1.05,
      y0 = vy - vy * s * 1.25,
      y1 = vy + (H - vy) * s;
    return "M" + x0 + " " + y0 + "H" + x1 + "V" + y1 + "H" + x0 + "Z";
  };
  const rays: string[] = [];
  const far = 1.08,
    near = 0.16;
  const fx = (s: number, k: number) => vx + (k * 2 - 1) * vx * s * 1.05;
  for (let k = 0; k <= 8; k++) {
    const t = k / 8;
    rays.push(
      "M" +
      fx(near, t) +
      " " +
      (vy + (H - vy) * near) +
      "L" +
      fx(far, t) +
      " " +
      (vy + (H - vy) * far)
    );
  }
  for (const c of [
    [-1, -1],
    [1, -1],
  ]) {
    rays.push(
      "M" +
      (vx + c[0] * vx * near * 1.05) +
      " " +
      (vy - vy * near * 1.25) +
      "L" +
      (vx + c[0] * vx * far * 1.05) +
      " " +
      (vy - vy * far * 1.25)
    );
  }
  const rungs = [0.24, 0.31, 0.4, 0.51, 0.65, 0.82, 1].map(
    (t) => "M0 " + (vy + (H - vy) * t * t) + "H" + W
  );

  return (
    <svg
      className="td-room"
      viewBox={"0 0 " + W + " " + H}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <g className="td-arcs">
        {[240, 380, 540, 720].map((r, i) => (
          <circle
            key={r}
            cx={vx}
            cy={90}
            r={r}
            pathLength={1}
            style={{ ["--d" as string]: 0.2 + i * 0.12 + "s" }}
          />
        ))}
      </g>
      <g className="td-grid">
        {frames.map((s, i) => (
          <path
            key={s}
            d={box(s)}
            pathLength={1}
            style={{ ["--d" as string]: 0.3 + i * 0.1 + "s" }}
          />
        ))}
        {rays.map((d, i) => (
          <path
            key={i}
            d={d}
            pathLength={1}
            style={{ ["--d" as string]: 0.5 + i * 0.04 + "s" }}
          />
        ))}
        {rungs.map((d, i) => (
          <path
            key={d}
            d={d}
            pathLength={1}
            style={{ ["--d" as string]: 0.7 + i * 0.06 + "s" }}
          />
        ))}
      </g>
    </svg>
  );
}

function Ghost({ variant }: { variant: number }) {
  return (
    <div className={"td-ghost td-ghost-" + variant} aria-hidden="true">
      <div className="td-ghost-in">
        <i className="td-ghost-bar" />
        <i className="td-ghost-line" style={{ width: "62%" }} />
        <i className="td-ghost-line" style={{ width: "44%" }} />
        <i className="td-ghost-line" style={{ width: "54%" }} />
        {variant === 1 ? <i className="td-ghost-sq" /> : null}
        {variant === 0 || variant === 3 || variant === 5 ? <i className="td-ghost-glow" /> : null}
        <i className="td-ghost-stand" />
      </div>
    </div>
  );
}

function Queue() {
  const [k, setK] = React.useState(0);
  const [mine, setMine] = React.useState(false);
  const hold = React.useRef(false);
  const card = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (reduced() || (mine && ((k % 3) + 3) % 3 === 2)) return;
    let id = 0;
    const waits = queueStates(k)[2] === "flag";
    const step = () => {
      if (waits && hold.current) {
        id = window.setTimeout(step, 500);
        return;
      }
      setK((n) => n + 1);
    };
    id = window.setTimeout(step, 3400);
    return () => window.clearTimeout(id);
  }, [k, mine]);

  const st = queueStates(k);
  const flagged = st[2] === "flag";
  const sign = () => {
    setMine(true);
    setK((n) => (reduced() ? signOff(n) + 1 : signOff(n)));
    card.current?.focus({ preventScroll: true });
  };

  return (
    <div
      ref={card}
      tabIndex={-1}
      className={"td-queue" + (k > 0 ? " is-live" : "")}
      role="group"
      aria-label="Solar operations agent queue"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") hold.current = true;
      }}
      onPointerLeave={() => {
        hold.current = false;
      }}
      onFocus={() => {
        hold.current = true;
      }}
      onBlur={() => {
        hold.current = false;
      }}
    >
      <div className="td-queue-head">
        <span className="td-mono">
          <i className="td-dot-grey" />
          Solar Agent Desk
        </span>
        <span className="td-mono td-live">
          <i className="td-dot-live" />
          {mine ? "Approved by you" : "Live telemetry"}
        </span>
      </div>
      <ul className="td-queue-list">
        {QUEUE.map((row, i) => {
          const s = st[i];
          const sub =
            i === 2 && s === "done" && mine
              ? "Shipped · approved by you"
              : (row.sub as Record<string, string>)[s] ?? "";
          return (
            <li
              key={row.tag}
              className={"td-row td-row-" + s}
              style={{ ["--d" as string]: 0.55 + i * 0.12 + "s" }}
            >
              <span className="td-row-ic">
                {s === "done" ? (
                  <Check />
                ) : s === "flag" ? (
                  <i className="td-flag" />
                ) : s === "work" ? (
                  <i className="td-spin" />
                ) : (
                  <i className="td-wait" />
                )}
              </span>
              <span className="td-row-tx">
                <span className="td-row-top">
                  <span className="td-mono td-row-tag">{row.tag}</span>
                  {i === 2 ? (
                    <button
                      type="button"
                      className="td-sign td-mono"
                      disabled={!flagged}
                      aria-hidden={flagged ? undefined : true}
                      onClick={sign}
                    >
                      Sign off
                    </button>
                  ) : null}
                </span>
                <span className="td-row-title">{row.title}</span>
                <span className="td-row-sub" key={s}>
                  {sub}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <span className="td-sr" role="status">
        {mine && st[2] === "work" ? "Signed off. " + QUEUE[2].sub.work + "." : ""}
      </span>
    </div>
  );
}

/* ---------------------------------------------------- agent canvas diagram */

type Wire = { id: string; d: string; delay: number; px: number; py: number };

function Diagram({ onLine }: { onLine: (y: number) => void }) {
  const box = React.useRef<HTMLDivElement | null>(null);
  const hub = React.useRef<HTMLDivElement | null>(null);
  const lefts = React.useRef<(HTMLElement | null)[]>([]);
  const rights = React.useRef<(HTMLElement | null)[]>([]);
  const [wires, setWires] = React.useState<Wire[]>([]);
  const [size, setSize] = React.useState({ w: 1000, h: 400 });
  const [hot, setHot] = React.useState("");
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");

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
      const b = { left: 0, top: 0, width: el.offsetWidth, height: el.offsetHeight };
      const h = hub.current ? at(hub.current) : null;
      if (!h || b.width < 10) return;
      const firstL = lefts.current[0] ? at(lefts.current[0]) : null;
      const vertical = !firstL || firstL.right > h.left;
      const out: Wire[] = [];
      lefts.current.forEach((n, i) => {
        if (!n) return;
        const r = at(n);
        const d = vertical
          ? connector(
            r.left + r.width / 2 - b.left,
            r.bottom - b.top,
            h.left + h.width / 2 - b.left,
            h.top - b.top,
            true
          )
          : connector(
            r.right - b.left,
            r.top + r.height / 2 - b.top,
            h.left - b.left,
            h.top + h.height / 2 - b.top,
            false
          );
        out.push({
          id: "L" + i,
          d,
          delay: i * 0.12,
          px: vertical ? r.left + r.width / 2 : r.right,
          py: vertical ? r.bottom : r.top + r.height / 2,
        });
      });
      rights.current.forEach((n, i) => {
        if (!n) return;
        const r = at(n);
        const d = vertical
          ? connector(
            h.left + h.width / 2 - b.left,
            h.bottom - b.top,
            r.left + r.width / 2 - b.left,
            r.top - b.top,
            true
          )
          : connector(
            h.right - b.left,
            h.top + h.height / 2 - b.top,
            r.left - b.left,
            r.top + r.height / 2 - b.top,
            false
          );
        out.push({
          id: "R" + i,
          d,
          delay: 0.55 + i * 0.12,
          px: vertical ? r.left + r.width / 2 : r.left,
          py: vertical ? r.top : r.top + r.height / 2,
        });
      });
      setSize({ w: Math.round(b.width), h: Math.round(b.height) });
      let top = 0;
      let c: HTMLElement | null = el;
      const sec = el.closest(".td-flow");
      while (c && c !== sec) {
        top += c.offsetTop;
        c = c.offsetParent as HTMLElement | null;
      }
      onLine(vertical || !sec ? -1 : Math.round(top + h.top + h.height / 2));
      setWires(out);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onLine]);

  return (
    <div className="td-diagram" data-r="" ref={box} onPointerLeave={() => setHot("")}>
      <svg
        className="td-wires"
        width={size.w}
        height={size.h}
        viewBox={"0 0 " + size.w + " " + size.h}
        aria-hidden="true"
      >
        {wires.map((w) => (
          <path
            key={w.id}
            id={uid + w.id}
            d={w.d}
            pathLength={1}
            className={"td-wire" + (hot === w.id ? " is-hot" : "")}
            style={{ ["--d" as string]: 0.35 + w.delay + "s" }}
          />
        ))}
        {wires.map((w) => (
          <circle
            key={w.id}
            className="td-port"
            cx={w.px}
            cy={w.py}
            r="3.5"
            style={{ ["--d" as string]: 1.2 + w.delay + "s" }}
          />
        ))}
        <g className="td-pulses">
          {wires.map((w, i) => (
            <circle key={w.id} r="3.2">
              <animateMotion
                dur="2.6s"
                begin={(w.id[0] === "L" ? 1.2 : 2.3) + (i % 4) * 0.35 + "s"}
                repeatCount="indefinite"
                keyPoints="0;1"
                keyTimes="0;1"
                calcMode="spline"
                keySplines=".45 0 .25 1"
              >
                <mpath href={"#" + uid + w.id} />
              </animateMotion>
            </circle>
          ))}
        </g>
      </svg>

      <div className="td-dcol td-dcol-l">
        {LEFT.map((c, i) => (
          <div
            key={c.title}
            className="td-node"
            ref={(n) => {
              lefts.current[i] = n;
            }}
            onPointerEnter={() => setHot("L" + i)}
            style={{ ["--d" as string]: 0.2 + i * 0.1 + "s" }}
          >
            <span className="td-node-ic td-node-ic-g">
              <Glyph kind={c.kind} />
            </span>
            <span className="td-node-tx">
              <span className="td-mono td-node-tag">{c.tag}</span>
              <span className="td-node-title">{c.title}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="td-dhub">
        <div className="td-hub" ref={hub}>
          <span className="td-hub-ring" />
          <Mark size={38} inverted />
        </div>
        <div className="td-hub-chips" aria-label="Scan, model, match">
          {["Scan", "Model", "Match"].map((c, i) => (
            <span key={c} className="td-chip td-mono" style={{ ["--i" as string]: i }}>
              <i className="td-chip-dot" />
              {c}
            </span>
          ))}
        </div>
      </div>

      <div className="td-dcol td-dcol-r">
        {RIGHT.map((c, i) => (
          <div
            key={c.title}
            className="td-node"
            ref={(n) => {
              rights.current[i] = n;
            }}
            onPointerEnter={() => setHot("R" + i)}
            style={{ ["--d" as string]: 0.8 + i * 0.1 + "s" }}
          >
            <span className="td-node-ic">
              <Glyph kind={c.kind} />
            </span>
            <span className="td-node-tx">
              <span className="td-node-title">{c.title}</span>
              <span className="td-node-sub">{c.sub}</span>
            </span>
            <span className="td-node-ok">
              <Check />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- preloader */

const PRE_TILES = 20;

function Preloader({
  height,
  out,
  markRef,
  countRef,
  barRef,
  flight,
}: {
  height: string;
  out: boolean;
  markRef: React.Ref<HTMLDivElement>;
  countRef: React.Ref<HTMLSpanElement>;
  barRef: React.Ref<HTMLDivElement>;
  flight: React.CSSProperties;
}) {
  return (
    <div
      className={"td-pre" + (out ? " is-out" : "")}
      style={{ height }}
      role="status"
      aria-label="Loading SolarScan AI"
    >
      <div className="td-pre-field" aria-hidden="true">
        <i className="td-pre-grid" />
        <i className="td-pre-glow" />
        <div className="td-pre-bar" ref={barRef}>
          {Array.from({ length: PRE_TILES }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <p className="td-pre-cap td-mono">
          <span>Calibrating solar agent desk</span>
        </p>
        <p className="td-pre-num">
          <span ref={countRef}>000</span>
        </p>
      </div>
      <div className="td-pre-mark" ref={markRef} style={flight} aria-hidden="true">
        <svg viewBox="18 26 64 45" width="108" height="84" fill="none">
          <path
            className="td-pt td-pt-0"
            d="M 21.5 67 L 58.5 30 L 76.5 48 L 67.1 48 L 58.5 39.4 L 30.9 67 Z"
            fill="#FFFFFF"
          />
          <polygon className="td-pt td-pt-1" points="55,49 65.5,49 57.5,57 47,57" fill="#17140f" />
          <polygon className="td-pt td-pt-2" points="67.5,49 78,49 70,57 59.5,57" fill="#17140f" />
          <polygon className="td-pt td-pt-3" points="47,59 57.5,59 49.5,67 39,67" fill="#17140f" />
        </svg>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------- steps */

function StepIcon({ i }: { i: number }) {
  const s = { pathLength: 1, className: "td-dr" };
  if (i === 0)
    return (
      <svg viewBox="0 0 160 120" aria-hidden="true">
        <g className="td-spinslow">
          <circle cx="80" cy="60" r="44" {...s} />
          <circle cx="124" cy="60" r="3" className="td-ic-red" />
        </g>
        <path d="M66 44h28M66 54h28M66 64h28M66 74h18" {...s} />
        <circle cx="80" cy="60" r="27" strokeDasharray="2 5" className="td-ic-soft" />
      </svg>
    );
  if (i === 1)
    return (
      <svg viewBox="0 0 160 120" aria-hidden="true">
        <path d="M14 72L46 72L66 48L86 76L106 52L146 52" {...s} />
        <circle cx="66" cy="48" r="3.5" className="td-ic-red" />
        <circle cx="86" cy="76" r="3.5" />
        <circle cx="106" cy="52" r="3.5" className="td-ic-red" />
        <path d="M14 92H146" className="td-ic-soft" strokeDasharray="2 5" />
      </svg>
    );
  if (i === 2)
    return (
      <svg viewBox="0 0 160 120" aria-hidden="true">
        {[0, 1, 2].map((k) => (
          <path
            key={k}
            pathLength={1}
            className={"td-dr td-layer td-layer-" + k}
            d={
              "M80 " +
              (26 + k * 20) +
              "L130 " +
              (50 + k * 20) +
              "L80 " +
              (74 + k * 20) +
              "L30 " +
              (50 + k * 20) +
              "Z"
            }
          />
        ))}
        <circle cx="130" cy="50" r="3" className="td-ic-red" />
      </svg>
    );
  return (
    <svg viewBox="0 0 160 120" aria-hidden="true">
      <path d="M20 100H52V80H78V60H104V40H130V20" {...s} />
      <path d="M20 108H140" className="td-ic-soft" strokeDasharray="2 5" />
      {[
        [52, 80],
        [78, 60],
        [104, 40],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="3" />
      ))}
      <circle cx="130" cy="20" r="3.5" className="td-ic-red" />
    </svg>
  );
}

/* -------------------------------------------------------------- LandingPage */

const PLACEHOLDERS = [
  "Enter your address, city, or pincode...",
  "Try 'Koregaon Park, Pune'...",
  "Try 'Indiranagar, Bengaluru'...",
  "Try 'Gomti Nagar, Lucknow'...",
  "Try 'Bandra West, Mumbai'...",
];

const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isHi = Boolean(i18n?.language?.startsWith("hi"));
  const height = "100svh";

  const root = React.useRef<HTMLDivElement | null>(null);
  const stmt = React.useRef<HTMLParagraphElement | null>(null);
  const words = React.useRef<(HTMLSpanElement | null)[]>([]);
  const cta = React.useRef<HTMLDivElement | null>(null);
  const menuBtn = React.useRef<HTMLButtonElement | null>(null);
  const menuPanel = React.useRef<HTMLDivElement | null>(null);

  const [menu, setMenu] = React.useState(false);
  const [open, setOpen] = React.useState(0);
  const [statsIn, setStatsIn] = React.useState(false);
  const [lineY, setLineY] = React.useState(-1);
  const [pre, setPre] = React.useState<"load" | "out" | "off">(() => {
    if (typeof window === "undefined") return "off";
    if (reduced()) return "off";
    if (sessionStorage.getItem("td-solar-pre-seen") === "1") return "off";
    return "load";
  });
  const [flight, setFlight] = React.useState<React.CSSProperties>({});

  const preMark = React.useRef<HTMLDivElement | null>(null);
  const preCountEl = React.useRef<HTMLSpanElement | null>(null);
  const preBar = React.useRef<HTMLDivElement | null>(null);
  const navMark = React.useRef<HTMLSpanElement | null>(null);
  const navLinks = React.useRef<(HTMLAnchorElement | null)[]>([]);

  const [sec, setSec] = React.useState(-1);
  const [ind, setInd] = React.useState({ x: 0, w: 0 });
  const [stuck, setStuck] = React.useState(false);

  // Address search state
  const [searchQuery, setSearchQuery] = React.useState("");
  const [phIdx, setPhIdx] = React.useState(0);

  React.useEffect(() => {
    document.title = "SolarScan AI — India's Rooftop Solar Operations & Pricing Desk";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) {
      meta.setAttribute(
        "content",
        "SolarScan AI maps your rooftop solar potential with satellite precision, computing PM Surya Ghar subsidies, 3D panel geometry, and 7% solar loan EMI in 60 seconds."
      );
    }
  }, []);

  React.useEffect(() => {
    if (reduced()) return;
    const t = window.setInterval(() => {
      setPhIdx((i) => (i + 1) % PLACEHOLDERS.length);
    }, 3200);
    return () => window.clearInterval(t);
  }, []);

  const [quoteOpen, setQuoteOpen] = React.useState(false);
  const [quoteMode, setQuoteMode] = React.useState<"homepage" | "scan-roof">("homepage");

  // Auto-open the 4-step Tessel Solar Quotation popup once per session AFTER preloader finishes
  React.useEffect(() => {
    if (typeof window === "undefined" || pre !== "off") return;
    try {
      if (sessionStorage.getItem("sunpowerlink_home_quote_shown") === "1") return;
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem("sunpowerlink_home_quote_shown", "1");
      } catch {
        // ignore
      }
      setQuoteMode("homepage");
      setQuoteOpen(true);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [pre]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteMode("scan-roof");
    setQuoteOpen(true);
  };

  const handleQuoteComplete = (intake: SolarQuoteIntake) => {
    const q = searchQuery.trim() || [intake.city, intake.state].filter(Boolean).join(", ");
    navigate(q ? `/map?q=${encodeURIComponent(q)}` : "/map");
  };

  const statement = React.useMemo(() => STATEMENT.split(" "), []);

  // Reveal on arrival ([data-r])
  React.useEffect(() => {
    const el = root.current;
    if (!el) return;
    const items = Array.from(el.querySelectorAll("[data-r]"));
    if (reduced() || typeof IntersectionObserver === "undefined") {
      items.forEach((n) => n.classList.add("is-in"));
      setStatsIn(true);
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-in");
          if ((e.target as HTMLElement).dataset.r === "stats") setStatsIn(true);
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.12 }
    );
    items.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);

  // Damped RAF loop for word-by-word scroll statement, 4-step rail, hero pointer parallax & peach CTA glow
  React.useEffect(() => {
    const el = root.current;
    if (!el) return;
    const still = reduced();
    let raf = 0;
    let last = 0;
    const cur = { read: still ? 1 : 0, steps: still ? 1 : 0, px: 0, py: 0, gx: 0.24, gy: 0.3 };
    const tgt = { read: still ? 1 : 0, steps: still ? 1 : 0, px: 0, py: 0, gx: 0.24, gy: 0.3 };
    const cols = Array.from(el.querySelectorAll(".td-col")) as HTMLElement[];
    const colBox = el.querySelector(".td-cols");

    const paint = () => {
      const n = words.current.length;
      words.current.forEach((w, i) => {
        if (w) w.style.opacity = String(0.16 + 0.84 * wordInk(cur.read, i, n));
      });
      cols.forEach((c, i) => {
        const f = stepFill(cur.steps, i, cols.length);
        c.style.setProperty("--k", f.toFixed(4));
        c.classList.toggle("is-lit", f > 0.98);
      });
      el.style.setProperty("--td-px", cur.px.toFixed(4));
      el.style.setProperty("--td-py", cur.py.toFixed(4));
      cta.current?.style.setProperty("--td-gx", (cur.gx * 100).toFixed(2) + "%");
      cta.current?.style.setProperty("--td-gy", (cur.gy * 100).toFixed(2) + "%");
    };

    const frame = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;
      let busy = false;
      for (const k of Object.keys(cur) as (keyof typeof cur)[]) {
        cur[k] = damp(cur[k], tgt[k], dt, k === "read" ? 0.28 : k === "steps" ? 0.4 : 0.55);
        if (Math.abs(cur[k] - tgt[k]) > 0.0005) busy = true;
        else cur[k] = tgt[k];
      }
      paint();
      raf = busy ? requestAnimationFrame(frame) : 0;
      if (!busy) last = 0;
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onScroll = () => {
      const p = stmt.current;
      if (p && !still) {
        const r = p.getBoundingClientRect();
        tgt.read = readProgress(r.top, r.bottom, window.innerHeight);
      }
      if (colBox && !still) {
        const r = colBox.getBoundingClientRect();
        tgt.steps = readProgress(r.top, r.bottom, window.innerHeight);
      }
      kick();
    };

    const onMove = (e: PointerEvent) => {
      if (still || e.pointerType !== "mouse") return;
      tgt.px = (e.clientX / window.innerWidth) * 2 - 1;
      tgt.py = (e.clientY / window.innerHeight) * 2 - 1;
      const c = cta.current?.getBoundingClientRect();
      if (c && e.clientY > c.top && e.clientY < c.bottom) {
        tgt.gx = clamp01((e.clientX - c.left) / c.width);
        tgt.gy = clamp01((e.clientY - c.top) / c.height);
      }
      kick();
    };

    onScroll();
    paint();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  // Preloader flight into nav logo
  useIso(() => {
    if (pre !== "load") return;
    if (reduced()) {
      setPre("off");
      return;
    }
    let raf = 0;
    let last = 0;
    let shown = 0;
    let lit = 0;
    const t0 = performance.now();
    const tiles = preBar.current ? Array.from(preBar.current.children) : [];

    const tick = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;
      const ready = document.readyState !== "loading";
      const target = preTarget((t - t0) / 1000, ready);
      shown = damp(shown, target, dt, 0.11);
      if (target >= 1 && shown >= 0.995) shown = 1;
      if (preCountEl.current) preCountEl.current.textContent = preCount(shown);
      const on = Math.floor(shown * tiles.length + 0.0001);
      for (; lit < on; lit++) tiles[lit]?.classList.add("is-on");

      if (shown >= 1) {
        try {
          sessionStorage.setItem("td-solar-pre-seen", "1");
        } catch {
          // ignore
        }
        const a = preMark.current?.getBoundingClientRect();
        const b = navMark.current?.getBoundingClientRect();
        if (a && b && a.width > 0) {
          setFlight({
            ["--fx" as string]: (b.left + b.width / 2 - (a.left + a.width / 2)).toFixed(1) + "px",
            ["--fy" as string]: (b.top + b.height / 2 - (a.top + a.height / 2)).toFixed(1) + "px",
            ["--fs" as string]: (b.width / a.width).toFixed(4),
          });
        }
        setPre("out");
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pre]);

  React.useEffect(() => {
    if (pre !== "out") return;
    const id = window.setTimeout(() => setPre("off"), 1350);
    return () => window.clearTimeout(id);
  }, [pre]);

  // Sliding active section indicator in navbar
  React.useEffect(() => {
    const el = root.current;
    if (!el) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const tops = NAV.map(([, h]) => {
        const s = el.querySelector(h);
        return s ? s.getBoundingClientRect().top : Infinity;
      });
      setSec(activeSection(tops, window.innerHeight));
      const nav = el.querySelector(".td-nav");
      setStuck(!!nav && nav.getBoundingClientRect().top <= 0.5 && window.scrollY > 0);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useIso(() => {
    const place = () => {
      const a = sec >= 0 ? navLinks.current[sec] : null;
      if (a && a.offsetWidth > 0) {
        setInd({
          x: a.offsetLeft,
          w: a.offsetWidth - (parseFloat(getComputedStyle(a).letterSpacing) || 0),
        });
      } else {
        setInd((p) => ({ x: p.x, w: 0 }));
      }
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [sec]);

  React.useEffect(() => {
    if (!menu) return;
    menuPanel.current?.querySelector("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        menuBtn.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  const bars = React.useMemo(() => hatch(110), []);
  const gid = "tdg" + React.useId().replace(/[^a-zA-Z0-9]/g, "");

  return (
    <>
      <div
        ref={root}
        className={
          "td-root min-h-[100dvh] overflow-x-clip" +
          (pre === "load" ? " is-loading" : "") +
          (pre !== "off" ? " is-pre" : "")
        }
        aria-busy={pre === "load" ? true : undefined}
      >
        <style>{CSS}</style>

        {pre !== "off" ? (
          <Preloader
            height={height}
            out={pre === "out"}
            markRef={preMark}
            countRef={preCountEl}
            barRef={preBar}
            flight={flight}
          />
        ) : null}

        <div className="td-page">
          {/* Mint Top Announcement Strip */}
          <Link className="td-strip" to="/financing">
            <span>PM Surya Ghar 2026 · Claim up to ₹78,000 direct bank subsidy + 7% SBI solar loans</span>
            <Arrow />
          </Link>

          {/* Sticky Tessel Navbar with Sliding Section Indicator + Sign In & Talk to Us */}
          <header className={"td-nav" + (stuck ? " is-stuck" : "")}>
            <div className="td-wrap td-nav-in">
              <Link className="td-logo" to="/" aria-label="SolarScan AI home">
                <span className="td-nav-mark" ref={navMark}>
                  <Mark />
                </span>
                <span>
                  SolarScan <span className="td-red">AI</span>
                </span>
              </Link>

              <nav className="td-links" aria-label="Homepage sections and marketplace">
                {NAV.map(([l, h], i) => (
                  <a
                    key={l}
                    ref={(n) => {
                      navLinks.current[i] = n;
                    }}
                    className={"td-link td-mono" + (sec === i ? " is-here" : "")}
                    href={h}
                    aria-current={sec === i ? "location" : undefined}
                  >
                    {l}
                  </a>
                ))}
                <Link className="td-link td-mono" to="/portfolio">
                  Portfolio
                </Link>
                <Link className="td-link td-mono" to="/care-plus">
                  Care+
                </Link>
                <i
                  className="td-ind"
                  aria-hidden="true"
                  style={{
                    width: ind.w,
                    transform: "translateX(" + ind.x + "px)",
                    opacity: ind.w ? 1 : 0,
                  }}
                />
              </nav>

              <div className="td-nav-cta">
                <Link className="td-signin td-mono" to="/auth/signin">
                  Sign in
                </Link>
                <SplitBtn to="/contact">Talk to us</SplitBtn>
              </div>

              <button
                ref={menuBtn}
                className="td-burger"
                type="button"
                aria-expanded={menu}
                aria-controls="td-menu"
                aria-label={menu ? "Close menu" : "Open menu"}
                onClick={() => setMenu((m) => !m)}
              >
                <i />
                <i />
              </button>
            </div>

            <div
              id="td-menu"
              ref={menuPanel}
              className={"td-menu" + (menu ? " is-open" : "")}
              hidden={!menu}
            >
              {NAV.map(([l, h], i) => (
                <a
                  key={l}
                  className={"td-menu-link" + (sec === i ? " is-here" : "")}
                  href={h}
                  onClick={() => setMenu(false)}
                >
                  {l}
                </a>
              ))}
              <Link className="td-menu-link" to="/get-started" onClick={() => setMenu(false)}>
                {isHi ? t("landing.mobileCta") : "Design Studio"}
              </Link>
              <Link className="td-menu-link" to="/portfolio" onClick={() => setMenu(false)}>
                Portfolio Manager
              </Link>
              <Link className="td-menu-link" to="/financing" onClick={() => setMenu(false)}>
                Plans &amp; Financing
              </Link>
              <Link className="td-menu-link" to="/auth/signin" onClick={() => setMenu(false)}>
                Sign in
              </Link>
              <SplitBtn to="/contact" onClick={() => setMenu(false)}>
                Talk to us
              </SplitBtn>
            </div>
          </header>

          {/* Hero: Perspective Room + Pointer-Parallax Ghosts + Search Bar + Live Agent Queue */}
          <section id="td-top" className="td-hero" style={{ minHeight: height }}>
            <Room />
            <i className="td-ping" aria-hidden="true" />
            <div className="td-par td-par-l" aria-hidden="true">
              <Ghost variant={4} />
              <Ghost variant={0} />
              <Ghost variant={1} />
            </div>
            <div className="td-par td-par-r" aria-hidden="true">
              <Ghost variant={5} />
              <Ghost variant={2} />
              <Ghost variant={3} />
            </div>

            <div className="td-hero-copy">
              <p className="td-eyebrow td-mono" style={{ marginBottom: 14 }}>
                India&apos;s Autonomous Solar Marketplace
              </p>
              <h1 className="td-h1">
                {isHi ? (
                  <>
                    <span className="td-line">
                      <span style={{ ["--d" as string]: "0.15s" }}>{t("landing.heroHeading1")}</span>
                    </span>
                    <span className="td-line">
                      <span className="td-red" style={{ ["--d" as string]: "0.27s" }}>
                        {t("landing.heroHeadingHighlight")}
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="td-line">
                      <span style={{ ["--d" as string]: "0.15s" }}>Rooftop solar,</span>{" "}
                      <span className="td-red" style={{ ["--d" as string]: "0.27s" }}>
                        engineered
                      </span>
                    </span>
                    <span className="td-line">
                      <span style={{ ["--d" as string]: "0.39s" }}>and priced in sixty seconds.</span>
                    </span>
                  </>
                )}
              </h1>

              <p className="td-sub">
                Enter your address and our geospatial agent maps your terrace, applies up to ₹78,000
                in PM Surya Ghar DBT, sizes ALMM Tier-1 panels + LiFePO4 backup, and locks direct
                MNRE installer pricing.
              </p>

              {/* Tessel-framed Rooftop Search Form */}
              <form className="td-search" onSubmit={handleHeroSearch}>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={PLACEHOLDERS[phIdx]}
                  aria-label="Enter your address, city, or pincode"
                  className="td-search-in"
                />
                <button type="submit" className="td-btn">
                  <span className="td-btn-l">Scan roof</span>
                  <span className="td-btn-a">
                    <Arrow />
                  </span>
                </button>
              </form>

              <div className="td-hero-links td-mono">
                <button
                  type="button"
                  onClick={() => {
                    setQuoteMode("homepage");
                    setQuoteOpen(true);
                  }}
                >
                  {isHi ? t("landing.trustScan") : "01 / Instant 4-Step Solar Quote →"}
                </button>
                <Link to="/financing">{isHi ? t("landing.trustSubsidy") : "02 / ₹0-Down 7% Loan Calculator →"}</Link>
                <Link to="/contact">{isHi ? t("landing.trustNoSignup") : "03 / Talk to an Engineer →"}</Link>
              </div>
            </div>

            <div className="td-queue-wrap">
              <Queue />
            </div>
          </section>

          {/* Partner / Telemetry Marquee */}
          <section id="td-clients" className="td-clients" aria-label="Solar telemetry and standards">
            <div className="td-rule">
              <span className="td-mono">Calibrated on India&apos;s solar &amp; banking stack</span>
            </div>
            <div className="td-marquee">
              {[0, 1].map((k) => {
                const marqueeItems = isHi
                  ? [
                      t("landing.feature1"),
                      t("landing.feature2"),
                      t("landing.feature3"),
                      t("landing.feature4"),
                      t("landing.feature5"),
                      t("landing.feature6"),
                    ]
                  : PARTNERS;
                return (
                  <ul key={k} className="td-track" aria-hidden={k === 1 ? true : undefined}>
                    {marqueeItems.map((c, i) => (
                      <li key={c} className="td-client">
                        <span className={"td-client-mark td-cm-" + (i % 4)} />
                        {c}
                      </li>
                    ))}
                  </ul>
                );
              })}
            </div>
          </section>

          {/* Word-by-Word Scroll-Inked Editorial Statement */}
          <section id="td-statement" className="td-statement">
            <div className="td-wrap">
              <p ref={stmt} className="td-say" aria-label={statement.join(" ")}>
                {statement.map((w, i) => (
                  <span
                    key={i}
                    aria-hidden="true"
                    ref={(n) => {
                      words.current[i] = n;
                    }}
                    className="td-word"
                  >
                    {w + " "}
                  </span>
                ))}
              </p>
            </div>
          </section>

          {/* Signature Agent Canvas Scroll Effect (Node-Wire-Hub Flow with Live Data Pulses) */}
          <section id="td-flow" className="td-flow">
            {lineY >= 0 ? (
              <i className="td-hline" style={{ top: lineY }} aria-hidden="true" />
            ) : null}
            <div className="td-wrap">
              <p className="td-eyebrow td-mono" data-r="">
                How the solar agent runs
              </p>
              <h2 className="td-h2" data-r="" style={{ ["--d" as string]: "0.08s" }}>
                From a street address to an installation-ready dossier.
              </h2>
              <div className="td-panel">
                <div className="td-panel-head td-mono">
                  <span>01 / Telemetry arrives</span>
                  <span>02 / SolarScan Agent Desk</span>
                  <span>03 / Deliverables ship</span>
                </div>
                <Diagram onLine={setLineY} />
              </div>
            </div>
          </section>

          {/* Interactive 3D Rooftop Studio Showcase */}
          <div id="td-studio" style={{ paddingTop: "clamp(56px, 9vh, 96px)" }}>
            <DesignStudioShowcase />
          </div>

          {/* 4 Scroll-Lit Self-Drawing Engineering Steps */}
          <section id="td-steps" className="td-steps">
            <div className="td-wrap">
              <p className="td-eyebrow td-mono" data-r="">
                Inside each rooftop dossier
              </p>
              <h2 className="td-h2" data-r="" style={{ ["--d" as string]: "0.08s" }}>
                Four moves between a satellite pin and net-metering.
              </h2>
              <ol className="td-cols">
                {STEPS.map((s, i) => {
                  const hiTitles = [
                    t("landing.step1Title"),
                    t("landing.step2Title"),
                    t("landing.step3Title"),
                    s.title,
                  ];
                  const hiBodies = [
                    t("landing.step1Desc"),
                    t("landing.step2Desc"),
                    t("landing.step3Desc"),
                    s.body,
                  ];
                  return (
                    <li
                      key={s.label}
                      className="td-col"
                      data-r=""
                      style={{ ["--d" as string]: 0.1 + i * 0.12 + "s" }}
                    >
                      <span className="td-mono td-col-label">{s.label}</span>
                      <span className="td-col-art">
                        <StepIcon i={i} />
                      </span>
                      <span className="td-col-title">{isHi ? hiTitles[i] : s.title}</span>
                      <span className="td-col-body">{isHi ? hiBodies[i] : s.body}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>

          {/* Count-Up Numbers Over Hatched Exponential Curve */}
          <section id="td-numbers" className="td-numbers">
            <div className="td-wrap">
              <div className="td-statcard" data-r="stats">
                <svg
                  className="td-curve"
                  viewBox="0 0 1100 400"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="currentColor" stopOpacity=".55" />
                      <stop offset="1" stopColor="currentColor" stopOpacity=".04" />
                    </linearGradient>
                  </defs>
                  <g className="td-hatch" fill={"url(#" + gid + ")"}>
                    {bars.map((b, i) => (
                      <rect key={i} x={i * 10 + 2} y={400 - b * 400} width="1.4" height={b * 400} />
                    ))}
                  </g>
                  <path
                    className="td-curve-line"
                    pathLength={1}
                    d={
                      "M0 " +
                      (400 - bars[0] * 400) +
                      bars.map((b, i) => "L" + (i * 10 + 2.7) + " " + (400 - b * 400).toFixed(1)).join("")
                    }
                  />
                </svg>

                <div className="td-stat-copy">
                  <p className="td-eyebrow td-mono">By the numbers</p>
                  <h2 className="td-h3">
                    <span>Compounding clean yield.</span>{" "}
                    <span className="td-soft">
                      When dealer markups disappear, payback drops under four years.
                    </span>
                  </h2>
                  <dl className="td-stats">
                    {STATS.map((s) => (
                      <div key={s.label} className="td-stat">
                        <dt className="td-stat-n">
                          <CountUp prefix={s.prefix} to={s.to} suffix={s.suffix} run={statsIn} />
                        </dt>
                        <dd className="td-stat-l">{s.label}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </div>
          </section>

          {/* Split-Grid Accordion FAQ */}
          <section id="td-faq" className="td-faq">
            <div className="td-wrap td-faq-grid">
              <div data-r="">
                <p className="td-eyebrow td-mono">Questions</p>
                <h2 className="td-h2 td-h2-faq">Asked before almost every rooftop order.</h2>
              </div>
              <div className="td-acc" data-r="" style={{ ["--d" as string]: "0.1s" }}>
                {(isHi
                  ? [
                      { q: t("landing.faq1Q"), a: t("landing.faq1A") },
                      { q: t("landing.faq2Q"), a: t("landing.faq2A") },
                      { q: t("landing.faq3Q"), a: t("landing.faq3A") },
                      { q: t("landing.faq4Q"), a: t("landing.faq4A") },
                    ]
                  : FAQ
                ).map((f, i) => {
                  const on = open === i;
                  return (
                    <div key={f.q} className={"td-q" + (on ? " is-open" : "")}>
                      <h3 className="td-q-h">
                        <button
                          type="button"
                          className="td-q-btn"
                          aria-expanded={on}
                          aria-controls={"td-a" + i}
                          id={"td-qb" + i}
                          onClick={() => setOpen(on ? -1 : i)}
                        >
                          <span>{f.q}</span>
                          <svg
                            className="td-chev"
                            width="12"
                            height="12"
                            viewBox="0 0 12 12"
                            aria-hidden="true"
                          >
                            <path
                              d="M2.5 4.5L6 8l3.5-3.5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </button>
                      </h3>
                      <div className="td-a" id={"td-a" + i} role="region" aria-labelledby={"td-qb" + i}>
                        <div className="td-a-in">
                          <p>{f.a}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Pointer-Following Peach Glow Closing Call */}
          <section id="td-cta" className="td-cta-sec">
            <div className="td-wrap">
              <div className="td-cta" ref={cta} data-r="">
                <i className="td-cta-dots" aria-hidden="true" />
                <div className="td-cta-in">
                  <p className="td-eyebrow td-mono">Next step</p>
                  <h2 className="td-h2 td-h2-cta">
                    Watch <span className="td-red">your</span> roof
                    <br />
                    turn into a power plant.
                  </h2>
                  <p className="td-cta-sub">
                    Trace your terrace in 60 seconds or speak directly with a solar engineer — zero
                    cold calls, zero obligation.
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
                    <SplitBtn to="/get-started" dark>
                      Design my system
                    </SplitBtn>
                    <SplitBtn to="/contact">Talk to us</SplitBtn>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 5-Column Tessel Footer */}
          <footer className="td-foot">
            <div className="td-wrap">
              <div className="td-foot-grid">
                <div>
                  <Link className="td-logo" to="/">
                    <Mark />
                    <span>
                      SolarScan <span className="td-red">AI</span>
                    </span>
                  </Link>
                  <p style={{ marginTop: 12, fontSize: 12.5, color: "var(--td-mute)", maxWidth: 230, lineHeight: 1.55 }}>
                    {isHi
                      ? t("landing.footerTagline")
                      : "Satellite rooftop solar intelligence, PM Surya Ghar DBT modeling, and vetted MNRE installations across India."}
                  </p>
                </div>
                {FOOT.map(([h, ls]) => (
                  <div key={h} className="td-foot-col">
                    <p className="td-foot-h">{h}</p>
                    {ls.map(([l, href]) => (
                      <Link key={l} className="td-foot-a" to={href}>
                        {l}
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
              <div className="td-foot-base td-mono">
                <span>Autonomous Solar Operations Desk · India</span>
                <span>© 2026 SolarScan AI</span>
              </div>
            </div>
          </footer>
        </div>
      </div>

      <SolarQuoteWizardModal
        open={quoteOpen}
        mode={quoteMode}
        onClose={() => {
          setQuoteOpen(false);
          if (quoteMode === "scan-roof") {
            const q = searchQuery.trim();
            navigate(q ? `/map?q=${encodeURIComponent(q)}` : "/map");
          }
        }}
        onComplete={handleQuoteComplete}
      />
    </>
  );
};

export default LandingPage;

/* ---------------------------------------------------------------------- CSS */

const CSS =
  ".td-root{--td-frame:#e5452b;--td-page:#f5f1e8;--td-card:#fffdf8;--td-ink:#17140f;--td-mute:#6d665a;--td-soft:#8c8374;--td-line:rgba(23,20,15,.11);--td-line2:rgba(23,20,15,.2);--td-red:#e5452b;--td-red-ink:#c9341c;--td-mint:#c4ecd6;--td-mint-ink:#1e5c3e;--td-green:#2a9a63;--td-box:#17140f;--td-box-ink:#fff;--td-peach:#ffd2b5;--td-px:0;--td-py:0;" +
  "--td-g:clamp(20px,5vw,64px);--td-pad:clamp(8px,1.8vw,24px);--td-ease:cubic-bezier(.22,.8,.24,1);position:relative;box-sizing:border-box;width:100%;padding:var(--td-pad);background:var(--td-frame);color:var(--td-ink);font-family:" +
  SANS +
  ";-webkit-font-smoothing:antialiased}" +
  ".td-root *{box-sizing:border-box}" +
  ".td-root :where(a,button){color:inherit;text-decoration:none;font:inherit;background:none;border:0;padding:0;cursor:pointer}" +
  ".td-root :where(h1,h2,h3,p,ul,ol,li,dl,dt,dd){margin:0;padding:0;list-style:none;font:inherit}" +
  ".td-root :where(a,button):focus-visible{outline:2px solid var(--td-red);outline-offset:3px;border-radius:2px}" +
  ".td-page{position:relative;background:var(--td-page);overflow:clip}" +
  /* preloader */
  ".td-root.is-loading .td-page *{animation-play-state:paused!important}" +
  ".td-nav-mark{display:inline-flex}" +
  ".td-root.is-pre .td-nav-mark{opacity:0}" +
  ".td-pre{position:fixed;left:0;top:0;width:100%;z-index:120;color:#fff6ec}" +
  ".td-pre.is-out{pointer-events:none}" +
  ".td-pre-field{position:absolute;inset:0;overflow:hidden;background:var(--td-frame);" +
  "clip-path:polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%);" +
  "transition:clip-path 1.05s cubic-bezier(.7,0,.18,1) .25s}" +
  ".td-pre.is-out .td-pre-field{clip-path:polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,var(--td-pad) var(--td-pad),calc(100% - var(--td-pad)) var(--td-pad),calc(100% - var(--td-pad)) 101%,var(--td-pad) 101%,var(--td-pad) var(--td-pad))}" +
  ".td-pre-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,246,236,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(255,246,236,.08) 1px,transparent 1px);background-size:56px 56px;background-position:center;-webkit-mask-image:radial-gradient(70% 70% at 50% 50%,#000,transparent);mask-image:radial-gradient(70% 70% at 50% 50%,#000,transparent);animation:td-gridpan 6s linear infinite}" +
  ".td-pre-glow{position:absolute;left:50%;top:50%;width:min(70vw,620px);aspect-ratio:1;border-radius:50%;background:radial-gradient(closest-side,rgba(255,214,190,.34),transparent);transform:translate(-50%,-50%);animation:td-breathe 2.4s ease-in-out infinite alternate}" +
  ".td-pre-mark{position:absolute;left:calc(50% - 48px);top:calc(50% - 67px);width:96px;height:96px;transform:translate(0,0) scale(1);transform-origin:50% 50%;transition:transform .95s cubic-bezier(.7,0,.2,1) .12s,color .3s ease 1s}" +
  ".td-pre-mark svg{display:block;overflow:visible}" +
  ".td-pt{transform-box:fill-box;transform-origin:50% 50%;animation:td-tile .85s cubic-bezier(.2,.9,.25,1.12) both}" +
  ".td-pt-0{--tx:-60px;--ty:-40px;--r:-35deg;animation-delay:.06s}.td-pt-1{--tx:-50px;--ty:56px;--r:28deg;animation-delay:.16s}" +
  ".td-pt-2{--tx:56px;--ty:48px;--r:-24deg;animation-delay:.26s}.td-pt-3{--tx:60px;--ty:-56px;--r:180deg;animation-delay:.36s}" +
  ".td-pre.is-out .td-pre-mark{transform:translate(var(--fx,0px),var(--fy,0px)) scale(var(--fs,1));color:var(--td-red)}" +
  ".td-pre-bar{position:absolute;left:calc(50% - 127.5px);top:calc(50% + 59px);display:grid;grid-template-columns:repeat(20,8px);gap:5px}" +
  ".td-pre-bar i{width:8px;height:8px;border:1px solid rgba(255,246,236,.45);border-radius:1.5px;transition:background .3s,border-color .3s,transform .45s cubic-bezier(.3,1.6,.5,1)}" +
  ".td-pre-bar i.is-on{background:#fff6ec;border-color:#fff6ec;transform:rotate(90deg)}" +
  ".td-pre-cap{position:absolute;right:calc(var(--td-pad) + var(--td-g));top:calc(var(--td-pad) + 22px);font-size:10px;letter-spacing:.2em;color:rgba(255,246,236,.82)}" +
  ".td-pre-cap span{display:inline-block;animation:td-rise .8s var(--td-ease) .15s both}" +
  ".td-pre-num{position:absolute;left:calc(var(--td-pad) + var(--td-g));bottom:calc(var(--td-pad) + 14px);font-family:" +
  MONO +
  ";font-size:clamp(48px,8vw,112px);line-height:1;letter-spacing:-.04em;font-variant-numeric:tabular-nums;color:#fff6ec}" +
  ".td-pre-num span{display:inline-block;animation:td-rise .8s var(--td-ease) .2s both}" +
  ".td-pre-bar,.td-pre-cap,.td-pre-num,.td-pre-grid,.td-pre-glow{transition:opacity .4s ease,transform .45s var(--td-ease)}" +
  ".td-pre.is-out .td-pre-bar{opacity:0;transform:translateY(14px)}" +
  ".td-pre.is-out .td-pre-cap{opacity:0;transform:translateY(-10px);transition-delay:.05s}" +
  ".td-pre.is-out .td-pre-num{opacity:0;transform:translateY(16px);transition-delay:.1s}" +
  ".td-pre.is-out .td-pre-grid,.td-pre.is-out .td-pre-glow{opacity:0;transition-duration:.65s}" +
  ".td-wrap{width:min(1140px,100% - 2 * var(--td-g));margin:0 auto}" +
  ".td-mono{font-family:" +
  MONO +
  ";font-size:11px;letter-spacing:.14em;text-transform:uppercase}" +
  ".td-red{color:var(--td-red-ink)}" +
  /* strip + nav */
  ".td-strip{display:flex;align-items:center;justify-content:center;gap:8px;min-height:32px;padding:6px 16px;background:var(--td-mint);color:var(--td-mint-ink);font-size:12px;font-weight:500;text-align:center;animation:td-drop .7s var(--td-ease) both}" +
  ".td-strip svg{transition:transform .35s var(--td-ease)}" +
  ".td-nav{position:sticky;top:0;z-index:40;background:color-mix(in srgb,var(--td-page) 94%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid var(--td-line);transition:box-shadow .45s var(--td-ease);animation:td-fade .8s var(--td-ease) .1s both}" +
  ".td-nav.is-stuck{box-shadow:0 1px 0 var(--td-line2),0 18px 30px -26px rgba(60,30,10,.4)}" +
  ".td-clients,.td-statement,.td-flow,.td-steps,.td-numbers,.td-faq,.td-cta-sec,#td-studio{scroll-margin-top:76px}" +
  ".td-nav-in{display:flex;align-items:center;gap:20px;height:72px}" +
  ".td-logo{display:inline-flex;align-items:center;gap:9px;font-weight:600;font-size:17px;letter-spacing:-.015em}" +
  ".td-logo .td-mark{color:var(--td-red)}" +
  ".td-links{position:relative;display:flex;gap:24px;margin:0 auto}" +
  ".td-link{position:relative;color:var(--td-mute);padding:6px 0;transition:color .3s}" +
  ".td-link.is-here{color:var(--td-ink)}" +
  ".td-ind{position:absolute;left:0;bottom:-1px;height:2px;background:var(--td-red);pointer-events:none;transition:transform .6s var(--td-ease),width .6s var(--td-ease),opacity .35s}" +
  ".td-link::after{content:'';position:absolute;left:0;right:0;bottom:0;height:1px;background:var(--td-red);transform:scaleX(0);transform-origin:right;transition:transform .45s var(--td-ease)}" +
  ".td-nav-cta{display:flex;align-items:center;gap:18px}" +
  ".td-signin{color:var(--td-mute);padding:6px 4px;transition:color .25s}" +
  ".td-signin:hover{color:var(--td-ink)}" +
  ".td-btn{display:inline-flex;align-items:stretch;height:38px;font-family:" +
  MONO +
  ";font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#fff;transition:transform .18s var(--td-ease)}" +
  ".td-btn:active{transform:scale(.97)}" +
  ".td-btn-l{display:flex;align-items:center;padding:0 18px;background:var(--td-red);color:#fff;transition:background .3s;white-space:nowrap}" +
  ".td-btn-a{display:flex;align-items:center;justify-content:center;width:38px;background:var(--td-box);color:var(--td-box-ink);overflow:hidden;flex:none}" +
  ".td-btn-a svg{transition:transform .45s var(--td-ease)}" +
  ".td-btn-dark .td-btn-l{background:var(--td-box);color:var(--td-box-ink)}" +
  ".td-btn-dark .td-btn-a{background:var(--td-red);color:#fff}" +
  ".td-burger{display:none;width:40px;height:40px;margin-left:auto;position:relative}" +
  ".td-burger i{position:absolute;left:10px;right:10px;height:1.5px;background:var(--td-ink);transition:transform .4s var(--td-ease)}" +
  ".td-burger i:first-child{top:15px}.td-burger i:last-child{top:23px}" +
  ".td-burger[aria-expanded=true] i:first-child{transform:translateY(4px) rotate(45deg)}" +
  ".td-burger[aria-expanded=true] i:last-child{transform:translateY(-4px) rotate(-45deg)}" +
  ".td-menu{position:absolute;left:0;right:0;top:100%;padding:12px var(--td-g) 22px;background:var(--td-page);border-bottom:1px solid var(--td-line2);display:flex;flex-direction:column;gap:4px}" +
  ".td-menu[hidden]{display:none}" +
  ".td-menu.is-open{animation:td-drop .45s var(--td-ease) both}" +
  ".td-menu-link{padding:11px 0;font-size:18px;border-bottom:1px solid var(--td-line)}" +
  ".td-menu-link.is-here{color:var(--td-red-ink)}" +
  ".td-menu .td-btn{margin-top:14px;align-self:flex-start}" +
  /* hero */
  ".td-hero{position:relative;display:flex;flex-direction:column;align-items:center;padding:clamp(26px,5.5vh,58px) 0 0;overflow:hidden}" +
  ".td-room{position:absolute;left:0;bottom:0;width:100%;height:66%;pointer-events:none;-webkit-mask-image:linear-gradient(to bottom,transparent,#000 30%,#000 88%,transparent);mask-image:linear-gradient(to bottom,transparent,#000 30%,#000 88%,transparent)}" +
  ".td-room path,.td-room circle{fill:none;stroke:var(--td-line2);stroke-width:1;stroke-dasharray:1;stroke-dashoffset:1;animation:td-draw 1.8s var(--td-ease) var(--d,0s) forwards}" +
  ".td-room .td-arcs circle{stroke:var(--td-red);opacity:.18}" +
  ".td-ping{position:absolute;left:calc(50% - min(520px,40vw));top:clamp(20px,4vh,40px);width:7px;height:7px;border-radius:50%;background:var(--td-red);box-shadow:0 0 0 0 rgba(229,69,43,.45);animation:td-ping 2.6s ease-out 1.2s infinite}" +
  ".td-hero-copy{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 var(--td-g);width:100%;max-width:860px}" +
  ".td-h1{font-size:clamp(32px,5.3vw,78px);line-height:1.05;letter-spacing:-.04em;font-weight:500}" +
  ".td-line{display:block}" +
  ".td-line>span{display:inline-block;animation:td-rise .95s var(--td-ease) var(--d,0s) both}" +
  ".td-sub{margin-top:20px;max-width:56ch;color:var(--td-mute);font-size:clamp(14px,1.12vw,16px);line-height:1.62;animation:td-rise .95s var(--td-ease) .45s both}" +
  ".td-search{margin-top:26px;display:flex;align-items:stretch;width:min(540px,100%);background:var(--td-card);border:1px solid var(--td-line2);padding:5px;box-shadow:0 22px 46px -26px rgba(60,30,10,.26);animation:td-rise .95s var(--td-ease) .58s both}" +
  ".td-search:focus-within{border-color:var(--td-red)}" +
  ".td-search-in{flex:1;min-width:0;border:0;background:transparent;padding:0 14px;font-size:14px;color:var(--td-ink);outline:none}" +
  ".td-search-in::placeholder{color:var(--td-soft)}" +
  ".td-hero-links{margin-top:16px;display:flex;flex-wrap:wrap;justify-content:center;gap:10px 22px;font-size:10px;color:var(--td-mute);animation:td-rise .95s var(--td-ease) .68s both}" +
  ".td-hero-links a{transition:color .25s}.td-hero-links a:hover{color:var(--td-red-ink)}" +
  ".td-par{position:absolute;inset:0;pointer-events:none;transform:translate(calc(var(--td-px) * 14px),calc(var(--td-py) * 8px))}" +
  ".td-par-r{transform:translate(calc(var(--td-px) * -14px),calc(var(--td-py) * 8px))}" +
  ".td-ghost{position:absolute;width:clamp(120px,13vw,186px);aspect-ratio:1.55;animation:td-fade 1.3s var(--td-ease) .75s both}" +
  ".td-ghost-in{position:absolute;inset:0;border:1px solid var(--td-line2);background:color-mix(in srgb,var(--td-card) 58%,transparent);padding:12%;display:flex;flex-direction:column;gap:9%;animation:td-float 7s ease-in-out infinite alternate}" +
  ".td-ghost-0{left:3%;top:57%}.td-ghost-1{left:11%;top:73%}.td-ghost-2{right:7%;top:56%}.td-ghost-3{right:2.5%;top:72%}" +
  ".td-ghost-1 .td-ghost-in{animation-delay:-2.5s}.td-ghost-2 .td-ghost-in{animation-delay:-4s}.td-ghost-3 .td-ghost-in{animation-delay:-1s}" +
  ".td-ghost-bar{display:block;height:6%;width:30%;background:var(--td-line2)}" +
  ".td-ghost-line{display:block;height:3%;background:var(--td-line)}" +
  ".td-ghost-4{left:20%;top:49%;width:clamp(80px,8vw,120px)}.td-ghost-5{right:20%;top:48%;width:clamp(80px,8vw,120px)}" +
  ".td-ghost-4 .td-ghost-in{animation-delay:-5.5s}.td-ghost-5 .td-ghost-in{animation-delay:-3s}" +
  ".td-ghost-stand{position:absolute;left:50%;top:100%;width:1px;height:24%;background:var(--td-line2)}" +
  ".td-ghost-stand::after{content:'';position:absolute;left:-18px;bottom:0;width:36px;height:1px;background:var(--td-line2)}" +
  ".td-ghost-sq{position:absolute;left:-7%;top:18%;width:14%;aspect-ratio:1;background:var(--td-red)}" +
  ".td-ghost-glow{position:absolute;right:16%;top:-5px;width:10px;height:10px;border-radius:50%;background:var(--td-red);box-shadow:0 0 18px 8px rgba(229,69,43,.35)}" +
  ".td-queue-wrap{position:relative;z-index:2;width:min(460px,100% - 2 * var(--td-g));margin:clamp(32px,5vh,52px) 0 0;animation:td-rise 1s var(--td-ease) .75s both}" +
  ".td-queue{background:var(--td-card);border:1px solid var(--td-line2);border-bottom:0;box-shadow:0 30px 60px -30px rgba(60,30,10,.28);text-align:left}" +
  ".td-queue-head{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid var(--td-line);color:var(--td-mute);font-size:9.5px}" +
  ".td-queue-head span{display:inline-flex;align-items:center;gap:7px}" +
  ".td-dot-grey{width:8px;height:8px;border-radius:50%;border:1px solid var(--td-soft)}" +
  ".td-dot-live{width:6px;height:6px;border-radius:50%;background:var(--td-green);animation:td-blink 1.6s ease-in-out infinite}" +
  ".td-row{position:relative;display:flex;gap:12px;padding:13px 16px;border-bottom:1px solid var(--td-line);animation:td-rise .8s var(--td-ease) var(--d,0s) both;transition:background .4s}" +
  ".td-row::before{content:'';position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--td-red);transform:scaleY(0);transition:transform .5s var(--td-ease)}" +
  ".td-row-flag::before{transform:scaleY(1)}" +
  ".td-row-flag{background:color-mix(in srgb,var(--td-red) 5%,transparent)}" +
  ".td-row-ic{flex:none;display:flex;align-items:center;justify-content:center;width:26px;height:26px;margin-top:2px;border-radius:5px;background:var(--td-line);color:var(--td-mute);transition:background .45s,color .45s}" +
  ".td-row-done .td-row-ic{background:color-mix(in srgb,var(--td-green) 16%,transparent);color:var(--td-green)}" +
  ".td-row-flag .td-row-ic{background:var(--td-red);color:#fff}" +
  ".td-tick{stroke-dasharray:1;stroke-dashoffset:1;animation:td-draw .7s var(--td-ease) .15s forwards}" +
  ".td-row .td-tick{animation-delay:calc(var(--d,0s) + .35s)}" +
  ".td-flag{width:9px;height:9px;border:1.6px solid #fff;border-radius:1.5px}" +
  ".td-spin{width:12px;height:12px;border-radius:50%;border:1.6px solid var(--td-line2);border-top-color:var(--td-red);animation:td-spin .9s linear infinite}" +
  ".td-wait{width:10px;height:10px;border-radius:50%;border:1.4px dashed var(--td-soft)}" +
  ".td-row-tx{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}" +
  ".td-row-top{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:20px}" +
  ".td-row-tag{font-size:9px;color:var(--td-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  ".td-sign{flex:none;height:20px;padding:0 9px;border-radius:3px;background:var(--td-red);color:#fff;font-size:9px;letter-spacing:.12em;text-transform:uppercase;opacity:0;transform:translateX(6px);pointer-events:none;transition:opacity .35s var(--td-ease),transform .45s var(--td-ease),background .25s}" +
  ".td-row-flag .td-sign{opacity:1;transform:translateX(0);pointer-events:auto;transition-delay:.15s}" +
  ".td-row-flag .td-sign:active{transform:scale(.94);transition-delay:0s}" +
  ".td-sign:focus-visible{outline:2px solid var(--td-ink);outline-offset:2px}" +
  ".td-queue:focus{outline:none}" +
  ".td-queue.is-live .td-row .td-tick{animation-delay:.1s}" +
  ".td-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}" +
  ".td-row-title{font-size:13.5px;font-weight:500;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  ".td-row-sub{font-size:12px;color:var(--td-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;animation:td-fade .6s var(--td-ease) both}" +
  ".td-row-flag .td-row-sub{color:var(--td-red-ink)}" +
  /* marquee */
  ".td-clients{position:relative;padding:24px 0 30px}" +
  ".td-rule{display:flex;align-items:center;gap:16px;padding:0 var(--td-g);color:var(--td-mute);font-size:10px}" +
  ".td-rule::before,.td-rule::after{content:'';flex:1;height:1px;background:var(--td-line2)}" +
  ".td-rule .td-mono{font-size:10px}" +
  ".td-marquee{display:flex;overflow:hidden;margin-top:14px;padding:16px 0;background:color-mix(in srgb,var(--td-ink) 3.5%,transparent);-webkit-mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)}" +
  ".td-track{display:flex;flex:none;gap:64px;padding-right:64px;animation:td-slide 38s linear infinite}" +
  ".td-client{display:inline-flex;align-items:center;gap:9px;white-space:nowrap;color:var(--td-mute);font-size:14.5px;font-weight:500;letter-spacing:-.01em;transition:color .3s}" +
  ".td-client-mark{width:13px;height:13px;border:1.5px solid currentColor}" +
  ".td-cm-1{border-radius:50%}.td-cm-2{transform:rotate(45deg) scale(.82)}.td-cm-3{border-radius:3px 50% 3px 50%}" +
  /* statement */
  ".td-statement{position:relative;padding:clamp(80px,14vh,150px) 0}" +
  ".td-statement::after{content:'';position:absolute;right:0;top:8%;bottom:8%;width:calc((100% - min(1140px,100% - 2 * var(--td-g))) / 2);background-image:radial-gradient(circle,var(--td-line2) 1px,transparent 1.6px);background-size:14px 14px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 70%);mask-image:linear-gradient(90deg,transparent,#000 70%);pointer-events:none}" +
  ".td-say{max-width:25em;font-size:clamp(25px,3vw,42px);line-height:1.2;letter-spacing:-.03em;font-weight:500}" +
  ".td-word{opacity:.16}" +
  /* shared section type */
  ".td-flow,.td-steps,.td-numbers,.td-faq{padding:clamp(56px,10vh,106px) 0 0}" +
  ".td-eyebrow{color:var(--td-mute);font-size:10px}" +
  ".td-h2{margin-top:14px;max-width:18em;font-size:clamp(26px,2.9vw,40px);line-height:1.1;letter-spacing:-.03em;font-weight:500}" +
  ".td-root [data-r]{opacity:0;transform:translateY(22px);transition:opacity .9s var(--td-ease) var(--d,0s),transform 1s var(--td-ease) var(--d,0s)}" +
  ".td-root [data-r].is-in{opacity:1;transform:translateY(0)}" +
  /* agent canvas diagram */
  ".td-panel{position:relative;margin-top:36px;border:1px solid var(--td-line2);background:color-mix(in srgb,var(--td-card) 55%,transparent)}" +
  ".td-panel-head{display:grid;grid-template-columns:1fr 1fr 1fr;padding:14px 20px;border-bottom:1px solid var(--td-line);color:var(--td-mute);font-size:9.5px}" +
  ".td-panel-head span:nth-child(2){text-align:center}.td-panel-head span:nth-child(3){text-align:right}" +
  ".td-diagram{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(120px,.7fr) minmax(0,1fr);align-items:center;gap:20px;padding:34px 28px}" +
  ".td-diagram[data-r]{transform:none}" +
  ".td-wires{position:absolute;left:0;top:0;pointer-events:none;overflow:visible}" +
  ".td-wire{fill:none;stroke:var(--td-red);stroke-opacity:.58;stroke-width:1.25;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 1.3s var(--td-ease) var(--d,0s),stroke-opacity .35s,stroke-width .35s}" +
  ".td-diagram.is-in .td-wire{stroke-dashoffset:0}" +
  ".td-wire.is-hot{stroke-opacity:1;stroke-width:2.1}" +
  ".td-pulses circle{fill:var(--td-red);opacity:0;transition:opacity .6s 1.6s}" +
  ".td-diagram.is-in .td-pulses circle{opacity:.92}" +
  ".td-dcol{position:relative;z-index:1;display:flex;flex-direction:column;gap:14px}" +
  ".td-dcol-l{gap:26px;max-width:270px}" +
  ".td-dcol-r{justify-self:end;width:100%;max-width:290px}" +
  ".td-node{display:flex;align-items:center;gap:11px;padding:11px 12px;background:var(--td-card);border:1px solid var(--td-line2);opacity:0;transform:translateY(14px);transition:opacity .7s var(--td-ease) var(--d,0s),transform .8s var(--td-ease) var(--d,0s),border-color .3s,box-shadow .3s}" +
  ".td-diagram.is-in .td-node{opacity:1;transform:translateY(0)}" +
  ".td-node-ic{flex:none;display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:6px;background:var(--td-line);color:var(--td-mute)}" +
  ".td-node-ic-g{background:color-mix(in srgb,var(--td-green) 14%,transparent);color:var(--td-green)}" +
  ".td-node-tx{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}" +
  ".td-node-tag{font-size:8.5px;color:var(--td-mute)}" +
  ".td-node-title{font-size:13px;font-weight:500;letter-spacing:-.01em}" +
  ".td-node-sub{font-size:11.5px;color:var(--td-mute)}" +
  ".td-node-ok{flex:none;display:flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:50%;background:color-mix(in srgb,var(--td-green) 16%,transparent);color:var(--td-green)}" +
  ".td-node-ok .td-tick{animation:none;transition:stroke-dashoffset .6s var(--td-ease) calc(var(--d,0s) + 1.1s)}" +
  ".td-diagram.is-in .td-node-ok .td-tick{stroke-dashoffset:0}" +
  ".td-dhub{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:16px}" +
  ".td-hub{position:relative;display:flex;align-items:center;justify-content:center;width:78px;height:78px;border-radius:14px;background:#17140f;color:#fff;box-shadow:0 0 0 10px color-mix(in srgb,var(--td-red) 12%,transparent),0 18px 40px -12px rgba(23,20,15,.45);transform:scale(.6);opacity:0;transition:transform 1s cubic-bezier(.3,1.5,.5,1) .4s,opacity .6s .4s}" +
  ".td-diagram.is-in .td-hub{transform:scale(1);opacity:1}" +
  ".td-hub-ring{position:absolute;inset:-10px;border-radius:20px;border:1px solid var(--td-red);opacity:0;animation:td-ring 2.8s ease-out 1.6s infinite}" +
  ".td-hub-chips{display:flex;gap:6px}" +
  ".td-chip-dot{display:inline-block;width:4px;height:4px;margin-right:5px;border-radius:50%;background:currentColor;vertical-align:1px}" +
  ".td-flow{position:relative}" +
  ".td-hline{position:absolute;left:0;right:0;height:1px;background:var(--td-red);opacity:.32;transform:scaleX(0);transition:transform 1.8s var(--td-ease) .1s;pointer-events:none}" +
  ".td-flow:has(.td-diagram.is-in) .td-hline{transform:scaleX(1)}" +
  ".td-port{fill:var(--td-page);stroke:var(--td-red);stroke-width:1.2;opacity:0;transition:opacity .45s var(--td-ease) var(--d,0s)}" +
  ".td-diagram.is-in .td-port{opacity:1}" +
  ".td-chip{padding:4px 7px;border:1px solid var(--td-line2);font-size:8.5px;color:var(--td-mute);background:var(--td-card);animation:td-chip 3.6s ease-in-out infinite;animation-delay:calc(var(--i) * 1.2s)}" +
  /* steps */
  ".td-cols{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-top:40px;border-left:1px solid var(--td-line2)}" +
  ".td-col{position:relative;display:flex;flex-direction:column;padding:18px 18px 26px;border-right:1px solid var(--td-line2);transition:background .4s}" +
  ".td-col::before{content:'';position:absolute;left:-1px;right:-1px;top:-1px;height:2px;background:var(--td-red);transform:scaleX(var(--k,0));transform-origin:left}" +
  ".td-col-label{display:flex;align-items:center;margin-left:-14px;color:var(--td-mute);font-size:9.5px;transition:color .5s var(--td-ease)}" +
  ".td-col-label::before{content:'';flex:none;width:6px;height:6px;margin-right:8px;background:var(--td-red);transform:scale(0);transition:transform .5s var(--td-ease)}" +
  ".td-col.is-lit .td-col-label{color:var(--td-red-ink)}" +
  ".td-col.is-lit .td-col-label::before{transform:scale(1)}" +
  ".td-col-art{display:block;margin:22px 0 26px;aspect-ratio:4/3;color:var(--td-ink)}" +
  ".td-col-art svg{display:block;width:100%;height:100%;overflow:visible}" +
  ".td-col-art path,.td-col-art circle{fill:none;stroke:currentColor;stroke-width:.85}" +
  ".td-col-art .td-dr{stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 1.6s var(--td-ease) calc(var(--d,0s) + .3s)}" +
  ".td-col.is-in .td-col-art .td-dr{stroke-dashoffset:0}" +
  ".td-col-art circle:not(.td-dr):not(.td-ic-red):not(.td-ic-soft){fill:var(--td-page)}" +
  ".td-col-art .td-ic-red{fill:var(--td-red);stroke:none}" +
  ".td-col-art .td-ic-soft{stroke:var(--td-soft)}" +
  ".td-spinslow{transform-origin:80px 60px;animation:td-spin 26s linear infinite}" +
  ".td-layer{transition:transform .6s var(--td-ease),stroke-dashoffset 1.6s var(--td-ease) calc(var(--d,0s) + .3s)}" +
  ".td-col-title{font-size:15px;font-weight:500;line-height:1.3;letter-spacing:-.01em;max-width:17em}" +
  ".td-col-body{margin-top:10px;font-size:13px;line-height:1.58;color:var(--td-mute)}" +
  /* numbers */
  ".td-statcard{position:relative;overflow:hidden;border:1px solid var(--td-line2);background:linear-gradient(160deg,var(--td-card),color-mix(in srgb,var(--td-peach) 28%,var(--td-page)));min-height:clamp(380px,44vw,500px)}" +
  ".td-curve{position:absolute;right:0;bottom:0;width:100%;height:84%;color:var(--td-red);clip-path:inset(0 100% 0 0);transition:clip-path 2.4s cubic-bezier(.6,0,.2,1) .2s}" +
  ".td-statcard.is-in .td-curve{clip-path:inset(0 0 0 0)}" +
  ".td-curve-line{fill:none;stroke:var(--td-red);stroke-width:1.6;vector-effect:non-scaling-stroke}" +
  ".td-stat-copy{position:relative;padding:clamp(24px,3.4vw,44px) clamp(24px,3.4vw,44px) clamp(90px,10vw,130px);max-width:500px}" +
  ".td-h3{margin-top:14px;font-size:clamp(22px,2.2vw,30px);line-height:1.16;letter-spacing:-.025em;font-weight:500}" +
  ".td-soft{color:var(--td-mute)}" +
  ".td-stats{display:grid;grid-template-columns:1fr 1fr;gap:26px 30px;margin-top:34px}" +
  ".td-stat{border-left:1px solid var(--td-line2);padding-left:14px}" +
  ".td-stat-n{font-size:clamp(30px,3vw,42px);letter-spacing:-.04em;font-weight:500;font-variant-numeric:tabular-nums}" +
  ".td-count{display:inline-grid}.td-count>span{grid-area:1/1}.td-count-size{visibility:hidden}" +
  ".td-stat-l{margin-top:6px;font-size:12px;line-height:1.45;color:var(--td-mute);max-width:17em}" +
  /* faq */
  ".td-faq-grid{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:40px}" +
  ".td-h2-faq{max-width:10em}" +
  ".td-acc{border-top:1px solid var(--td-line2)}" +
  ".td-q{border-bottom:1px solid var(--td-line2)}" +
  ".td-q-btn{display:flex;width:100%;align-items:center;justify-content:space-between;gap:16px;padding:18px 0;text-align:left;font-size:15px;font-weight:500;letter-spacing:-.01em;transition:color .3s}" +
  ".td-chev{flex:none;color:var(--td-mute);transition:transform .5s var(--td-ease)}" +
  ".td-q.is-open .td-chev{transform:rotate(180deg)}" +
  ".td-a{display:grid;grid-template-rows:0fr;transition:grid-template-rows .55s var(--td-ease)}" +
  ".td-q.is-open .td-a{grid-template-rows:1fr}" +
  ".td-a-in{overflow:hidden;min-height:0;visibility:hidden;transition:visibility 0s .55s}" +
  ".td-q.is-open .td-a-in{visibility:visible;transition-delay:0s}" +
  ".td-a-in p{padding:0 32px 20px 0;font-size:13.5px;line-height:1.62;color:var(--td-mute);opacity:0;transform:translateY(-6px);transition:opacity .4s,transform .5s var(--td-ease)}" +
  ".td-q.is-open .td-a-in p{opacity:1;transform:translateY(0);transition-delay:.12s}" +
  /* cta */
  ".td-cta-sec{padding:clamp(70px,12vh,124px) 0 0}" +
  ".td-cta{--td-gx:24%;--td-gy:30%;position:relative;overflow:hidden;display:flex;justify-content:center;text-align:center;border:1px solid var(--td-line2);padding:clamp(56px,8vw,92px) var(--td-g);background:radial-gradient(42% 80% at var(--td-gx) var(--td-gy),var(--td-peach),transparent 72%),radial-gradient(60% 55% at 50% 112%,color-mix(in srgb,var(--td-red) 60%,var(--td-peach)),transparent 72%),linear-gradient(100deg,color-mix(in srgb,var(--td-peach) 45%,var(--td-page)),color-mix(in srgb,var(--td-peach) 12%,var(--td-page)) 75%)}" +
  ".td-cta-dots{position:absolute;left:0;right:0;bottom:0;height:46%;background-image:radial-gradient(circle,color-mix(in srgb,var(--td-red) 55%,transparent) 1px,transparent 1.6px);background-size:12px 12px;-webkit-mask-image:linear-gradient(to top,#000,transparent);mask-image:linear-gradient(to top,#000,transparent);opacity:.55}" +
  ".td-cta-in{position:relative;display:flex;flex-direction:column;align-items:center}" +
  ".td-h2-cta{max-width:none;font-size:clamp(30px,3.6vw,52px)}" +
  ".td-cta-sub{margin:16px 0 26px;max-width:42ch;font-size:14px;line-height:1.6;color:var(--td-mute)}" +
  /* footer */
  ".td-foot{padding:clamp(60px,10vh,96px) 0 32px}" +
  ".td-foot-grid{display:grid;grid-template-columns:1.4fr repeat(4,minmax(0,1fr));gap:28px;align-items:start}" +
  ".td-foot-col{display:flex;flex-direction:column;gap:9px}" +
  ".td-foot-h{font-size:12.5px;font-weight:600;margin-bottom:4px}" +
  ".td-foot-a{font-size:12.5px;color:var(--td-mute);transition:color .3s;overflow-wrap:anywhere}" +
  ".td-foot-base{display:flex;justify-content:space-between;gap:16px;margin-top:56px;padding-top:18px;border-top:1px solid var(--td-line);color:var(--td-mute);font-size:9.5px}" +
  /* hover */
  "@media (hover:hover) and (pointer:fine){" +
  ".td-strip:hover svg{transform:translateX(4px)}" +
  ".td-link:hover{color:var(--td-ink)}.td-link:hover::after{transform:scaleX(1);transform-origin:left}" +
  ".td-btn:hover .td-btn-l{background:var(--td-red-ink)}.td-btn-dark:hover .td-btn-l{background:var(--td-red-ink);color:#fff}" +
  ".td-btn:hover .td-btn-a svg{animation:td-nudge .55s var(--td-ease)}" +
  ".td-marquee:hover .td-track{animation-play-state:paused}" +
  ".td-client:hover{color:var(--td-ink)}" +
  ".td-node:hover{border-color:var(--td-red);box-shadow:0 10px 24px -14px rgba(229,69,43,.55)}" +
  ".td-col:hover{background:color-mix(in srgb,var(--td-card) 70%,transparent)}" +
  ".td-sign:hover{background:var(--td-red-ink)}" +
  ".td-col:hover .td-layer-0{transform:translateY(-8px)}.td-col:hover .td-layer-2{transform:translateY(8px)}" +
  ".td-q-btn:hover{color:var(--td-red-ink)}" +
  ".td-foot-a:hover{color:var(--td-ink)}" +
  "}" +
  /* responsive */
  "@media (max-width:1180px){.td-ghost-4,.td-ghost-5{display:none}}" +
  "@media (max-width:1020px){" +
  ".td-links,.td-nav-cta{display:none}.td-burger{display:block}" +
  ".td-cols{grid-template-columns:repeat(2,minmax(0,1fr));border-top:1px solid var(--td-line2)}" +
  ".td-col{border-bottom:1px solid var(--td-line2)}" +
  ".td-foot-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.td-foot-grid>div:first-child{grid-column:1/-1}" +
  ".td-ghost-1,.td-ghost-3{display:none}" +
  ".td-statement::after{display:none}" +
  "}" +
  "@media (max-width:760px){" +
  ".td-par{display:none}" +
  ".td-panel-head{display:none}" +
  ".td-diagram{grid-template-columns:minmax(0,1fr);gap:46px;padding:26px 18px}" +
  ".td-dcol-l,.td-dcol-r{max-width:none;width:100%;justify-self:stretch}.td-dcol-l{gap:12px}" +
  ".td-statcard{min-height:0}.td-curve{width:100%;height:46%;opacity:.55}" +
  ".td-stat-copy{padding-bottom:160px}" +
  ".td-faq-grid{grid-template-columns:minmax(0,1fr);gap:26px}" +
  "}" +
  "@media (max-width:540px){" +
  ".td-h1{font-size:7.6vw}" +
  ".td-search{flex-direction:column;gap:6px}.td-search-in{padding:10px 12px}.td-search .td-btn{width:100%;justify-content:space-between}.td-search .td-btn-l{flex:1;justify-content:center}" +
  ".td-cols{grid-template-columns:minmax(0,1fr)}" +
  ".td-col-art{max-width:260px}" +
  ".td-stats{grid-template-columns:minmax(0,1fr)}" +
  ".td-foot-grid{grid-template-columns:repeat(2,minmax(0,1fr))}" +
  ".td-foot-base{flex-direction:column;gap:8px}" +
  ".td-ping{display:none}" +
  "}" +
  "@media (prefers-reduced-motion:reduce){" +
  ".td-root *,.td-root *::before,.td-root *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;animation-delay:0s!important;transition-duration:.01ms!important;transition-delay:0s!important}" +
  ".td-pulses,.td-hub-ring,.td-pre{display:none}" +
  "}" +
  "@keyframes td-draw{to{stroke-dashoffset:0}}" +
  "@keyframes td-tile{from{opacity:0;transform:translate(var(--tx),var(--ty)) rotate(var(--r)) scale(.4)}to{opacity:1;transform:translate(0,0) rotate(0deg) scale(1)}}" +
  "@keyframes td-gridpan{to{background-position:calc(50% + 56px) calc(50% + 56px)}}" +
  "@keyframes td-breathe{from{opacity:.65;transform:translate(-50%,-50%) scale(.92)}to{opacity:1;transform:translate(-50%,-50%) scale(1.06)}}" +
  "@keyframes td-rise{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:translateY(0)}}" +
  "@keyframes td-fade{from{opacity:0}to{opacity:1}}" +
  "@keyframes td-drop{from{opacity:0;transform:translateY(-100%)}to{opacity:1;transform:translateY(0)}}" +
  "@keyframes td-float{from{transform:translateY(-6px)}to{transform:translateY(6px)}}" +
  "@keyframes td-ping{0%{box-shadow:0 0 0 0 rgba(229,69,43,.45)}80%,100%{box-shadow:0 0 0 14px rgba(229,69,43,0)}}" +
  "@keyframes td-blink{50%{opacity:.35}}" +
  "@keyframes td-spin{to{transform:rotate(360deg)}}" +
  "@keyframes td-slide{to{transform:translateX(-100%)}}" +
  "@keyframes td-ring{0%{opacity:.6;transform:scale(.9)}100%{opacity:0;transform:scale(1.35)}}" +
  "@keyframes td-chip{0%,30%,100%{border-color:var(--td-line2);color:var(--td-mute)}10%,22%{border-color:var(--td-red);color:var(--td-red-ink)}}" +
  "@keyframes td-nudge{0%{transform:translateX(0)}45%{transform:translateX(14px)}46%{transform:translateX(-14px)}100%{transform:translateX(0)}}";
