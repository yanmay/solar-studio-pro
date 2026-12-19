import { lazy, Suspense, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Loader2 } from "lucide-react";
import LandingPage from "./pages/LandingPage";
import PwaInstallPrompt from "./components/PwaInstallPrompt";
import { trackPageView } from "./lib/analytics";
import { AuthProvider } from "./contexts/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import { captureReferrerCode } from "./lib/referrals";
import { AppLayout } from "./components/shell/AppLayout";
import { CommandPalette } from "./components/shell/CommandPalette";
import gsap from "gsap";

// Load Plausible script once (guarded by env var)
const PLAUSIBLE_DOMAIN = import.meta.env.VITE_PLAUSIBLE_DOMAIN;
function loadPlausible() {
  if (!PLAUSIBLE_DOMAIN || typeof document === "undefined") return;
  if (document.querySelector("script[data-plausible]")) return;
  const s = document.createElement("script");
  s.defer = true;
  s.setAttribute("data-domain", PLAUSIBLE_DOMAIN);
  s.setAttribute("data-plausible", "1");
  s.src = "https://plausible.io/js/script.js";
  document.head.appendChild(s);
  // Proxy queue until script loads
  // @ts-expect-error — stub matches upstream Plausible bootstrap
  window.plausible = window.plausible || function (...args: unknown[]) { (window.plausible.q = window.plausible.q || []).push(args); };
}
loadPlausible();

// SPA page-view tracker
function RouteTracker() {
  const loc = useLocation();
  useEffect(() => {
    trackPageView(loc.pathname);

    // Capture referral query parameter
    const params = new URLSearchParams(loc.search);
    captureReferrerCode(params);
  }, [loc]);
  return null;
}

function RouteMotion({ children }: { children: ReactNode }) {
  const location = useLocation();
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!rootRef.current) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const animation = gsap.fromTo(
      rootRef.current,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.48, ease: "power3.out", clearProps: "all" },
    );
    return () => {
      animation.kill();
      if (rootRef.current) {
        rootRef.current.style.opacity = "";
        rootRef.current.style.transform = "";
      }
    };
  }, [location.pathname]);

  const isHomeOrPrint =
    location.pathname === "/" || location.search.includes("print=1");

  return (
    <div
      id="app-content"
      ref={rootRef}
      className={
        isHomeOrPrint
          ? "min-h-[100dvh] w-full max-w-full overflow-x-clip"
          : "ts-app-frame min-h-[100dvh] w-full max-w-full overflow-x-clip"
      }
      tabIndex={-1}
    >
      {isHomeOrPrint ? children : <div className="ts-app-frame__inner">{children}</div>}
    </div>
  );
}

// Code-split the heavy routes
const GetStartedPage = lazy(() => import("./pages/GetStartedPage"));
const SolarPanelsPage = lazy(() => import("./pages/products/SolarPanelsPage"));
const BatteriesPage = lazy(() => import("./pages/products/BatteriesPage"));
const InstallationPage = lazy(() => import("./pages/InstallationPage"));
const FinancingPage = lazy(() => import("./pages/FinancingPage"));
const CarePlusPage = lazy(() => import("./pages/CarePlusPage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const EducationPage = lazy(() => import("./pages/EducationPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const TermsPage = lazy(() => import("./pages/TermsPage"));
const PortfolioPage = lazy(() => import("./pages/PortfolioPage"));
const MapPage = lazy(() => import("./pages/MapPage"));
const ResultsPage = lazy(() => import("./pages/ResultsPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));
const MarketInsightsPage = lazy(() => import("./pages/MarketInsightsPage"));
const PolicyTrackerPage = lazy(() => import("./pages/PolicyTrackerPage"));
const SignInPage = lazy(() => import("./pages/auth/SignInPage"));
const SignUpPage = lazy(() => import("./pages/auth/SignUpPage"));
const ForgotPasswordPage = lazy(() => import("./pages/auth/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/auth/ResetPasswordPage"));
const MyScansPage = lazy(() => import("./pages/MyScansPage"));
const AccountSettingsPage = lazy(() => import("./pages/AccountSettingsPage"));
const ResultsDashboard = lazy(() => import("./pages/ResultsDashboard"));
const InstallerSignup = lazy(() => import("./pages/installer/Signup"));
const InstallerDashboard = lazy(() => import("./pages/installer/Dashboard"));
const InstallerLeadDetail = lazy(() => import("./pages/installer/LeadDetail"));
const ApiDocs = lazy(() => import("./pages/ApiDocs"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="min-h-[100dvh] flex flex-col bg-[#FAF9F6] p-6" role="status" aria-label="Loading">
    <div className="mx-auto w-full max-w-6xl space-y-6 pt-16 animate-pulse">
      <div className="h-8 w-48 rounded-lg bg-slate-200" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="h-32 rounded-2xl bg-white border border-slate-200" />
        <div className="h-32 rounded-2xl bg-white border border-slate-200" />
        <div className="h-32 rounded-2xl bg-white border border-slate-200" />
      </div>
      <div className="flex items-center gap-2 text-xs text-slate-600">
        <Loader2 className="w-4 h-4 text-[#FF6600] animate-spin" />
        <span>Loading workspace…</span>
      </div>
    </div>
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <a
            href="#app-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-xl focus:bg-[#FF6600] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-black focus:shadow-lg"
          >
            Skip to main content
          </a>
          <RouteTracker />
          <RouteMotion>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/get-started" element={<GetStartedPage />} />
                <Route path="/products/solar-panels" element={<SolarPanelsPage />} />
                <Route path="/products/batteries" element={<BatteriesPage />} />
                <Route path="/installation" element={<InstallationPage />} />
                <Route path="/financing" element={<FinancingPage />} />
                <Route path="/care-plus" element={<CarePlusPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/education" element={<EducationPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/portfolio" element={<PortfolioPage />} />
                <Route path="/map" element={<MapPage />} />
                <Route path="/results" element={<ResultsPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/market-insights" element={<MarketInsightsPage />} />
                <Route path="/policy-tracker" element={<PolicyTrackerPage />} />
                <Route path="/auth/signin" element={<SignInPage />} />
                <Route path="/auth/signup" element={<SignUpPage />} />
                <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/auth/reset-password" element={<ResetPasswordPage />} />

                {/* App cluster — one shared shell (sidebar + top bar + palette). */}
                <Route element={<AppLayout />}>
                  <Route path="/dashboard" element={<ResultsDashboard />} />
                  <Route path="/my-scans" element={<ProtectedRoute><MyScansPage /></ProtectedRoute>} />
                  <Route path="/settings" element={<ProtectedRoute><AccountSettingsPage /></ProtectedRoute>} />
                  <Route path="/admin" element={<AdminPage />} />
                </Route>

                <Route path="/installer/signup" element={<InstallerSignup />} />
                <Route path="/installer/dashboard" element={<InstallerDashboard />} />
                <Route path="/installer/leads/:id" element={<ProtectedRoute><InstallerLeadDetail /></ProtectedRoute>} />
                <Route path="/api/docs" element={<ApiDocs />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </RouteMotion>
          <CommandPalette />
          <PwaInstallPrompt />
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
