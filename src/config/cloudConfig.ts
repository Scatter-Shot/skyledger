/**
 * CloudWise — Single Source of Truth for ALL System Parameters & ABES Cloud Rate Card
 * ---------------------------------------------------------------------------------
 * Problem 2: CloudWise (Fundamental Cloud Computing · 25VA302)
 * Edit values here and redeploy — every chart, API response, recommendation rule,
 * and PDF export reads directly from this file.
 *
 * NOTE: All prices are fictional ABES Cloud rates (INR ₹). Nothing is really charged.
 */

export const PROJECT_META = {
  name: "CloudWise",
  subtitle: "ABES Cloud Service-Model & Cost Advisor",
  course: "Fundamental Cloud Computing (25VA302)",
  problemNumber: 2,
  problemName: "CloudWise",
  // Set ROLL_NO in environment variables on Vercel (falls back to placeholder until configured)
  defaultRollNo: "SET_ROLL_NO_IN_ENV",
  institution: "ABES Engineering College, Ghaziabad",
} as const;

/**
 * Mandatory Page 1 System Parameters
 */
export const SYSTEM_PARAMETERS = {
  /** Target utilisation per instance (70% = 0.70) */
  targetUtilisation: 0.7,
  /** Minimum running instances at every hour of the day */
  minInstances: 1,
  /** Hours before a newly launched instance starts serving traffic */
  scaleUpDelayHours: 1,
  /** Fixed simulation window lengths */
  hoursPerDay: 24,
  daysPerMonth: 30,
  hoursPerMonth: 720, // 30 * 24
  /** Break-even analysis horizon */
  breakEvenHorizonMonths: 60,
  /** Threshold above which peak/average traffic ratio is considered "bursty" */
  burstRatioThreshold: 2.5,
  /** PaaS is preferred over IaaS if within this fraction of cheapest IaaS cost (10%) */
  paasConvenienceMargin: 0.1,
} as const;

export type VmSizeKey = "small" | "medium" | "large";

export interface VmSpec {
  key: VmSizeKey;
  label: string;
  shortLabel: string;
  vcpu: number;
  ramGb: number;
  pricePerHour: number;
  capacityRps: number;
}

/**
 * Fictional ABES Cloud Rate Card (INR ₹)
 */
export const ABES_RATE_CARD = {
  currency: "INR",
  currencySymbol: "₹",

  iaasVms: {
    small: {
      key: "small",
      label: "IaaS VM Small (2 vCPU, 4 GB)",
      shortLabel: "VM Small",
      vcpu: 2,
      ramGb: 4,
      pricePerHour: 4,
      capacityRps: 100,
    },
    medium: {
      key: "medium",
      label: "IaaS VM Medium (4 vCPU, 8 GB)",
      shortLabel: "VM Medium",
      vcpu: 4,
      ramGb: 8,
      pricePerHour: 8,
      capacityRps: 200,
    },
    large: {
      key: "large",
      label: "IaaS VM Large (8 vCPU, 16 GB)",
      shortLabel: "VM Large",
      vcpu: 8,
      ramGb: 16,
      pricePerHour: 16,
      capacityRps: 400,
    },
  } satisfies Record<VmSizeKey, VmSpec>,

  /** Reserved IaaS (any size): 40% off, charged for all 720 hours of the month */
  reservedIaaS: {
    discountFraction: 0.4,
    billedHoursPerMonth: 720,
  },

  /** PaaS app instance: ₹6 per hour, scales one instance at a time, 150 req/s */
  paas: {
    label: "PaaS app instance",
    shortLabel: "PaaS",
    pricePerHour: 6,
    capacityRps: 150,
  },

  /** SaaS subscription: ₹150 per user per month, unlimited capacity */
  saas: {
    label: "SaaS subscription",
    shortLabel: "SaaS",
    pricePerUserPerMonth: 150,
  },

  /** On-premise server (= VM Large): ₹2,40,000 one-time over 36 months + ₹3,000/mo power & upkeep */
  onPremise: {
    label: "On-premise server (= VM Large)",
    shortLabel: "On-Premise",
    oneTimeCapex: 240000,
    amortizationMonths: 36,
    monthlyPowerAndUpkeep: 3000,
    capacityRps: 400,
  },

  /** Storage: ₹2 per GB-month */
  storagePerGbMonth: 2,

  /** Data transfer out: ₹5 per GB */
  dataTransferOutPerGb: 5,
} as const;

/**
 * Helper to derive effective per-instance capacity at target utilisation.
 */
export function getEffectiveCapacityRps(rawCapacityRps: number): number {
  return rawCapacityRps * SYSTEM_PARAMETERS.targetUtilisation;
}

/**
 * Monthly amortized hardware + power/upkeep cost for a single on-premise server.
 */
export function getOnPremMonthlyPerServer(): number {
  const { oneTimeCapex, amortizationMonths, monthlyPowerAndUpkeep } =
    ABES_RATE_CARD.onPremise;
  return oneTimeCapex / amortizationMonths + monthlyPowerAndUpkeep;
}
