import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  calcCombinedSubsidy,
  detectStateCode,
} from "@/lib/state-subsidies";
import { calcEvChargingImpact } from "@/lib/ev-charging";
import { MarketplaceConfigurator } from "@/components/marketplace/MarketplaceConfigurator";
import PortfolioPage from "@/pages/PortfolioPage";

describe("Phase 5 — State Subsidies, EV Charging & Multi-Property Portfolio", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("computes combined Central + State top-up subsidies accurately", () => {
    expect(detectStateCode("Gomti Nagar, Lucknow, Uttar Pradesh")).toBe("UP");
    expect(detectStateCode("Koregaon Park, Pune")).toBe("MH");

    const up3kw = calcCombinedSubsidy(3, "UP");
    expect(up3kw.centralSubsidyInr).toBe(78000);
    expect(up3kw.stateTopUpInr).toBe(30000);
    expect(up3kw.totalSubsidyInr).toBe(108000);

    const uk3kw = calcCombinedSubsidy(3, "UK");
    expect(uk3kw.stateTopUpInr).toBe(51000);
    expect(uk3kw.totalSubsidyInr).toBe(129000);

    const od3kw = calcCombinedSubsidy(3, "OD");
    expect(od3kw.stateTopUpInr).toBe(60000);
    expect(od3kw.totalSubsidyInr).toBe(138000);

    // >10 kWp cap applies to both Central and State residential subsidies
    const overCap = calcCombinedSubsidy(12, "UP");
    expect(overCap.totalSubsidyInr).toBe(0);
  });

  it("computes EV home charging load and annual petrol fuel savings", () => {
    const none = calcEvChargingImpact("none");
    expect(none.annualFuelSavingsInr).toBe(0);
    expect(none.extraKwRecommended).toBe(0);

    const car = calcEvChargingImpact("4w");
    expect(car.annualEvKwh).toBeGreaterThan(2000);
    expect(car.annualFuelSavingsInr).toBeGreaterThan(100000);
    expect(car.extraKwRecommended).toBe(1.8);
  });

  it("MarketplaceConfigurator updates live for EV Car & Uttar Pradesh state subsidy", () => {
    const { unmount } = render(
      <MarketplaceConfigurator
        baseKw={5}
        baseAnnualKwh={7500}
        tariffInr={8.5}
        locationLabel="Pune, Maharashtra"
      />
    );

    // Switch State Subsidy to Uttar Pradesh
    const stateSelect = screen.getByLabelText(/Select state for solar subsidy/i);
    fireEvent.change(stateSelect, { target: { value: "UP" } });
    expect(screen.getByText(/Uttar Pradesh State Top-Up/i)).toBeTruthy();
    expect(screen.getByText(/-₹30,000/)).toBeTruthy();

    // Select EV Car -> bumps 5.0 kWp to 6.8 kWp and shows EV fuel savings
    fireEvent.click(screen.getByRole("button", { name: /EV Car Nexon/i }));
    expect(screen.getByText(/6\.8 kWp ·/i)).toBeTruthy();
    expect(screen.getByText(/EV Solar Charging Fuel Saved/i)).toBeTruthy();

    unmount();
  });

  it("PortfolioPage renders aggregated KPIs, adds and removes properties cleanly", () => {
    const { unmount } = render(
      <MemoryRouter>
        <PortfolioPage />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
      "Manage every rooftop"
    );
    expect(screen.getByText(/3 properties/i)).toBeTruthy();

    // Open Add Property drawer & test validation
    fireEvent.click(screen.getByRole("button", { name: /Add Property/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    expect(screen.getByRole("alert").textContent).toContain("property name");

    // Add a valid 4th property
    fireEvent.change(screen.getByLabelText(/Property Name/i), {
      target: { value: "Whitefield Villa" },
    });
    fireEvent.change(screen.getByLabelText(/^City$/i), {
      target: { value: "Bengaluru" },
    });
    fireEvent.change(screen.getByLabelText(/Property State/i), {
      target: { value: "KA" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    expect(screen.getByText(/4 properties/i)).toBeTruthy();
    expect(screen.getByText(/Whitefield Villa/i)).toBeTruthy();

    // Remove the newly added property
    fireEvent.click(screen.getByLabelText(/Remove Whitefield Villa/i));
    expect(screen.getByText(/3 properties/i)).toBeTruthy();

    unmount();
  });
});
