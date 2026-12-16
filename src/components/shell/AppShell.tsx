import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { AppSidebar } from "./AppSidebar";
import type { NavGroup } from "@/lib/nav-registry";

interface AppShellProps {
  /** Sidebar nav groups (APP_NAV for the Supabase app, INSTALLER_NAV for the portal). */
  nav: NavGroup[];
  /** Top-bar profile slot — real Supabase UserMenu, or the installer's own. */
  profile: React.ReactNode;
  /** Optional sidebar footer. */
  sidebarFooter?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * AppShell — reusable layout chrome for app-like routes: collapsible sidebar
 * left, a sticky top bar (trigger + palette launcher + New Scan + profile),
 * then the routed content. Generic over `nav`/`profile` so both the Supabase
 * app cluster and the installer portal share one shell with different data.
 *
 * Always-on dark: the host pins documentElement.dark + #050505 in index.css;
 * no theme toggle lives here.
 */
export function AppShell({ nav, profile, sidebarFooter, children }: AppShellProps) {
  return (
    <SidebarProvider>
      <AppSidebar nav={nav} footer={sidebarFooter} />
      <SidebarInset className="bg-[#FAF9F6]">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-slate-200 bg-[#FAF9F6] px-3 backdrop-blur-md sm:px-4">
          <SidebarTrigger className="text-slate-700 hover:text-slate-900" />
          <button
            type="button"
            data-solar-open-palette
            className="group flex flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-600 transition-colors hover:border-[#FF6600]/40 hover:bg-slate-50 hover:text-slate-900 sm:max-w-xs"
            aria-label="Search or jump to…"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="truncate">Search or jump to…</span>
            <kbd className="ml-auto hidden items-center gap-0.5 rounded border border-slate-200 bg-slate-100/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 sm:flex">
              ⌘K
            </kbd>
          </button>
          <Button asChild size="sm" className="ml-auto sm:ml-0" variant="outline">
            <Link to="/map">New Scan</Link>
          </Button>
          {profile}
        </header>
        {/* Neutral landmark/scroll container — each page owns its own
            max-width and padding, so the shell imposes none. */}
        <main className="flex-1 overflow-x-hidden">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
