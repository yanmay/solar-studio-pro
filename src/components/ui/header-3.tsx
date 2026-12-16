import * as React from "react";
import { createPortal } from "react-dom";
import { BarChart3, BatteryCharging, BookOpen, Building2, Code2, Compass, FileText, HeartHandshake, IndianRupee, Layers3, Leaf, Mail, Menu, ShieldCheck, Sun, Users, Wrench, X } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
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
  const className = "group flex items-start gap-3 rounded-xl border border-transparent p-3 transition-colors hover:border-slate-200 hover:bg-slate-50";
  const content = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#ff6600]/20 bg-[#ff6600]/10 text-[#ea580c] transition-colors group-hover:bg-[#ff6600] group-hover:text-white">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-slate-900">{title}</span>
        {description && <span className="mt-1 block text-xs leading-relaxed text-slate-600">{description}</span>}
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
    <div id="mobile-menu" className={cn("fixed inset-x-0 bottom-0 top-16 z-[90] flex flex-col overflow-y-auto border-y border-slate-200 bg-white/98 p-5 text-slate-900 backdrop-blur-xl md:hidden", className)} {...props}>
      <div className="mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
        <span className="text-xs font-mono uppercase tracking-[.18em] text-[#ea580c]">Solar intelligence</span>
        <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900" aria-label="Close navigation">
          <X className="size-5" />
        </button>
      </div>
      <div className="flex flex-col gap-1">
        <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-[.16em] text-slate-500">Product</p>
        {productLinks.map((link) => <MobileLink key={link.title} item={link} onClose={onClose} />)}
        <p className="mt-5 px-3 pb-1 text-xs font-semibold uppercase tracking-[.16em] text-slate-500">Company</p>
        {companyLinks.map((link) => <MobileLink key={link.title} item={link} onClose={onClose} />)}
        {companyLinks2.map((link) => <MobileLink key={link.title} item={link} onClose={onClose} />)}
      </div>
      <div className="mt-auto grid gap-2 border-t border-slate-200 pt-5">
        <Button asChild variant="outline" className="w-full border-slate-300 bg-white text-slate-900 hover:bg-slate-50"><Link to="/auth/signin" onClick={onClose}>Sign In</Link></Button>
        <Button asChild className="w-full bg-[#ff6600] font-bold text-white hover:bg-[#ea580c]"><Link to="/get-started" onClick={onClose}>Design My System</Link></Button>
      </div>
    </div>,
    document.body,
  );
}

function MobileLink({ item, onClose }: { item: LinkItem; onClose: () => void }) {
  const Icon = item.icon;
  const className = "flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900";
  const children = <><Icon className="size-4 text-[#ea580c]" /><span>{item.title}</span></>;
  return item.href.startsWith("#") ? <a href={item.href} onClick={onClose} className={className}>{children}</a> : <Link to={item.href} onClick={onClose} className={className}>{children}</Link>;
}

export function Header() {
  const scrolled = useScroll(10);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <header className={cn("fixed inset-x-0 top-0 z-[100] px-3 pt-3", scrolled && "pt-3")}>
      <nav className={cn("mx-auto flex h-14 w-full max-w-[1240px] items-center justify-between rounded-2xl border px-4 transition-[background-color,border-color,box-shadow] duration-200 md:px-6", scrolled ? "border-slate-200/90 bg-white/95 shadow-[0_10px_30px_rgba(15,23,42,.08)] backdrop-blur-xl" : "border-slate-200/60 bg-white/80 backdrop-blur-md")} aria-label="Landing navigation">
        <Link to="/" className="flex items-center gap-2.5" aria-label="SolarScan AI home">
          <img src="/logo.png" alt="" className="size-8 object-contain" />
          <span className="text-[15px] font-bold tracking-tight text-slate-900">SolarScan <span className="font-semibold text-[#ff6600]">AI</span></span>
        </Link>

        <NavigationMenu className="hidden md:flex">
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuTrigger className="bg-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900 data-[state=open]:bg-slate-100 data-[state=open]:text-slate-900">Product</NavigationMenuTrigger>
              <NavigationMenuContent className="border-slate-200 bg-white p-2 shadow-[0_20px_50px_rgba(15,23,42,.12)]">
                <ul className="grid w-[450px] grid-cols-2 gap-1 rounded-xl border border-slate-100 bg-white p-1.5">{productLinks.map((item) => <li key={item.title}><ListItem {...item} /></li>)}</ul>
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuTrigger className="bg-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900 data-[state=open]:bg-slate-100 data-[state=open]:text-slate-900">Company</NavigationMenuTrigger>
              <NavigationMenuContent className="border-slate-200 bg-white p-2 shadow-[0_20px_50px_rgba(15,23,42,.12)]">
                <div className="grid w-[520px] grid-cols-[1.3fr_1fr] gap-2">
                  <ul className="rounded-xl border border-slate-100 bg-white p-1.5">{companyLinks.map((item) => <li key={item.title}><ListItem {...item} /></li>)}</ul>
                  <ul className="rounded-xl border border-slate-100 bg-slate-50/70 p-1.5">{companyLinks2.map((item) => <li key={item.title}><ListItem {...item} /></li>)}</ul>
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuLink asChild className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"><Link to="/installation">Installation</Link></NavigationMenuLink>
            <NavigationMenuLink asChild className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"><Link to="/financing">Plans &amp; Pricing</Link></NavigationMenuLink>
            <NavigationMenuLink asChild className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"><Link to="/care-plus">Care+</Link></NavigationMenuLink>
          </NavigationMenuList>
        </NavigationMenu>

        <div className="hidden items-center gap-2 md:flex">
          <Button asChild variant="outline" className="h-10 border-slate-300 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50 hover:text-slate-900"><Link to="/auth/signin">Sign In</Link></Button>
          <Button asChild className="h-10 rounded-full bg-[#ff6600] px-5 text-sm font-bold text-white shadow-[0_6px_18px_rgba(255,102,0,0.28)] hover:bg-[#ea580c]"><Link to="/get-started">Design My System</Link></Button>
        </div>
        <button type="button" onClick={() => setOpen((value) => !value)} className="grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-900 md:hidden" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "Close navigation" : "Open navigation"}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </nav>
      <MobileMenu open={open} onClose={() => setOpen(false)} />
    </header>
  );
}
