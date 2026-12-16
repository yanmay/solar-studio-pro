import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, BatteryCharging, Camera, FolderClock, MapPin, ShieldCheck, Sparkles } from "lucide-react";

const ENTRY_PATHS = [
  {
    id: "satellite-map",
    badge: "MOST POPULAR · 60 SEC",
    title: "Design on Satellite Map",
    description:
      "Search your address, trace your roof on high-res satellite imagery, and get live kWp sizing, PM Surya Ghar subsidy, and 25-year savings.",
    cta: "Launch Satellite Designer",
    to: "/map",
    icon: MapPin,
    accent: "primary" as const,
  },
  {
    id: "photo-estimate",
    badge: "NO MAP TRACING",
    title: "Estimate from a Roof Photo",
    description:
      "Upload a photo of your terrace or rooftop to estimate usable area and jump straight into live pricing and panel layout.",
    cta: "Start Photo Estimate",
    to: "/map?mode=photo",
    icon: Camera,
    accent: "neutral" as const,
  },
  {
    id: "battery-upgrade",
    badge: "HYBRID & BACKUP",
    title: "Add Battery to Existing Solar",
    description:
      "Already have rooftop panels? Size an LFP home backup battery for grid outages and Time-of-Day tariff savings.",
    cta: "Configure Backup Storage",
    to: "/map?focus=battery",
    icon: BatteryCharging,
    accent: "neutral" as const,
  },
  {
    id: "saved-quote",
    badge: "RETURNING HOMEOWNER",
    title: "View My Saved Quote",
    description:
      "Reopen your saved rooftop scan, compare cash vs 7% SBI Surya Ghar EMI, or download your 8-page feasibility PDF.",
    cta: "Open Saved Scans",
    to: "/my-scans",
    icon: FolderClock,
    accent: "neutral" as const,
  },
];

export default function GetStartedPage() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "How Do You Want to Start? | SolarScan AI";
  }, []);

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-slate-900 antialiased flex flex-col justify-between px-5 py-8 md:px-10 md:py-12 selection:bg-[#FF6600]/30">
      {/* Top minimal bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>

        <Link to="/" className="flex items-center gap-2" aria-label="SolarScan AI home">
          <svg width="28" height="22" viewBox="18 26 64 45" fill="none" aria-hidden="true" className="shrink-0"><path d="M 21.5 67 L 58.5 30 L 76.5 48 L 67.1 48 L 58.5 39.4 L 30.9 67 Z" fill="#17140f" /><polygon points="55,49 65.5,49 57.5,57 47,57" fill="#FF6600" /><polygon points="67.5,49 78,49 70,57 59.5,57" fill="#FF6600" /><polygon points="47,59 57.5,59 49.5,67 39,67" fill="#FF6600" /></svg>
          <span className="text-sm font-bold tracking-tight text-slate-900">
            SolarScan <span className="font-semibold text-[#FF6600]">AI</span>
          </span>
        </Link>

        <Link
          to="/auth/signin"
          className="text-xs font-semibold text-slate-700 hover:text-[#FF6600] transition-colors"
        >
          Sign In
        </Link>
      </header>

      {/* Main 4-path fork */}
      <main className="mx-auto my-10 w-full max-w-5xl">
        <div className="text-center max-w-2xl mx-auto mb-10 md:mb-12">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF6600]/30 bg-[#FF6600]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#EA580C] mb-4">
            <Sparkles className="h-3 w-3" />
            Free for homeowners · Zero sales visits
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.1] text-balance">
            How do you want to start?
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 text-balance">
            Pick your fastest path to a transparent rooftop solar design, live PM Surya Ghar pricing, and vetted local installation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {ENTRY_PATHS.map((item) => {
            const Icon = item.icon;
            const isPrimary = item.accent === "primary";
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.to)}
                className={`group relative flex flex-col justify-between text-left rounded-2xl p-6 transition-all duration-200 cursor-pointer active:scale-[0.99] ${
                  isPrimary
                    ? "border border-[#FF6600]/60 bg-gradient-to-br from-orange-50 via-white to-white shadow-[0_16px_45px_rgba(255,102,0,0.12)] hover:border-[#FF6600]"
                    : "border border-slate-200 bg-white shadow-sm hover:border-slate-300 hover:bg-slate-50/70"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <span
                      className={`grid h-11 w-11 place-items-center rounded-xl border ${
                        isPrimary
                          ? "border-[#FF6600]/40 bg-[#FF6600]/15 text-[#EA580C]"
                          : "border-slate-200 bg-slate-50 text-slate-800 group-hover:text-[#EA580C] group-hover:border-[#FF6600]/30"
                      } transition-colors`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase ${
                        isPrimary
                          ? "bg-orange-100 text-[#EA580C]"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.badge}
                    </span>
                  </div>

                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between pt-4 border-t border-slate-200">
                  <span
                    className={`text-xs font-bold ${
                      isPrimary ? "text-[#EA580C]" : "text-slate-800 group-hover:text-[#EA580C]"
                    } transition-colors`}
                  >
                    {item.cta}
                  </span>
                  <span
                    className={`grid h-8 w-8 place-items-center rounded-full transition-transform duration-200 group-hover:translate-x-0.5 ${
                      isPrimary
                        ? "bg-[#FF6600] text-white"
                        : "bg-slate-100 text-slate-700 group-hover:bg-[#FF6600] group-hover:text-white"
                    }`}
                  >
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </main>

      {/* Bottom trust footer */}
      <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          MNRE ALMM-approved hardware
        </span>
        <span>·</span>
        <span>PM Surya Ghar subsidy up to ₹78,000</span>
        <span>·</span>
        <span>No spam calls or door-to-door sales pitches</span>
      </footer>
    </div>
  );
}
