import type { VmSizeKey } from "@/config/cloudConfig";

export type ServiceModel = "IaaS" | "PaaS" | "SaaS";
export type DeploymentModel = "Public" | "Private" | "Hybrid" | "Community";
export type CostOptionKey =
  | "iaas_on_demand"
  | "iaas_reserved"
  | "iaas_mixed"
  | "paas"
  | "saas"
  | "on_premise";

export type VmSelection = "auto" | VmSizeKey;

export interface WorkloadInput {
  name: string;
  templateId?: string;
  users: number;
  /** Exactly 24 non-negative req/s values representing hours 00:00 through 23:00 */
  trafficCurve: number[];
  storageGb: number;
  dataOutGb: number;
  needsOsControl: boolean;
  dataOnCampus: boolean;
  /** Optional override for which IaaS VM size to simulate (defaults to "auto" = cheapest) */
  preferredVmSize?: VmSelection;
}

export interface HourlySimulationPoint {
  hour: number;
  label: string;
  rps: number;
  /** ceil(rps / (capacity * targetUtilisation)), floored at minInstances */
  desiredInstances: number;
  /** Instances actually serving traffic after accounting for scaleUpDelayHours */
  servingInstances: number;
  /** Fixed provisioning sized for peak RPS */
  peakInstances: number;
  /** True when servingInstances < desiredInstances due to scale-up delay */
  slaBreach: boolean;
  /** Unmet req/s capacity during an SLA breach hour */
  deficitRps: number;
  /** Instances requested beyond capacity (0 when no breach) */
  shortfallInstances: number;
  /** Hourly elastic cost (INR) */
  elasticCost: number;
  /** Hourly peak-provisioned cost (INR) */
  peakCost: number;
  /** Effective utilisation percentage on desiredInstances */
  utilisationPct: number;
}

export interface ElasticitySummary {
  optionLabel: string;
  hourlyRate: number;
  capacityRps: number;
  effectiveCapacityRps: number;
  peakRps: number;
  avgRps: number;
  peakToAvgRatio: number;
  peakInstances: number;
  minInstancesUsed: number;
  elasticInstanceHoursPerDay: number;
  peakInstanceHoursPerDay: number;
  /** Percentage of provisioned peak instance-hours wasted when running fixed peak */
  overProvisioningWastePct: number;
  moneySavedPerDay: number;
  moneySavedPerMonth: number;
  slaBreachCount: number;
  slaBreachHours: number[];
  hourly: HourlySimulationPoint[];
}

export interface CostBreakdownItem {
  key: CostOptionKey;
  label: string;
  shortLabel: string;
  serviceModel: ServiceModel | "On-Premise";
  vmSize?: VmSizeKey;
  /** Instances or servers provisioned (peak or fixed count) */
  unitCountLabel: string;
  compute: number;
  storage: number;
  transfer: number;
  total: number;
  /** True if this is the lowest monthly total among all cloud options */
  isCheapestCloud: boolean;
  /** True if this is the lowest monthly total overall (including on-premise) */
  isCheapestOverall: boolean;
  notes: string;
}

export interface VmComparisonRow {
  vmSize: VmSizeKey;
  label: string;
  capacityRps: number;
  effectiveCapacityRps: number;
  pricePerHour: number;
  peakInstances: number;
  onDemandMonthlyCompute: number;
  reservedMonthlyCompute: number;
  mixedMonthlyCompute: number;
  optimalReservedCount: number;
  isBestOnDemand: boolean;
  isBestReserved: boolean;
  isBestMixed: boolean;
}

export interface MixedPlanResult {
  vmSize: VmSizeKey;
  vmLabel: string;
  hourlyRate: number;
  reservedHourlyRate: number;
  peakInstances: number;
  optimalReservedInstances: number;
  maxOnDemandBurstInstances: number;
  reservedMonthlyCompute: number;
  onDemandMonthlyCompute: number;
  totalMonthlyCompute: number;
  totalMonthlyWithAddons: number;
  savingsVsPureOnDemand: number;
  savingsVsPureReserved: number;
  /** Hourly split for chart/inspection */
  hourlyMix: Array<{
    hour: number;
    label: string;
    desired: number;
    reserved: number;
    onDemand: number;
  }>;
  /** All tested reserved counts (0..peakInstances) */
  candidates: Array<{
    reservedCount: number;
    monthlyCompute: number;
    isOptimal: boolean;
  }>;
}

export interface BreakEvenPoint {
  month: number;
  onPremise: number;
  iaasOnDemand: number;
  iaasReserved: number;
  iaasMixed: number;
  paas: number;
  saas: number;
}

export interface BreakEvenResult {
  serversNeeded: number;
  upfrontCapex: number;
  monthlyOngoingOnPrem: number;
  /** Month (1..60) when on-premise cumulative cost drops below each cloud option, or null if never in 60 months */
  breakEvenMonths: {
    iaasOnDemand: number | null;
    iaasReserved: number | null;
    iaasMixed: number | null;
    paas: number | null;
    saas: number | null;
  };
  cheapestCloudLabel: string;
  cheapestCloudBreakEvenMonth: number | null;
  series: BreakEvenPoint[];
}

export interface DecisionRuleCitation {
  id: string;
  category: "deployment" | "service";
  outcome: DeploymentModel | ServiceModel;
  title: string;
}

export interface RecommendationResult {
  serviceModel: ServiceModel;
  deploymentModel: DeploymentModel;
  serviceReason: string;
  deploymentReason: string;
  triggeredRules: DecisionRuleCitation[];
  confidenceNote: string;
}

export interface EstimateResult {
  workload: WorkloadInput;
  parameters: {
    targetUtilisation: number;
    minInstances: number;
    scaleUpDelayHours: number;
    daysPerMonth: number;
    hoursPerMonth: number;
  };
  trafficStats: {
    peakRps: number;
    minRps: number;
    avgRps: number;
    peakToAvgRatio: number;
    totalRequestsPerDay: number;
  };
  addons: {
    storageCost: number;
    transferCost: number;
  };
  selectedVmSize: VmSizeKey;
  vmComparisons: VmComparisonRow[];
  costComparison: CostBreakdownItem[];
  cheapestCloudOption: CostBreakdownItem;
  elasticity: ElasticitySummary;
  paasElasticity: ElasticitySummary;
  mixedPlan: MixedPlanResult;
  breakEven: BreakEvenResult;
  recommendation: RecommendationResult;
}

export interface SavedScenario {
  id: string;
  title: string;
  createdAt: string;
  workload: WorkloadInput;
  estimate: EstimateResult;
}

export interface SavedScenarioSummary {
  id: string;
  title: string;
  createdAt: string;
  users: number;
  storageGb: number;
  dataOutGb: number;
  peakRps: number;
  avgRps: number;
  serviceModel: ServiceModel;
  deploymentModel: DeploymentModel;
  cheapestMonthlyTotal: number;
  cheapestCloudLabel: string;
  slaBreachCount: number;
}
