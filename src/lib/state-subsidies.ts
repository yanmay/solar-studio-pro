import { calcPMSuryaSubsidy } from "./pm-surya-subsidy";

export interface StateSubsidy {
  /** ₹ per kW state booster (stacks on central subsidy). */
  boosterPerKwInr: number;
  /** Maximum kW eligible for the state booster. 0 = no active scheme. */
  capKw: number;
  /** Human-readable scheme name shown in the UI. */
  scheme: string;
  /** Last human-verified month (YYYY-MM). */
  verified: string;
}

export const STATE_SUBSIDIES: Record<string, StateSubsidy> = {
  gujarat: {
    boosterPerKwInr: 10000,
    capKw: 3,
    scheme: "Surya Gujarat",
    verified: "2026-01",
  },
  maharashtra: {
    boosterPerKwInr: 5000,
    capKw: 3,
    scheme: "MSEDCL Rooftop Incentive",
    verified: "2025-10",
  },
  rajasthan: {
    boosterPerKwInr: 7500,
    capKw: 5,
    scheme: "Rajasthan Solar Policy 2024",
    verified: "2025-07",
  },
  karnataka: {
    boosterPerKwInr: 0,
    capKw: 0,
    scheme: "None currently active",
    verified: "2026-01",
  },
  "uttar pradesh": {
    boosterPerKwInr: 15000,
    capKw: 2,
    scheme: "UPNEDA State Rooftop Top-Up",
    verified: "2026-01",
  },
  uttarakhand: {
    boosterPerKwInr: 17000,
    capKw: 3,
    scheme: "UREDA State Solar Top-Up",
    verified: "2026-01",
  },
};

export interface StateBoosterResult {
  /** State booster amount in ₹ (0 when no scheme applies). */
  boosterInr: number;
  /** Scheme name, or null when none applies. */
  scheme: string | null;
  /** Last verified month (YYYY-MM), or null. */
  verified: string | null;
}

export function calcStateBoosterInr(
  state: string | null | undefined,
  systemKwp: number
): StateBoosterResult {
  if (!state || systemKwp <= 0) {
    return { boosterInr: 0, scheme: null, verified: null };
  }
  const key = state.toLowerCase().trim();
  const entry = STATE_SUBSIDIES[key];
  if (!entry || entry.boosterPerKwInr <= 0 || entry.capKw <= 0) {
    return { boosterInr: 0, scheme: entry?.scheme ?? null, verified: entry?.verified ?? null };
  }
  const eligibleKw = Math.min(systemKwp, entry.capKw);
  const boosterInr = Math.round(eligibleKw * entry.boosterPerKwInr);
  return { boosterInr, scheme: entry.scheme, verified: entry.verified };
}

export interface StateSubsidyRule {
  code: string;
  stateName: string;
  aliases: string[];
  programName: string;
  /** Additional state top-up INR for a given residential system size (kWp) */
  calcStateTopUp: (kw: number) => number;
  note: string;
}

export interface CombinedSubsidyResult {
  stateCode: string;
  stateName: string;
  programName: string;
  centralSubsidyInr: number;
  stateTopUpInr: number;
  totalSubsidyInr: number;
  note: string;
}

export const STATE_SUBSIDY_RULES: StateSubsidyRule[] = [
  {
    code: "UP",
    stateName: "Uttar Pradesh",
    aliases: ["uttar pradesh", "lucknow", "noida", "kanpur", "varanasi", "agra", "ghaziabad"],
    programName: "UPNEDA State Rooftop Top-Up",
    calcStateTopUp: (kw) => (kw > 0 && kw <= 10 ? Math.min(30000, Math.round(kw * 15000)) : 0),
    note: "₹15,000/kWp state top-up capped at ₹30,000 over PM Surya Ghar (up to ₹1,08,000 total).",
  },
  {
    code: "UK",
    stateName: "Uttarakhand",
    aliases: ["uttarakhand", "dehradun", "haridwar", "nainital", "haldwani"],
    programName: "UREDA State Solar Top-Up",
    calcStateTopUp: (kw) => (kw > 0 && kw <= 10 ? Math.min(51000, Math.round(kw * 17000)) : 0),
    note: "₹17,000/kWp state top-up up to 3 kWp (₹51,000 max) on top of Central DBT.",
  },
  {
    code: "OD",
    stateName: "Odisha",
    aliases: ["odisha", "bhubaneswar", "cuttack", "puri", "rourkela"],
    programName: "Odisha State Solar Subsidy",
    calcStateTopUp: (kw) => {
      if (kw <= 0 || kw > 10) return 0;
      if (kw <= 2) return Math.round(kw * 25000);
      return Math.min(60000, 50000 + Math.round((kw - 2) * 10000));
    },
    note: "State top-up up to ₹60,000 for residential installations up to 3 kWp+.",
  },
  {
    code: "DL",
    stateName: "Delhi",
    aliases: ["delhi", "new delhi", "dwarka", "rohini"],
    programName: "Delhi Solar Policy 2024 Capital + GBI",
    calcStateTopUp: (kw) => (kw > 0 && kw <= 10 ? Math.min(30000, Math.round(kw * 2000) + 10000) : 0),
    note: "Capital subsidy ₹2,000/kWp + ₹2–₹3/kWh Generation-Based Incentive (GBI) for 5 years.",
  },
  {
    code: "MH",
    stateName: "Maharashtra",
    aliases: ["maharashtra", "pune", "mumbai", "nagpur", "nashik", "thane", "aurangabad"],
    programName: "MSEDCL Net Metering + PM Surya Ghar",
    calcStateTopUp: () => 0,
    note: "Full ₹78,000 Central DBT + fast-track MSEDCL net metering & BPL SMART scheme support.",
  },
  {
    code: "GJ",
    stateName: "Gujarat",
    aliases: ["gujarat", "ahmedabad", "surat", "vadodara", "rajkot", "gandhinagar"],
    programName: "GUVNL Net Metering + PM Surya Ghar",
    calcStateTopUp: () => 0,
    note: "Full ₹78,000 Central DBT + ₹2.25/kWh surplus export credit via GUVNL DISCOMs.",
  },
  {
    code: "KA",
    stateName: "Karnataka",
    aliases: ["karnataka", "bengaluru", "bangalore", "mysuru", "mangaluru", "hubli"],
    programName: "BESCOM Net Metering + PM Surya Ghar",
    calcStateTopUp: () => 0,
    note: "Full ₹78,000 Central DBT + online BESCOM/MESCOM bidirectional meter approval.",
  },
  {
    code: "TN",
    stateName: "Tamil Nadu",
    aliases: ["tamil nadu", "chennai", "coimbatore", "madurai", "salem", "trichy"],
    programName: "TANGEDCO Net Metering + PM Surya Ghar",
    calcStateTopUp: () => 0,
    note: "Full ₹78,000 Central DBT + TANGEDCO net-metering credit rollover.",
  },
  {
    code: "RJ",
    stateName: "Rajasthan",
    aliases: ["rajasthan", "jaipur", "jodhpur", "udaipur", "kota", "ajmer"],
    programName: "JVVNL Net Metering + PM Surya Ghar",
    calcStateTopUp: () => 0,
    note: "Full ₹78,000 Central DBT + highest solar irradiance in India (~5.9 kWh/m²/day).",
  },
  {
    code: "IN",
    stateName: "Other Indian State",
    aliases: [],
    programName: "PM Surya Ghar Muft Bijli Yojana",
    calcStateTopUp: () => 0,
    note: "Central DBT ₹30,000/kW up to 2 kW + ₹18,000 for 3rd kW (capped at ₹78,000).",
  },
];

export function detectStateCode(locationLabel?: string): string {
  const hay = (locationLabel || "").toLowerCase();
  if (!hay) return "MH";
  for (const rule of STATE_SUBSIDY_RULES) {
    if (rule.aliases.some((alias) => hay.includes(alias))) {
      return rule.code;
    }
  }
  return "IN";
}

export function calcCombinedSubsidy(
  systemSizeKw: number,
  stateCodeOrLabel?: string
): CombinedSubsidyResult {
  const byCode = STATE_SUBSIDY_RULES.find(
    (r) => r.code.toLowerCase() === (stateCodeOrLabel || "").toLowerCase()
  );
  const resolvedCode = byCode ? byCode.code : detectStateCode(stateCodeOrLabel);
  const rule =
    STATE_SUBSIDY_RULES.find((r) => r.code === resolvedCode) ||
    STATE_SUBSIDY_RULES[STATE_SUBSIDY_RULES.length - 1];

  const centralSubsidyInr = calcPMSuryaSubsidy(systemSizeKw);
  const stateTopUpInr = rule.calcStateTopUp(systemSizeKw);

  return {
    stateCode: rule.code,
    stateName: rule.stateName,
    programName: rule.programName,
    centralSubsidyInr,
    stateTopUpInr,
    totalSubsidyInr: centralSubsidyInr + stateTopUpInr,
    note: rule.note,
  };
}
