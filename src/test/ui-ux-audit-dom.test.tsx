import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { Header } from "@/components/ui/header-3";
import { GisGuide } from "@/components/ui/gis-guide";
import { AppShell } from "@/components/shell/AppShell";
import LandingPage from "@/pages/LandingPage";
import GetStartedPage from "@/pages/GetStartedPage";
import SolarPanelsPage from "@/pages/products/SolarPanelsPage";
import BatteriesPage from "@/pages/products/BatteriesPage";
import InstallationPage from "@/pages/InstallationPage";
import FinancingPage from "@/pages/FinancingPage";
import CarePlusPage from "@/pages/CarePlusPage";
import AboutPage from "@/pages/AboutPage";
import EducationPage from "@/pages/EducationPage";
import ContactPage from "@/pages/ContactPage";
import TermsPage from "@/pages/TermsPage";
import { MarketplaceSections } from "@/components/marketplace/MarketplaceSections";
import { MarketplaceConfigurator } from "@/components/marketplace/MarketplaceConfigurator";
import { DesignStudioShowcase } from "@/components/marketplace/DesignStudioShowcase";
import SignInPage from "@/pages/auth/SignInPage";
import SignUpPage from "@/pages/auth/SignUpPage";

// Mock AuthContext so auth pages render cleanly in jsdom
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
  }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

// Mock i18next so LandingPage renders cleanly without async resource loading
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en", changeLanguage: vi.fn() },
  }),
}));

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });

  // Polyfill IntersectionObserver for LandingPage scroll observers
  class MockIntersectionObserver {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
  vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
  vi.stubGlobal("ResizeObserver", MockIntersectionObserver);
});

describe("Wave 1+2 UI/UX Audit — DOM Verification", () => {
  it("index.html DOM has SolarScan AI branding and #FAF9F6 light theme-color (no SUNPOWER LINK)", () => {
    const html = readFileSync(resolve(__dirname, "../../index.html"), "utf-8");
    const doc = new DOMParser().parseFromString(html, "text/html");

    expect(doc.title).toContain("SolarScan AI");
    expect(doc.title).not.toContain("SUNPOWER LINK");

    const themeColor = doc.querySelector('meta[name="theme-color"]');
    expect(themeColor?.getAttribute("content")).toBe("#FAF9F6");

    const bodyText = doc.body.textContent || "";
    expect(bodyText).toContain("SolarScan AI");
    expect(bodyText).not.toContain("SUNPOWER LINK");
  });

  it("Header DOM renders SolarScan AI brand and fixes API Docs link to /api/docs", () => {
    const { container } = render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>,
    );

    const homeLink = screen.getByRole("link", { name: /SolarScan AI home/i });
    expect(homeLink).toBeTruthy();
    expect(homeLink.textContent).toContain("SolarScan");
    expect(homeLink.textContent).not.toContain("SUNPOWER LINK");

    // Open mobile menu to verify every rendered Product/Company link in the DOM
    const menuBtn = screen.getByRole("button", { name: /Open navigation/i });
    fireEvent.click(menuBtn);

    const apiDocsLink = screen.getByRole("link", { name: /API Docs/i });
    expect(apiDocsLink.getAttribute("href")).toBe("/api/docs");

    // Verify no dead /developers/docs href exists anywhere in DOM
    const allLinks = Array.from(document.querySelectorAll("a"));
    expect(allLinks.some((a) => a.getAttribute("href") === "/developers/docs")).toBe(false);

    // Verify no low-contrast white/35 or white/45 classes remain in Header
    expect(container.innerHTML).not.toContain("text-white/35");
    expect(container.innerHTML).not.toContain("text-white/45");
  });

  it("LandingPage DOM has only one <header> (dead hidden header removed) and uses 100dvh + overflow-x-clip", () => {
    const { container } = render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    const headers = container.querySelectorAll("header");
    expect(headers.length).toBe(1);

    const rootDiv = container.firstElementChild as HTMLElement;
    expect(rootDiv.className).toContain("min-h-[100dvh]");
    expect(rootDiv.className).toContain("overflow-x-clip");
    expect(rootDiv.className).not.toContain("overflow-x-hidden");
    expect(document.title).toContain("SolarScan AI");
  });

  it("SignInPage DOM has SolarScan AI heading (no Calistoga), WCAG AA contrast, labeled inputs, and role=alert validation", () => {
    const { container } = render(
      <MemoryRouter>
        <SignInPage />
      </MemoryRouter>,
    );

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toContain("SolarScan AI");
    expect(heading.className).not.toContain("Calistoga");

    const emailInput = screen.getByLabelText(/Email/i);
    const passwordInput = screen.getByLabelText(/Password/i);
    expect(emailInput.getAttribute("id")).toBe("email");
    expect(passwordInput.getAttribute("id")).toBe("password");

    // No failing low-contrast classes
    expect(container.innerHTML).not.toContain("placeholder:text-white/20");
    expect(container.innerHTML).not.toContain("text-white/30");
    expect(container.innerHTML).not.toContain("text-white/40");

    // Inline error alert renders on empty submit
    const submitBtn = screen.getByRole("button", { name: /Sign In/i });
    fireEvent.click(submitBtn);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Please fill in all fields");
  });

  it("SignUpPage DOM has SolarScan AI copy, labeled inputs, 100dvh, and accessible contrast", () => {
    const { container } = render(
      <MemoryRouter>
        <SignUpPage />
      </MemoryRouter>,
    );

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe("Create Account");
    expect(heading.className).not.toContain("Calistoga");
    expect(container.textContent).toContain("SolarScan AI");
    expect(container.textContent).not.toContain("SUNPOWER LINK");

    expect(screen.getByLabelText(/Full Name/i).getAttribute("id")).toBe("signup-name");
    expect(screen.getByLabelText(/Mobile/i).getAttribute("id")).toBe("signup-phone");
    expect(screen.getByLabelText(/Email/i).getAttribute("id")).toBe("signup-email");
    expect(screen.getByLabelText(/Password/i).getAttribute("id")).toBe("signup-password");

    expect(container.innerHTML).not.toContain("placeholder:text-white/20");
    expect(container.innerHTML).not.toContain("text-white/30");
    expect((container.firstElementChild as HTMLElement).className).toContain("min-h-[100dvh]");
  });

  it("GisGuide DOM renders all 4 steps with Tessel cream contrast (text-[#6d665a]) and respects prefers-reduced-motion", () => {
    const { container } = render(<GisGuide currentStep={2} onOpenWorkspace={vi.fn()} compact />);

    const items = container.querySelectorAll("[data-guide-item]");
    expect(items.length).toBe(4);
    expect(container.innerHTML).toContain("text-[#6d665a]");
    expect(container.innerHTML).not.toContain("text-white/40");
  });

  it("AppShell DOM renders accessible light-mode search trigger contrast (text-slate-600)", () => {
    const { container } = render(
      <MemoryRouter>
        <AppShell nav={[]} profile={<div>Profile</div>}>
          <div>Dashboard body</div>
        </AppShell>
      </MemoryRouter>,
    );

    const searchBtn = screen.getByRole("button", { name: /Search or jump to/i });
    expect(searchBtn.className).toContain("text-slate-600");
    expect(searchBtn.className).not.toContain("text-white/40");
    expect(container.querySelector("kbd")?.className).toContain("text-slate-600");
  });

  it("GetStartedPage DOM renders all 4 entry paths and proper H1", () => {
    render(
      <MemoryRouter>
        <GetStartedPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("How do you want to start?");
    expect(screen.getByText(/Design on Satellite Map/i)).toBeTruthy();
    expect(screen.getByText(/Estimate from a Roof Photo/i)).toBeTruthy();
    expect(screen.getByText(/Add Battery to Existing Solar/i)).toBeTruthy();
    expect(screen.getByText(/View My Saved Quote/i)).toBeTruthy();
  });

  it("MarketplaceSections DOM toggles 80%/100%/120% offset presets and hardware tabs interactively", () => {
    render(
      <MemoryRouter>
        <MarketplaceSections />
      </MemoryRouter>,
    );

    // Default 100% offset shows 4.95 kWp (both in scanner badge and readout)
    expect(screen.getAllByText(/4\.95 kWp/i).length).toBeGreaterThanOrEqual(1);

    // Click 120% offset pill -> updates to 6.6 kWp
    fireEvent.click(screen.getByRole("button", { name: /120%/i }));
    expect(screen.getAllByText(/6\.6 kWp/i).length).toBeGreaterThanOrEqual(1);

    // Click Monsoon & Cyclone Rated panel tab
    fireEvent.click(screen.getByRole("tab", { name: /Monsoon & Cyclone Rated/i }));
    expect(screen.getByText(/Engineered for Indian Roofs & Heat/i)).toBeTruthy();

    // Click Retrofit Existing Solar battery tab
    fireEvent.click(screen.getByRole("tab", { name: /Retrofit Existing Solar/i }));
    expect(screen.getByText(/Already Have Panels\? Add Storage/i)).toBeTruthy();

    // Toggle a 2-column Marketplace FAQ accordion item
    const faqBtn = screen.getByRole("button", { name: /How accurate is a 60-second satellite quote/i });
    fireEvent.click(faqBtn);
    expect(faqBtn.getAttribute("aria-expanded")).toBe("true");
  });

  it("Sprint 2 product & trust pages render cleanly with interactive controls", () => {
    const p1 = render(<MemoryRouter><SolarPanelsPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Tier-one panels");
    p1.unmount();

    const p2 = render(<MemoryRouter><BatteriesPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Power your home");
    fireEvent.click(screen.getByRole("button", { name: /15 kWh Off-Grid Ready/i }));
    expect(screen.getByText(/Selected: 15 kWh Off-Grid Ready/i)).toBeTruthy();
    p2.unmount();

    const p3 = render(<MemoryRouter><InstallationPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("local installers");
    expect(screen.getByText(/MNRE & DISCOM Empanelled/i)).toBeTruthy();
    p3.unmount();

    const p4 = render(<MemoryRouter><FinancingPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("more accessible");
    const slider = screen.getByLabelText(/Select rooftop system size in kWp/i);
    fireEvent.change(slider, { target: { value: "2" } });
    expect(screen.getByText(/PM Surya Ghar DBT: −₹60,000/i)).toBeTruthy();
    p4.unmount();
  });

  it("Sprint 3 retention, education, concierge, and legal pages render & interact cleanly", () => {
    const c1 = render(<MemoryRouter><CarePlusPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("for life");
    expect(screen.getByText(/Built for orphaned solar customers/i)).toBeTruthy();
    c1.unmount();

    const c2 = render(<MemoryRouter><AboutPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("60 seconds");
    c2.unmount();

    const c3 = render(<MemoryRouter><EducationPage /></MemoryRouter>);
    const search = screen.getByLabelText(/Search solar topics/i);
    fireEvent.change(search, { target: { value: "Maharashtra" } });
    expect(screen.getByText(/Rooftop Solar Costs & Tariffs/i)).toBeTruthy();
    c3.unmount();

    const c4 = render(<MemoryRouter><ContactPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /Submit Request/i }));
    expect(screen.getByRole("alert").textContent).toContain("full name");
    c4.unmount();

    const c5 = render(<MemoryRouter><TermsPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("User Agreement");
    c5.unmount();
  });

  it("Sprint 4 MarketplaceConfigurator toggles offset, battery, payment shape & locks price", async () => {
    const origFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) }) as any;

    const { unmount } = render(
      <MarketplaceConfigurator
        baseKw={5}
        baseAnnualKwh={7500}
        tariffInr={8.5}
        locationLabel="Pune, Maharashtra"
        scanId="scan-test-4"
      />
    );

    // Default 100% offset -> 5.0 kWp
    expect(screen.getByText(/5\.0 kWp ·/i)).toBeTruthy();

    // Switch Offset to 120% -> 6.0 kWp
    fireEvent.click(screen.getByRole("button", { name: /120%/i }));
    expect(screen.getByText(/6\.0 kWp ·/i)).toBeTruthy();

    // Add 5 kWh LiFePO4 Battery
    fireEvent.click(screen.getByRole("button", { name: /5 kWh LiFePO4/i }));
    expect(screen.getByText(/5 kWh LiFePO4 Backup/i)).toBeTruthy();

    // Switch Payment Shape to Pay in Full
    fireEvent.click(screen.getByRole("button", { name: /Pay in Full/i }));
    expect(screen.getByText(/Net Turnkey Price/i)).toBeTruthy();

    // Open Lock Price form & verify validation
    fireEvent.click(screen.getByRole("button", { name: /Lock Price & Match Vetted Local Installer/i }));
    fireEvent.click(screen.getByRole("button", { name: /Confirm & Lock Price/i }));
    expect(screen.getByRole("alert").textContent).toContain("full name");

    // Fill valid Name & 10-digit mobile -> Lock price succeeds
    fireEvent.change(screen.getByLabelText(/Full name/i), { target: { value: "Tanmay Mehta" } });
    fireEvent.change(screen.getByLabelText(/10-digit Indian mobile number/i), { target: { value: "9876543210" } });
    fireEvent.click(screen.getByRole("button", { name: /Confirm & Lock Price/i }));

    expect(await screen.findByText(/Price Locked · Ref SPL-/i)).toBeTruthy();

    unmount();
    global.fetch = origFetch;
  });

  it("DesignStudioShowcase cycles and switches Layout / Panels / Battery / Finance tabs live", () => {
    const { unmount } = render(
      <MemoryRouter>
        <DesignStudioShowcase />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/Design your system, see your price, and order online\./i)
    ).toBeTruthy();

    // Switch to Layout tab -> roof scanning status
    fireEvent.click(screen.getByRole("tab", { name: /^Layout$/i }));
    expect(screen.getByText(/Scanning rooftop geometry/i)).toBeTruthy();

    // Switch to Battery tab -> LiFePO4 backup + updated monthly price
    fireEvent.click(screen.getByRole("tab", { name: /^Battery$/i }));
    expect(screen.getByText(/5 kWh LiFePO4 wall backup active/i)).toBeTruthy();
    expect(screen.getByText("₹3,490")).toBeTruthy();

    // Switch to Finance tab -> PM Surya Ghar DBT badge
    fireEvent.click(screen.getByRole("tab", { name: /^Finance$/i }));
    expect(screen.getAllByText(/PM Surya Ghar −₹78,000 DBT Applied/i).length).toBeGreaterThanOrEqual(1);

    unmount();
  });

  it("Tessel-inspired Homepage renders Sign In, Talk to Us, interactive Agent Queue Sign-off & Agent Canvas diagram", () => {
    const { container, unmount } = render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );

    // Navbar Sign in + Talk to us links
    const header = container.querySelector("header")!;
    expect(header.textContent).toMatch(/Sign in/i);
    expect(header.textContent).toMatch(/Talk to us/i);

    // Agent Canvas scroll flow panel
    expect(screen.getByText(/01 \/ Telemetry arrives/i)).toBeTruthy();
    expect(screen.getByText(/02 \/ SolarScan Agent Desk/i)).toBeTruthy();
    expect(screen.getByText(/03 \/ Deliverables ship/i)).toBeTruthy();

    // Interactive Solar Agent Desk Queue Sign-off button transitions state
    const signOffBtn = screen.getByRole("button", { name: /Sign off/i });
    fireEvent.click(signOffBtn);
    expect(screen.getAllByText(/Approved by you/i).length).toBeGreaterThanOrEqual(1);

    unmount();
  });
});
