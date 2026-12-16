import type { ReactNode } from "react";
import { Menu } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export interface SiteNavLink {
  title: string;
  to: string;
}

interface SiteNavbarProps {
  actions?: ReactNode;
  links?: SiteNavLink[];
  cta?: { label: string; to: string } | null;
  className?: string;
}

const DEFAULT_LINKS: SiteNavLink[] = [
  { title: "Map", to: "/map" },
  { title: "Sample Report", to: "/dashboard" },
  { title: "Market Insights", to: "/market-insights" },
  { title: "Policy Tracker", to: "/policy-tracker" },
  { title: "API Docs", to: "/api/docs" },
];

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "relative flex h-10 items-center rounded-md px-3 text-sm font-medium",
    "transition-[color,background-color,transform] duration-200 ease-emil active:scale-[0.98]",
    isActive
      ? "bg-orange-50 text-slate-900 font-semibold after:absolute after:inset-x-3 after:-bottom-[13px] after:h-0.5 after:bg-[#ff6600]"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  );

export function SiteNavbar({
  actions,
  links = DEFAULT_LINKS,
  cta = { label: "Launch Analyzer", to: "/map" },
  className,
}: SiteNavbarProps) {
  return (
    <nav
      className={cn(
        "sticky top-0 z-50 border-b border-slate-200/90 bg-white/92 backdrop-blur-2xl shadow-xs",
        className,
      )}
      aria-label="Primary navigation"
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 md:px-8">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex h-10 items-center gap-2.5" aria-label="SolarScan AI home">
            <svg width="26" height="20" viewBox="18 26 64 45" fill="none" aria-hidden="true" className="shrink-0">
              <path d="M 21.5 67 L 58.5 30 L 76.5 48 L 67.1 48 L 58.5 39.4 L 30.9 67 Z" fill="#0F172A" />
              <polygon points="55,49 65.5,49 57.5,57 47,57" fill="#FF6600" />
              <polygon points="67.5,49 78,49 70,57 59.5,57" fill="#FF6600" />
              <polygon points="47,59 57.5,59 49.5,67 39,67" fill="#FF6600" />
            </svg>
            <span className="text-[15px] font-bold text-slate-900">
              SolarScan <span className="text-[#FF6600]">AI</span>
            </span>
          </Link>

          <div className="hidden items-center gap-1 lg:flex">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} className={navLinkClass}>
                {link.title}
              </NavLink>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {actions}
          {cta && (
            <Link
              to={cta.to}
              className="hidden h-10 items-center rounded-lg bg-[#FF6600] px-4 text-sm font-semibold text-white shadow-sm transition-[background-color,transform] duration-150 ease-emil hover:bg-[#EA580C] active:scale-[0.97] sm:flex"
            >
              {cta.label}
            </Link>
          )}

          <Sheet>
            <SheetTrigger asChild>
              <button
                className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-[color,background-color,transform] duration-150 ease-emil hover:text-slate-900 active:scale-[0.97] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="border-slate-200 bg-white text-slate-900">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2.5 text-slate-900">
                  <img src="/logo.png" alt="" className="h-8 w-8 object-contain" />
                  SUNPOWER <span className="text-[#FF6600]">LINK</span>
                </SheetTitle>
              </SheetHeader>
              <div className="mt-8 flex flex-col gap-1">
                {links.map((link) => (
                  <NavLink key={link.to} to={link.to} className={navLinkClass}>
                    {link.title}
                  </NavLink>
                ))}
                {cta && (
                  <Link
                    to={cta.to}
                    className="mt-4 flex h-10 items-center justify-center rounded-lg bg-[#FF6600] font-semibold text-white transition-transform duration-150 ease-emil active:scale-[0.97]"
                  >
                    {cta.label}
                  </Link>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </nav>
  );
}

export default SiteNavbar;
