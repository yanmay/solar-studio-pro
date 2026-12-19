import { useLayoutEffect, useRef } from "react";
import { Check } from "lucide-react";
import gsap from "gsap";
import { cn } from "@/lib/utils";
import { TesselSplitBtn } from "@/components/ui/tessel-primitives";

interface GisGuideProps {
  currentStep: 1 | 2 | 3 | 4;
  onOpenWorkspace: () => void;
  compact?: boolean;
}

const steps = [
  { tag: "01 / LOCATE", label: "Find the roof", detail: "Search an address or use your location." },
  { tag: "02 / POLYGON", label: "Trace the boundary", detail: "Click each corner, then close the polygon." },
  { tag: "03 / GEOMETRY", label: "Tune the layout", detail: "Set tilt, setbacks, walkways, and shade." },
  { tag: "04 / DOSSIER", label: "Run the model", detail: "Generate yield, savings, and payback." },
];

export function GisGuide({ currentStep, onOpenWorkspace, compact = false }: GisGuideProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!rootRef.current) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(
      rootRef.current.querySelectorAll("[data-guide-item]"),
      { y: 8, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.48, stagger: 0.06, ease: "power3.out" }
    );
  }, [currentStep]);

  return (
    <div
      ref={rootRef}
      className={cn(
        "pointer-events-auto border border-[#17140f]/25 bg-[#fffdf8] text-[#17140f] shadow-[0_28px_56px_-26px_rgba(60,30,10,0.42)]",
        compact ? "w-[min(330px,calc(100vw-32px))]" : "w-full"
      )}
    >
      {/* Tessel Queue Header */}
      <div className="flex items-center justify-between border-b border-[#17140f]/12 px-4 py-2.5">
        <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6d665a]">
          <span className="h-2 w-2 rounded-full border border-[#8c8374]" />
          Solar workspace
        </span>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#1e5c3e]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2a9a63] animate-pulse" />
            Step 0{currentStep}/04
          </span>
          {compact && (
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="grid h-6 w-6 place-items-center bg-[#17140f] text-white transition hover:bg-[#e5452b] cursor-pointer"
              aria-label="Open workspace controls"
              title="Open workspace controls"
            >
              <span className="font-mono text-[11px] leading-none">→</span>
            </button>
          )}
        </div>
      </div>

      <div className="px-4 pt-3 pb-1">
        <h2 className="text-[14px] font-medium tracking-[-0.015em] text-[#17140f]">
          Map a roof in four moves
        </h2>
      </div>

      {/* Tessel Queue Rows */}
      <div className="mt-1 divide-y divide-[#17140f]/10 border-t border-[#17140f]/10">
        {steps.map(({ tag, label, detail }, index) => {
          const step = index + 1;
          const active = step === currentStep;
          const complete = step < currentStep;
          return (
            <div
              key={label}
              data-guide-item
              className={cn(
                "relative flex items-start gap-3 px-4 py-2.5 transition-colors",
                active ? "bg-[#e5452b]/[0.05]" : "bg-[#fffdf8]"
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-[3px] bg-[#e5452b]"
                />
              )}
              <span
                className={cn(
                  "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-[4px] font-mono text-[10px]",
                  active
                    ? "bg-[#e5452b] text-white"
                    : complete
                    ? "bg-[#2a9a63]/16 text-[#2a9a63]"
                    : "bg-[#17140f]/10 text-[#6d665a]"
                )}
              >
                {complete ? <Check className="h-3.5 w-3.5" /> : `0${step}`}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-[#8c8374]">
                  {tag}
                </span>
                <span className="block text-[13px] font-medium tracking-[-0.01em] text-[#17140f]">
                  {label}
                </span>
                <span className="mt-0.5 block truncate text-[11.5px] text-[#6d665a]">
                  {detail}
                </span>
              </span>
            </div>
          );
        })}
      </div>

      {!compact && (
        <div className="p-3 border-t border-[#17140f]/12">
          <TesselSplitBtn onClick={onOpenWorkspace} className="w-full justify-between">
            Open mapping controls
          </TesselSplitBtn>
        </div>
      )}
    </div>
  );
}
