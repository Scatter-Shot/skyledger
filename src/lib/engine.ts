import {
  ABES_RATE_CARD,
  SYSTEM_PARAMETERS,
  getEffectiveCapacityRps,
  getOnPremMonthlyPerServer,
  type VmSizeKey,
} from "@/config/cloudConfig";
import { formatHour } from "./format";
import { DECISION_RULES } from "./rules";
import type {
  BreakEvenPoint,
  BreakEvenResult,
  CostBreakdownItem,
  DecisionRuleCitation,
  ElasticitySummary,
  EstimateResult,
  HourlySimulationPoint,
  MixedPlanResult,
  RecommendationResult,
  VmComparisonRow,
  WorkloadInput,
} from "./types";

const VM_KEYS: VmSizeKey[] = ["small", "medium", "large"];

/**
 * Core Page 1 elasticity formula:
 * instances needed in an hour = ceil(rps / (capacity * targetUtilisation)), never below minInstances.
 */
export function calculateInstancesNeeded(
  rps: number,
  rawCapacityRps: number
): number {
  const effectiveCap = getEffectiveCapacityRps(rawCapacityRps);
  const computed = effectiveCap > 0 ? Math.ceil(Math.max(0, rps) / effectiveCap) : SYSTEM_PARAMETERS.minInstances;
  return Math.max(SYSTEM_PARAMETERS.minInstances, computed);
}

/**
 * Simulates a 24-hour elastic scaling cycle against fixed peak provisioning.
 * Includes scaleUpDelayHours lag: a newly requested instance only serves traffic
 * starting `scaleUpDelayHours` later (default = 1 hour).
 *
 * Cyclic boundary: hour 0 looks back to hour 23 (mod 24) to model continuous daily operation.
 */
export function simulateElasticity(
  trafficCurve: number[],
  optionLabel: string,
  hourlyRate: number,
  rawCapacityRps: number
): ElasticitySummary {
  const { hoursPerDay, daysPerMonth, scaleUpDelayHours, minInstances } =
    SYSTEM_PARAMETERS;
  const effectiveCapacityRps = getEffectiveCapacityRps(rawCapacityRps);

  const desired = trafficCurve.map((rps) =>
    calculateInstancesNeeded(rps, rawCapacityRps)
  );
  const peakInstances = Math.max(...desired, minInstances);
  const minInstancesUsed = Math.min(...desired);
  const peakRps = Math.max(...trafficCurve, 0);
  const avgRps =
    trafficCurve.reduce((sum, v) => sum + v, 0) / Math.max(trafficCurve.length, 1);

  const hourly: HourlySimulationPoint[] = [];
  const slaBreachHours: number[] = [];

  for (let h = 0; h < hoursPerDay; h++) {
    const rps = Math.max(0, trafficCurve[h] ?? 0);
    const desiredInstances = desired[h];

    // With scaleUpDelayHours = d, any upward capacity jump initiated at hour h
    // is NOT ready until hour h + d. At hour h, available capacity from prior
    // scale-up requests is at most the maximum desired level from hour (h - d).
    let servingInstances = desiredInstances;
    if (scaleUpDelayHours > 0) {
      const readyHour =
        (((h - scaleUpDelayHours) % hoursPerDay) + hoursPerDay) % hoursPerDay;
      // Scale-down is immediate, scale-up lags by scaleUpDelayHours
      servingInstances =
        desiredInstances > desired[readyHour]
          ? desired[readyHour]
          : desiredInstances;
      // Also guard intermediate ramp-ups if scaleUpDelayHours > 1
      if (scaleUpDelayHours > 1) {
        let minPrior = desired[readyHour];
        for (let step = 1; step < scaleUpDelayHours; step++) {
          const checkHour =
            (((h - step) % hoursPerDay) + hoursPerDay) % hoursPerDay;
          minPrior = Math.min(minPrior, desired[checkHour]);
        }
        servingInstances = Math.min(
          desiredInstances,
          Math.max(minInstances, minPrior)
        );
      }
      servingInstances = Math.max(minInstances, servingInstances);
    }

    const slaBreach = servingInstances < desiredInstances;
    const shortfallInstances = slaBreach
      ? desiredInstances - servingInstances
      : 0;
    const deficitRps = slaBreach
      ? Math.max(0, Math.round((rps - servingInstances * effectiveCapacityRps) * 10) / 10)
      : 0;

    if (slaBreach) {
      slaBreachHours.push(h);
    }

    const elasticCost = roundCurrency(desiredInstances * hourlyRate);
    const peakCost = roundCurrency(peakInstances * hourlyRate);
    const totalEffectiveCap = desiredInstances * effectiveCapacityRps;
    const rawCap = desiredInstances * rawCapacityRps;
    const utilisationPct =
      rawCap > 0 ? Math.min(100, Math.round((rps / rawCap) * 1000) / 10) : 0;

    hourly.push({
      hour: h,
      label: formatHour(h),
      rps: Math.round(rps * 10) / 10,
      desiredInstances,
      servingInstances,
      peakInstances,
      slaBreach,
      deficitRps,
      shortfallInstances,
      elasticCost,
      peakCost,
      utilisationPct: totalEffectiveCap >= 0 ? utilisationPct : 0,
    });
  }

  const elasticInstanceHoursPerDay = desired.reduce((sum, n) => sum + n, 0);
  const peakInstanceHoursPerDay = peakInstances * hoursPerDay;
  const overProvisioningWastePct =
    peakInstanceHoursPerDay > 0
      ? round1(
          ((peakInstanceHoursPerDay - elasticInstanceHoursPerDay) /
            peakInstanceHoursPerDay) *
            100
        )
      : 0;
  const moneySavedPerDay = roundCurrency(
    (peakInstanceHoursPerDay - elasticInstanceHoursPerDay) * hourlyRate
  );
  const moneySavedPerMonth = roundCurrency(moneySavedPerDay * daysPerMonth);

  return {
    optionLabel,
    hourlyRate,
    capacityRps: rawCapacityRps,
    effectiveCapacityRps: round1(effectiveCapacityRps),
    peakRps: round1(peakRps),
    avgRps: round1(avgRps),
    peakToAvgRatio: avgRps > 0 ? round2(peakRps / avgRps) : 1,
    peakInstances,
    minInstancesUsed,
    elasticInstanceHoursPerDay,
    peakInstanceHoursPerDay,
    overProvisioningWastePct,
    moneySavedPerDay,
    moneySavedPerMonth,
    slaBreachCount: slaBreachHours.length,
    slaBreachHours,
    hourly,
  };
}

/**
 * Bonus feature: Finds the cheapest mix of Reserved base instances (40% off, 720 hrs)
 * plus On-Demand burst instances for a given IaaS VM size.
 */
export function calculateMixedPlan(
  trafficCurve: number[],
  vmSize: VmSizeKey,
  addonsMonthly: number
): MixedPlanResult {
  const vm = ABES_RATE_CARD.iaasVms[vmSize];
  const { discountFraction, billedHoursPerMonth } = ABES_RATE_CARD.reservedIaaS;
  const { daysPerMonth } = SYSTEM_PARAMETERS;
  const reservedHourlyRate = roundCurrency(vm.pricePerHour * (1 - discountFraction));

  const desired = trafficCurve.map((rps) =>
    calculateInstancesNeeded(rps, vm.capacityRps)
  );
  const peakInstances = Math.max(...desired, SYSTEM_PARAMETERS.minInstances);

  let bestReserved = 0;
  let bestMonthlyCompute = Number.POSITIVE_INFINITY;
  const candidates: MixedPlanResult["candidates"] = [];

  for (let r = 0; r <= peakInstances; r++) {
    const reservedCost = r * billedHoursPerMonth * reservedHourlyRate;
    const onDemandHrsPerDay = desired.reduce(
      (sum, d) => sum + Math.max(0, d - r),
      0
    );
    const onDemandCost = onDemandHrsPerDay * daysPerMonth * vm.pricePerHour;
    const totalCompute = roundCurrency(reservedCost + onDemandCost);
    candidates.push({ reservedCount: r, monthlyCompute: totalCompute, isOptimal: false });

    if (totalCompute < bestMonthlyCompute) {
      bestMonthlyCompute = totalCompute;
      bestReserved = r;
    }
  }

  for (const c of candidates) {
    c.isOptimal = c.reservedCount === bestReserved;
  }

  const pureOnDemandCompute = roundCurrency(
    desired.reduce((sum, d) => sum + d, 0) * daysPerMonth * vm.pricePerHour
  );
  const pureReservedCompute = roundCurrency(
    peakInstances * billedHoursPerMonth * reservedHourlyRate
  );

  const reservedMonthlyCompute = roundCurrency(
    bestReserved * billedHoursPerMonth * reservedHourlyRate
  );
  const onDemandMonthlyCompute = roundCurrency(
    desired.reduce((sum, d) => sum + Math.max(0, d - bestReserved), 0) *
      daysPerMonth *
      vm.pricePerHour
  );

  const hourlyMix = desired.map((d, hour) => ({
    hour,
    label: formatHour(hour),
    desired: d,
    reserved: Math.min(bestReserved, d),
    onDemand: Math.max(0, d - bestReserved),
  }));

  return {
    vmSize,
    vmLabel: vm.label,
    hourlyRate: vm.pricePerHour,
    reservedHourlyRate,
    peakInstances,
    optimalReservedInstances: bestReserved,
    maxOnDemandBurstInstances: Math.max(0, peakInstances - bestReserved),
    reservedMonthlyCompute,
    onDemandMonthlyCompute,
    totalMonthlyCompute: roundCurrency(
      reservedMonthlyCompute + onDemandMonthlyCompute
    ),
    totalMonthlyWithAddons: roundCurrency(
      reservedMonthlyCompute + onDemandMonthlyCompute + addonsMonthly
    ),
    savingsVsPureOnDemand: roundCurrency(
      Math.max(0, pureOnDemandCompute - bestMonthlyCompute)
    ),
    savingsVsPureReserved: roundCurrency(
      Math.max(0, pureReservedCompute - bestMonthlyCompute)
    ),
    hourlyMix,
    candidates,
  };
}

/**
 * Bonus feature: Break-even chart showing cumulative cost from Month 1..60
 * and the exact month where on-premise becomes cheaper than each cloud option.
 */
function calculateBreakEven(
  serversNeeded: number,
  storageCost: number,
  transferCost: number,
  monthlyTotals: {
    iaasOnDemand: number;
    iaasReserved: number;
    iaasMixed: number;
    paas: number;
    saas: number;
  },
  cheapestCloudLabel: string,
  cheapestCloudKey: keyof typeof monthlyTotals
): BreakEvenResult {
  const { oneTimeCapex, monthlyPowerAndUpkeep } = ABES_RATE_CARD.onPremise;
  const horizon = SYSTEM_PARAMETERS.breakEvenHorizonMonths;

  const upfrontCapex = roundCurrency(serversNeeded * oneTimeCapex);
  const monthlyOngoingOnPrem = roundCurrency(
    serversNeeded * monthlyPowerAndUpkeep + storageCost + transferCost
  );

  const series: BreakEvenPoint[] = [];
  const breakEvenMonths: BreakEvenResult["breakEvenMonths"] = {
    iaasOnDemand: null,
    iaasReserved: null,
    iaasMixed: null,
    paas: null,
    saas: null,
  };

  for (let m = 1; m <= horizon; m++) {
    const onPremCum = roundCurrency(upfrontCapex + m * monthlyOngoingOnPrem);
    const point: BreakEvenPoint = {
      month: m,
      onPremise: onPremCum,
      iaasOnDemand: roundCurrency(m * monthlyTotals.iaasOnDemand),
      iaasReserved: roundCurrency(m * monthlyTotals.iaasReserved),
      iaasMixed: roundCurrency(m * monthlyTotals.iaasMixed),
      paas: roundCurrency(m * monthlyTotals.paas),
      saas: roundCurrency(m * monthlyTotals.saas),
    };
    series.push(point);

    (Object.keys(breakEvenMonths) as Array<keyof typeof breakEvenMonths>).forEach(
      (key) => {
        if (breakEvenMonths[key] === null && onPremCum <= point[key]) {
          breakEvenMonths[key] = m;
        }
      }
    );
  }

  return {
    serversNeeded,
    upfrontCapex,
    monthlyOngoingOnPrem,
    breakEvenMonths,
    cheapestCloudLabel,
    cheapestCloudBreakEvenMonth: breakEvenMonths[cheapestCloudKey],
    series,
  };
}

/**
 * Deterministic rule-based recommendation engine.
 * Every rule ID returned matches src/lib/rules.ts and /how-we-decide.
 */
function buildRecommendation(
  workload: WorkloadInput,
  peakRps: number,
  peakToAvgRatio: number,
  costs: {
    bestIaasTotal: number;
    bestIaasLabel: string;
    paasTotal: number;
    saasTotal: number;
  }
): RecommendationResult {
  const triggeredRules: DecisionRuleCitation[] = [];
  const findRule = (id: string): DecisionRuleCitation => {
    const found = DECISION_RULES.find((r) => r.id === id)!;
    return {
      id: found.id,
      category: found.category,
      outcome: found.outcome,
      title: found.title,
    };
  };

  // --- Deployment Model ---
  let deploymentModel: RecommendationResult["deploymentModel"];
  let deploymentReason: string;
  const isAcademicTemplate =
    workload.templateId === "college-erp" ||
    workload.templateId === "research-lab";
  const isBursty =
    peakToAvgRatio > SYSTEM_PARAMETERS.burstRatioThreshold || peakRps > 280;

  if (workload.dataOnCampus && !isBursty) {
    deploymentModel = "Private";
    deploymentReason = `Data must stay on campus and traffic is relatively steady (${peakToAvgRatio.toFixed(
      2
    )}× peak-to-average, peak ${peakRps.toFixed(
      0
    )} req/s ≤ 280 req/s). A dedicated campus Private Cloud keeps data local without paying for public burst capacity.`;
    triggeredRules.push(findRule("DEP-1"));
  } else if (workload.dataOnCampus && isBursty) {
    deploymentModel = "Hybrid";
    deploymentReason = `Data must stay on campus, yet traffic is bursty (${peakToAvgRatio.toFixed(
      2
    )}× peak-to-average, peak ${peakRps.toFixed(
      0
    )} req/s). A Hybrid Cloud keeps sensitive data inside the campus data center while bursting stateless compute to the Public Cloud during spikes.`;
    triggeredRules.push(findRule("DEP-2"));
  } else if (isAcademicTemplate) {
    deploymentModel = "Community";
    deploymentReason = `Data residency is flexible and this matches an academic template (${workload.templateId}). A Community Cloud lets ABES and partner institutions share infrastructure, exam-peak capacity, and compliance costs.`;
    triggeredRules.push(findRule("DEP-3"));
  } else {
    deploymentModel = "Public";
    deploymentReason = `No on-campus data constraint is required for this startup workload. Public Cloud delivers zero upfront hardware cost, measured pay-as-you-go billing, and elastic scaling across the ${peakToAvgRatio.toFixed(
      2
    )}× daily traffic swing.`;
    triggeredRules.push(findRule("DEP-4"));
  }

  // --- Service Model ---
  let serviceModel: RecommendationResult["serviceModel"];
  let serviceReason: string;
  const margin = SYSTEM_PARAMETERS.paasConvenienceMargin;

  if (workload.needsOsControl) {
    serviceModel = "IaaS";
    serviceReason = `OS-level control is required. Only IaaS (${costs.bestIaasLabel}) grants root access, custom OS packages, kernel tuning, and custom network rules — PaaS and SaaS abstract the OS away.`;
    triggeredRules.push(findRule("SVC-1"));
  } else if (
    costs.saasTotal < costs.paasTotal &&
    costs.saasTotal < costs.bestIaasTotal
  ) {
    serviceModel = "SaaS";
    serviceReason = `OS-level control is not needed and SaaS (₹${Math.round(
      costs.saasTotal
    ).toLocaleString("en-IN")}/mo for ${workload.users.toLocaleString(
      "en-IN"
    )} users) is the lowest-cost cloud option on the ABES rate card, with zero servers to patch or scale.`;
    triggeredRules.push(findRule("SVC-2"));
  } else if (costs.paasTotal <= costs.bestIaasTotal * (1 + margin)) {
    const pctDiff =
      costs.bestIaasTotal > 0
        ? ((costs.paasTotal - costs.bestIaasTotal) / costs.bestIaasTotal) * 100
        : 0;
    serviceModel = "PaaS";
    serviceReason =
      pctDiff <= 0
        ? `OS-level control is not needed and PaaS (₹${Math.round(
            costs.paasTotal
          ).toLocaleString("en-IN")}/mo) is cheaper than ${
            costs.bestIaasLabel
          } (₹${Math.round(costs.bestIaasTotal).toLocaleString(
            "en-IN"
          )}/mo) while removing VM operations overhead.`
        : `OS-level control is not needed and PaaS (₹${Math.round(
            costs.paasTotal
          ).toLocaleString("en-IN")}/mo) is only ${pctDiff.toFixed(
            1
          )}% more than ${
            costs.bestIaasLabel
          } (within our ${margin * 100}% convenience threshold), saving startup ops time.`;
    triggeredRules.push(findRule("SVC-3"));
  } else {
    const pctSavings =
      costs.paasTotal > 0
        ? ((costs.paasTotal - costs.bestIaasTotal) / costs.paasTotal) * 100
        : 0;
    serviceModel = "IaaS";
    serviceReason = `Although OS-level control is optional, ${
      costs.bestIaasLabel
    } (₹${Math.round(costs.bestIaasTotal).toLocaleString(
      "en-IN"
    )}/mo) beats PaaS (₹${Math.round(costs.paasTotal).toLocaleString(
      "en-IN"
    )}/mo) by ${pctSavings.toFixed(1)}%, exceeding the ${
      margin * 100
    }% convenience margin.`;
    triggeredRules.push(findRule("SVC-4"));
  }

  const confidenceNote =
    deploymentModel === "Hybrid" || serviceModel === "IaaS"
      ? "Tip: Review the Mixed Plan (Reserved + On-Demand) and SLA breach hours below to tune startup reliability and cost."
      : "Tip: Re-run with the 'What-if' traffic editor if your startup expects sudden exam or flash-sale spikes.";

  return {
    serviceModel,
    deploymentModel,
    serviceReason,
    deploymentReason,
    triggeredRules,
    confidenceNote,
  };
}

/**
 * Main entry point: runs ALL SkyLedger calculations from one WorkloadInput.
 */
export function evaluateWorkload(workload: WorkloadInput): EstimateResult {
  const { daysPerMonth, hoursPerMonth, targetUtilisation, minInstances, scaleUpDelayHours } =
    SYSTEM_PARAMETERS;

  const trafficCurve = workload.trafficCurve.map((v) => Math.max(0, Number(v) || 0));
  const storageCost = roundCurrency(
    Math.max(0, workload.storageGb) * ABES_RATE_CARD.storagePerGbMonth
  );
  const transferCost = roundCurrency(
    Math.max(0, workload.dataOutGb) * ABES_RATE_CARD.dataTransferOutPerGb
  );
  const addonsMonthly = roundCurrency(storageCost + transferCost);

  const peakRps = Math.max(...trafficCurve, 0);
  const minRps = Math.min(...trafficCurve, 0);
  const avgRps = trafficCurve.reduce((sum, v) => sum + v, 0) / trafficCurve.length;
  const peakToAvgRatio = avgRps > 0 ? round2(peakRps / avgRps) : 1;
  const totalRequestsPerDay = Math.round(
    trafficCurve.reduce((sum, v) => sum + v * 3600, 0)
  );

  // Compare all 3 IaaS VM sizes across On-Demand, Reserved, and Mixed
  const vmRowsBase = VM_KEYS.map((vmSize) => {
    const vm = ABES_RATE_CARD.iaasVms[vmSize];
    const desired = trafficCurve.map((rps) =>
      calculateInstancesNeeded(rps, vm.capacityRps)
    );
    const peakInstances = Math.max(...desired, minInstances);
    const onDemandMonthlyCompute = roundCurrency(
      desired.reduce((sum, d) => sum + d, 0) * daysPerMonth * vm.pricePerHour
    );
    const reservedMonthlyCompute = roundCurrency(
      peakInstances *
        ABES_RATE_CARD.reservedIaaS.billedHoursPerMonth *
        vm.pricePerHour *
        (1 - ABES_RATE_CARD.reservedIaaS.discountFraction)
    );
    const mixed = calculateMixedPlan(trafficCurve, vmSize, addonsMonthly);
    return {
      vmSize,
      label: vm.label,
      capacityRps: vm.capacityRps,
      effectiveCapacityRps: round1(getEffectiveCapacityRps(vm.capacityRps)),
      pricePerHour: vm.pricePerHour,
      peakInstances,
      onDemandMonthlyCompute,
      reservedMonthlyCompute,
      mixedMonthlyCompute: mixed.totalMonthlyCompute,
      optimalReservedCount: mixed.optimalReservedInstances,
      mixed,
    };
  });

  const bestOnDemandRow = vmRowsBase.reduce((best, curr) =>
    curr.onDemandMonthlyCompute < best.onDemandMonthlyCompute ? curr : best
  );
  const bestReservedRow = vmRowsBase.reduce((best, curr) =>
    curr.reservedMonthlyCompute < best.reservedMonthlyCompute ? curr : best
  );
  const bestMixedRow = vmRowsBase.reduce((best, curr) =>
    curr.mixedMonthlyCompute < best.mixedMonthlyCompute ? curr : best
  );

  const vmComparisons: VmComparisonRow[] = vmRowsBase.map((row) => ({
    vmSize: row.vmSize,
    label: row.label,
    capacityRps: row.capacityRps,
    effectiveCapacityRps: row.effectiveCapacityRps,
    pricePerHour: row.pricePerHour,
    peakInstances: row.peakInstances,
    onDemandMonthlyCompute: row.onDemandMonthlyCompute,
    reservedMonthlyCompute: row.reservedMonthlyCompute,
    mixedMonthlyCompute: row.mixedMonthlyCompute,
    optimalReservedCount: row.optimalReservedCount,
    isBestOnDemand: row.vmSize === bestOnDemandRow.vmSize,
    isBestReserved: row.vmSize === bestReservedRow.vmSize,
    isBestMixed: row.vmSize === bestMixedRow.vmSize,
  }));

  // Respect optional user VM size override, otherwise pick optimal cheapest VM per plan
  const preferred = workload.preferredVmSize ?? "auto";
  const selectedVmSize: VmSizeKey =
    preferred === "auto" ? bestOnDemandRow.vmSize : preferred;

  const chosenOnDemandRow =
    preferred === "auto"
      ? bestOnDemandRow
      : vmRowsBase.find((r) => r.vmSize === preferred)!;
  const chosenReservedRow =
    preferred === "auto"
      ? bestReservedRow
      : vmRowsBase.find((r) => r.vmSize === preferred)!;
  const chosenMixedRow =
    preferred === "auto"
      ? bestMixedRow
      : vmRowsBase.find((r) => r.vmSize === preferred)!;

  const selectedVmSpec = ABES_RATE_CARD.iaasVms[selectedVmSize];
  const elasticity = simulateElasticity(
    trafficCurve,
    `IaaS ${selectedVmSpec.shortLabel}`,
    selectedVmSpec.pricePerHour,
    selectedVmSpec.capacityRps
  );

  // PaaS cost & elasticity
  const paasElasticity = simulateElasticity(
    trafficCurve,
    ABES_RATE_CARD.paas.shortLabel,
    ABES_RATE_CARD.paas.pricePerHour,
    ABES_RATE_CARD.paas.capacityRps
  );
  const paasCompute = roundCurrency(
    paasElasticity.elasticInstanceHoursPerDay *
      daysPerMonth *
      ABES_RATE_CARD.paas.pricePerHour
  );

  // SaaS cost (unlimited capacity)
  const saasCompute = roundCurrency(
    Math.max(0, workload.users) * ABES_RATE_CARD.saas.pricePerUserPerMonth
  );

  // On-Premise cost (sized for peak using VM Large equivalent servers)
  const onPremServersNeeded = calculateInstancesNeeded(
    peakRps,
    ABES_RATE_CARD.onPremise.capacityRps
  );
  const onPremCompute = roundCurrency(
    onPremServersNeeded * getOnPremMonthlyPerServer()
  );

  // Assemble monthly cost comparison (30-day month, compute/storage/transfer separate)
  const rawOptions: CostBreakdownItem[] = [
    {
      key: "iaas_on_demand",
      label: `On-Demand IaaS (${ABES_RATE_CARD.iaasVms[chosenOnDemandRow.vmSize].shortLabel})`,
      shortLabel: "IaaS On-Demand",
      serviceModel: "IaaS",
      vmSize: chosenOnDemandRow.vmSize,
      unitCountLabel: `1–${chosenOnDemandRow.peakInstances} VMs`,
      compute: chosenOnDemandRow.onDemandMonthlyCompute,
      storage: storageCost,
      transfer: transferCost,
      total: roundCurrency(chosenOnDemandRow.onDemandMonthlyCompute + addonsMonthly),
      isCheapestCloud: false,
      isCheapestOverall: false,
      notes: "Elastic hourly billing following the 24h traffic curve.",
    },
    {
      key: "iaas_reserved",
      label: `Reserved IaaS (${ABES_RATE_CARD.iaasVms[chosenReservedRow.vmSize].shortLabel})`,
      shortLabel: "IaaS Reserved",
      serviceModel: "IaaS",
      vmSize: chosenReservedRow.vmSize,
      unitCountLabel: `${chosenReservedRow.peakInstances} VMs × 720h`,
      compute: chosenReservedRow.reservedMonthlyCompute,
      storage: storageCost,
      transfer: transferCost,
      total: roundCurrency(chosenReservedRow.reservedMonthlyCompute + addonsMonthly),
      isCheapestCloud: false,
      isCheapestOverall: false,
      notes: "40% off hourly rate, committed for peak capacity all 720 hrs/mo.",
    },
    {
      key: "iaas_mixed",
      label: `Mixed IaaS (${chosenMixedRow.optimalReservedCount} Res + Burst)`,
      shortLabel: "IaaS Mixed",
      serviceModel: "IaaS",
      vmSize: chosenMixedRow.vmSize,
      unitCountLabel: `${chosenMixedRow.optimalReservedCount}R + ≤${Math.max(
        0,
        chosenMixedRow.peakInstances - chosenMixedRow.optimalReservedCount
      )}OD`,
      compute: chosenMixedRow.mixedMonthlyCompute,
      storage: storageCost,
      transfer: transferCost,
      total: roundCurrency(chosenMixedRow.mixedMonthlyCompute + addonsMonthly),
      isCheapestCloud: false,
      isCheapestOverall: false,
      notes: "Optimal mix: Reserved base + On-Demand for spikes.",
    },
    {
      key: "paas",
      label: "PaaS App Instances",
      shortLabel: "PaaS",
      serviceModel: "PaaS",
      unitCountLabel: `1–${paasElasticity.peakInstances} instances`,
      compute: paasCompute,
      storage: storageCost,
      transfer: transferCost,
      total: roundCurrency(paasCompute + addonsMonthly),
      isCheapestCloud: false,
      isCheapestOverall: false,
      notes: "₹6/hr per 150 req/s instance, scales one instance at a time.",
    },
    {
      key: "saas",
      label: "SaaS Subscription",
      shortLabel: "SaaS",
      serviceModel: "SaaS",
      unitCountLabel: `${workload.users.toLocaleString("en-IN")} users`,
      compute: saasCompute,
      storage: storageCost,
      transfer: transferCost,
      total: roundCurrency(saasCompute + addonsMonthly),
      isCheapestCloud: false,
      isCheapestOverall: false,
      notes: "₹150/user/month with unlimited traffic capacity.",
    },
    {
      key: "on_premise",
      label: "On-Premise Server (36m amort.)",
      shortLabel: "On-Premise",
      serviceModel: "On-Premise",
      unitCountLabel: `${onPremServersNeeded} server${onPremServersNeeded > 1 ? "s" : ""}`,
      compute: onPremCompute,
      storage: storageCost,
      transfer: transferCost,
      total: roundCurrency(onPremCompute + addonsMonthly),
      isCheapestCloud: false,
      isCheapestOverall: false,
      notes: "₹2,40,000 / 36 mo + ₹3,000/mo power & upkeep per server.",
    },
  ];

  const cloudOnlyOptions = rawOptions.filter((o) => o.key !== "on_premise");
  const cheapestCloudOption = cloudOnlyOptions.reduce((best, curr) =>
    curr.total < best.total ? curr : best
  );
  const cheapestOverallOption = rawOptions.reduce((best, curr) =>
    curr.total < best.total ? curr : best
  );

  const costComparison = rawOptions.map((o) => ({
    ...o,
    isCheapestCloud: o.key === cheapestCloudOption.key,
    isCheapestOverall: o.key === cheapestOverallOption.key,
  }));

  const findTotal = (key: CostBreakdownItem["key"]) =>
    costComparison.find((o) => o.key === key)!.total;

  const keyToBreakEvenMap: Record<
    Exclude<CostBreakdownItem["key"], "on_premise">,
    keyof BreakEvenResult["breakEvenMonths"]
  > = {
    iaas_on_demand: "iaasOnDemand",
    iaas_reserved: "iaasReserved",
    iaas_mixed: "iaasMixed",
    paas: "paas",
    saas: "saas",
  };

  const breakEven = calculateBreakEven(
    onPremServersNeeded,
    storageCost,
    transferCost,
    {
      iaasOnDemand: findTotal("iaas_on_demand"),
      iaasReserved: findTotal("iaas_reserved"),
      iaasMixed: findTotal("iaas_mixed"),
      paas: findTotal("paas"),
      saas: findTotal("saas"),
    },
    cheapestCloudOption.shortLabel,
    keyToBreakEvenMap[
      cheapestCloudOption.key as Exclude<CostBreakdownItem["key"], "on_premise">
    ]
  );

  const bestIaasOption = [
    costComparison.find((o) => o.key === "iaas_on_demand")!,
    costComparison.find((o) => o.key === "iaas_reserved")!,
    costComparison.find((o) => o.key === "iaas_mixed")!,
  ].reduce((best, curr) => (curr.total < best.total ? curr : best));

  const recommendation = buildRecommendation(
    workload,
    peakRps,
    peakToAvgRatio,
    {
      bestIaasTotal: bestIaasOption.total,
      bestIaasLabel: bestIaasOption.shortLabel,
      paasTotal: findTotal("paas"),
      saasTotal: findTotal("saas"),
    }
  );

  return {
    workload: {
      ...workload,
      trafficCurve,
      preferredVmSize: preferred,
    },
    parameters: {
      targetUtilisation,
      minInstances,
      scaleUpDelayHours,
      daysPerMonth,
      hoursPerMonth,
    },
    trafficStats: {
      peakRps: round1(peakRps),
      minRps: round1(minRps),
      avgRps: round1(avgRps),
      peakToAvgRatio,
      totalRequestsPerDay,
    },
    addons: {
      storageCost,
      transferCost,
    },
    selectedVmSize,
    vmComparisons,
    costComparison,
    cheapestCloudOption: {
      ...cheapestCloudOption,
      isCheapestCloud: true,
      isCheapestOverall: cheapestCloudOption.key === cheapestOverallOption.key,
    },
    elasticity,
    paasElasticity,
    mixedPlan: chosenMixedRow.mixed,
    breakEven,
    recommendation,
  };
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
