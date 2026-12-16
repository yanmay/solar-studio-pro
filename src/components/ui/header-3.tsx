import * as React from "react";
import { createPortal } from "react-dom";
import {
  BarChart3,
  BatteryCharging,
  BookOpen,
  Building2,
  Code2,
  Compass,
  FileText,
  HeartHandshake,
  Layers3,
  Leaf,
  Mail,
  ShieldCheck,
  Sun,
  Users,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { cn } from "@/lib/utils";

type LinkItem = {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
};

const productLinks: LinkItem[] = [
  { title: "Rooftop Analyzer", href: "/map", icon: Layers3, description: "Trace your roof and calculate solar potential." },
  { title: "Solar Panels", href: "/products/solar-panels", icon: Sun, description: "ALMM Tier-1 550Wp TOPCon bifacial modules." },
  { title: "Battery Storage", href: "/products/batteries", icon: BatteryCharging, description: "Silent LiFePO4 backup & peak tariff savings." },
  { title: "Multi-Property Portfolio", href: "/portfolio", icon: Building2, description: "Compare subsidies, EV & ROI across all your roofs." },
  { title: "API Docs", href: "/api/docs", icon: Code2, description: "Connect solar intelligence to your own workflow." },
];

const companyLinks: LinkItem[] = [
  { title: "About Us", href: "/about", icon: Compass, description: "Why our neutral marketplace beats dealer markups." },
  { title: "Education Hub", href: "/education", icon: BookOpen, description: "PM Surya Ghar, net-metering & buyer checklists." },
  { title: "Market Insights", href: "/market-insights", icon: BarChart3, description: "Compare capacity, cost and payback benchmarks." },
  { title: "Policy Tracker", href: "/policy-tracker", icon: ShieldCheck, description: "Follow subsidies, tariffs and state regulations." },
];

const companyLinks2: LinkItem[] = [
  { title: "Care+ Rescue", href: "/care-plus", icon: HeartHandshake },
  { title: "Contact", href: "/contact", icon: Mail },
  { title: "Installer Partners", href: "/installer/signup", icon: Users },
  { title: "Privacy", href: "/privacy", icon: Leaf },
  { title: "Terms", href: "/terms", icon: FileText },
];

export function TesselMark({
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

function SplitArrow() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-0.5">
      <path d="M1.5 6h8.2M6.6 2.6L10 6 6.6 9.4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function useScroll(threshold = 10) {
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const update = () => setScrolled(window.scrollY > threshold);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [threshold]);
  return scrolled;
}

function ListItem({ title, href, icon: Icon, description }: LinkItem) {
  const isSection = href.startsWith("#");
  const className =
    "group flex items-start gap-3 border border-transparent p-3 transition-colors hover:border-[#17140f]/15 hover:bg-[#f5f1e8]";
  const content = (
    <>
      <span className="grid size-8 shrink-0 place-items-center rounded-[5px] border border-[#e5452b]/25 bg-[#e5452b]/10 text-[#c9341c] transition-colors group-hover:bg-[#e5452b] group-hover:text-white">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-medium tracking-[-0.01em] text-[#17140f]">{title}</span>
        {description && <span className="mt-0.5 block text-[11.5px] leading-relaxed text-[#6d665a]">{description}</span>}
      </span>
    </>
  );

  return isSection ? <a href={href} className={className}>{content}</a> : <Link to={href} className={className}>{content}</Link>;
}

type MobileMenuProps = React.ComponentProps<"div"> & { open: boolean; onClose: () => void };

function MobileMenu({ open, onClose, className, ...props }: MobileMenuProps) {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || typeof window === "undefined") return null;
  return createPortal(
    <div
      id="mobile-menu"
      className={cn(
        "fixed inset-x-0 bottom-0 top-16 z-[90] flex flex-col overflow-y-auto border-y border-[#17140f]/20 bg-[#f5f1e8] p-5 text-[#17140f] md:hidden",
        className
      )}
      {...props}
    >
      <div className="mb-5 flex items-center justify-between border-b border-[#17140f]/15 pb-3">
        <span className="font-mono text-[11px] uppercase tracking-[.16em] text-[#c9341c]">Solar Operations Desk</span>
        <button
          type="button"
          onClick={onClose}
          className="grid size-9 place-items-center border border-[#17140f]/20 text-[#17140f] hover:bg-[#fffdf8]"
          aria-label="Close navigation"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="flex flex-col gap-0.5">
        <p className="px-2 pb-1 font-mono text-[10px] uppercase tracking-[.16em] text-[#6d665a]">Product</p>
        {productLinks.map((link) => <MobileLink key={link.title} item={link} onClose={onClose} />)}
        <p className="mt-4 px-2 pb-1 font-mono text-[10px] uppercase tracking-[.16em] text-[#6d665a]">Company</p>
        {companyLinks.map((link) => <MobileLink key={link.title} item={link} onClose={onClose} />)}
        {companyLinks2.map((link) => <MobileLink key={link.title} item={link} onClose={onClose} />)}
      </div>
      <div className="mt-auto flex flex-col gap-2.5 border-t border-[#17140f]/15 pt-5">
        <Link
          to="/auth/signin"
          onClick={onClose}
          className="flex h-10 items-center justify-center border border-[#17140f]/20 bg-[#fffdf8] font-mono text-[11px] uppercase tracking-[.14em] text-[#17140f]"
        >
          Sign In
        </Link>
        <Link
          to="/contact"
          onClick={onClose}
          className="group inline-flex h-10 items-stretch justify-between font-mono text-[11px] uppercase tracking-[.14em] text-white"
        >
          <span className="flex flex-1 items-center justify-center bg-[#e5452b] px-4">Talk to Us</span>
          <span className="flex w-10 items-center justify-center bg-[#17140f] text-white">
            <SplitArrow />
          </span>
        </Link>
      </div>
    </div>,
    document.body
  );
}

function MobileLink({ item, onClose }: { item: LinkItem; onClose: () => void }) {
  const Icon = item.icon;
  const className =
    "flex min-h-11 items-center gap-3 border-b border-[#17140f]/10 px-2 text-[15px] text-[#17140f] transition-colors hover:text-[#c9341c]";
  const children = (
    <>
      <Icon className="size-4 text-[#e5452b]" />
      <span>{item.title}</span>
    </>
  );
  return item.href.startsWith("#") ? (
    <a href={item.href} onClick={onClose} className={className}>{children}</a>
  ) : (
    <Link to={item.href} onClick={onClose} className={className}>{children}</Link>
  );
}

export function Header() {
  const scrolled = useScroll(8);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-[100] bg-[#f5f1e8]/95 backdrop-blur-md transition-shadow duration-300",
        scrolled ? "shadow-[0_1px_0_rgba(23,20,15,.18),0_18px_30px_-26px_rgba(60,30,10,.35)]" : "border-b border-[#17140f]/10"
      )}
    >
      <nav
        className="mx-auto flex h-[68px] w-full max-w-[1160px] items-center justify-between px-5 md:px-8"
        aria-label="Landing navigation"
      >
        <Link to="/" className="inline-flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.015em] text-[#17140f]" aria-label="SolarScan AI home">
          <TesselMark size={22} />
          <span>
            SolarScan <span className="text-[#e5452b]">AI</span>
          </span>
        </Link>

        <NavigationMenu className="hidden md:flex">
          <NavigationMenuList className="gap-1">
            <NavigationMenuItem>
              <NavigationMenuTrigger className="h-9 rounded-none bg-transparent px-3 font-mono text-[11px] uppercase tracking-[.14em] text-[#6d665a] hover:bg-transparent hover:text-[#17140f] data-[state=open]:bg-transparent data-[state=open]:text-[#17140f]">
                Product
              </NavigationMenuTrigger>
              <NavigationMenuContent className="rounded-none border border-[#17140f]/20 bg-[#fffdf8] p-2 shadow-[0_24px_50px_-24px_rgba(60,30,10,.28)]">
                <ul className="grid w-[460px] grid-cols-2 gap-1 bg-[#fffdf8] p-1">
                  {productLinks.map((item) => (
                    <li key={item.title}><ListItem {...item} /></li>
                  ))}
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>

            <NavigationMenuItem>
              <NavigationMenuTrigger className="h-9 rounded-none bg-transparent px-3 font-mono text-[11px] uppercase tracking-[.14em] text-[#6d665a] hover:bg-transparent hover:text-[#17140f] data-[state=open]:bg-transparent data-[state=open]:text-[#17140f]">
                Company
              </NavigationMenuTrigger>
              <NavigationMenuContent className="rounded-none border border-[#17140f]/20 bg-[#fffdf8] p-2 shadow-[0_24px_50px_-24px_rgba(60,30,10,.28)]">
                <div className="grid w-[520px] grid-cols-[1.3fr_1fr] gap-2">
                  <ul className="border-r border-[#17140f]/10 p-1">
                    {companyLinks.map((item) => (
                      <li key={item.title}><ListItem {...item} /></li>
                    ))}
                  </ul>
                  <ul className="p-1">
                    {companyLinks2.map((item) => (
                      <li key={item.title}><ListItem {...item} /></li>
                    ))}
                  </ul>
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>

            <NavigationMenuLink asChild className="px-3 py-2 font-mono text-[11px] uppercase tracking-[.14em] text-[#6d665a] transition-colors hover:text-[#17140f]">
              <Link to="/installation">Installation</Link>
            </NavigationMenuLink>
            <NavigationMenuLink asChild className="px-3 py-2 font-mono text-[11px] uppercase tracking-[.14em] text-[#6d665a] transition-colors hover:text-[#17140f]">
              <Link to="/financing">Pricing</Link>
            </NavigationMenuLink>
            <NavigationMenuLink asChild className="px-3 py-2 font-mono text-[11px] uppercase tracking-[.14em] text-[#6d665a] transition-colors hover:text-[#17140f]">
              <Link to="/care-plus">Care+</Link>
            </NavigationMenuLink>
          </NavigationMenuList>
        </NavigationMenu>

        <div className="hidden items-center gap-5 md:flex">
          <Link
            to="/auth/signin"
            className="font-mono text-[11px] uppercase tracking-[.14em] text-[#6d665a] transition-colors hover:text-[#17140f]"
          >
            Sign In
          </Link>
          <Link
            to="/contact"
            className="group inline-flex h-[38px] items-stretch font-mono text-[11px] uppercase tracking-[.14em] text-white transition-transform duration-150 active:scale-[0.97]"
          >
            <span className="flex items-center bg-[#e5452b] px-[18px] transition-colors duration-300 group-hover:bg-[#c9341c]">
              Talk to Us
            </span>
            <span className="flex w-[38px] items-center justify-center bg-[#17140f] text-white">
              <SplitArrow />
            </span>
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="relative grid size-10 place-items-center md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close navigation" : "Open navigation"}
        >
          <span
            className={cn(
              "absolute left-2.5 right-2.5 h-[1.5px] bg-[#17140f] transition-transform duration-300",
              open ? "translate-y-0 rotate-45" : "-translate-y-1"
            )}
          />
          <span
            className={cn(
              "absolute left-2.5 right-2.5 h-[1.5px] bg-[#17140f] transition-transform duration-300",
              open ? "translate-y-0 -rotate-45" : "translate-y-1"
            )}
          />
        </button>
      </nav>
      <MobileMenu open={open} onClose={() => setOpen(false)} />
    </header>
  );
}
