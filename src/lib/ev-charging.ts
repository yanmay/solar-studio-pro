export type EvProfileId = "none" | "2w" | "4w" | "dual";

export interface EvProfile {
  id: EvProfileId;
  label: string;
  sub: string;
  dailyKwh: number;
  dailyKm: number;
  /** Equivalent petrol cost per km avoided (INR) */
  petrolCostPerKmInr: number;
  /** Extra solar capacity recommended (kWp) to charge cleanly */
  extraKwRecommended: number;
}

export interface EvChargingImpact {
  profile: EvProfile;
  annualEvKwh: number;
  extraKwRecommended: number;
  annualFuelSavingsInr: number;
  monthlyFuelSavingsInr: number;
  annualCo2AvoidedKg: number;
}

export const EV_PROFILES: EvProfile[] = [
  {
    id: "none",
    label: "No EV",
    sub: "Home load only",
    dailyKwh: 0,
    dailyKm: 0,
    petrolCostPerKmInr: 0,
    extraKwRecommended: 0,
  },
  {
    id: "2w",
    label: "EV Scooter",
    sub: "Ola / Ather · ~30 km/day",
    dailyKwh: 1.5,
    dailyKm: 30,
    petrolCostPerKmInr: 2.4,
    extraKwRecommended: 0.5,
  },
  {
    id: "4w",
    label: "EV Car",
    sub: "Nexon / Punch EV · ~45 km/day",
    dailyKwh: 7.0,
    dailyKm: 45,
    petrolCostPerKmInr: 7.5,
    extraKwRecommended: 1.8,
  },
  {
    id: "dual",
    label: "EV Car + Scooter",
    sub: "Combined ~75 km/day",
    dailyKwh: 8.5,
    dailyKm: 75,
    petrolCostPerKmInr: 5.5,
    extraKwRecommended: 2.3,
  },
];

export function calcEvChargingImpact(profileId: EvProfileId): EvChargingImpact {
  const profile = EV_PROFILES.find((p) => p.id === profileId) || EV_PROFILES[0];
  const annualEvKwh = Math.round(profile.dailyKwh * 330);
  const annualFuelSavingsInr = Math.round(
    profile.dailyKm * 330 * profile.petrolCostPerKmInr
  );
  const monthlyFuelSavingsInr = Math.round(annualFuelSavingsInr / 12);
  // ~0.12 kg CO2/km average saved for 4W, ~0.04 for 2W
  const co2PerKm = profile.id === "2w" ? 0.04 : 0.12;
  const annualCo2AvoidedKg = Math.round(profile.dailyKm * 330 * co2PerKm);

  return {
    profile,
    annualEvKwh,
    extraKwRecommended: profile.extraKwRecommended,
    annualFuelSavingsInr,
    monthlyFuelSavingsInr,
    annualCo2AvoidedKg,
  };
}
