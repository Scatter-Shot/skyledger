/**
 * Sanity & math verification script for CloudWise engine.
 * Run with: npx tsx scripts/verify-engine.ts (or node --experimental-strip-types)
 */
import assert from "node:assert/strict";
import { ABES_RATE_CARD, SYSTEM_PARAMETERS } from "../src/config/cloudConfig";
import {
  calculateInstancesNeeded,
  calculateMixedPlan,
  evaluateWorkload,
  simulateElasticity,
} from "../src/lib/engine";
import { WORKLOAD_TEMPLATES } from "../src/lib/templates";

// 1. Verify Page 1 exact parameters
assert.equal(SYSTEM_PARAMETERS.targetUtilisation, 0.7);
assert.equal(SYSTEM_PARAMETERS.minInstances, 1);
assert.equal(SYSTEM_PARAMETERS.scaleUpDelayHours, 1);
assert.equal(SYSTEM_PARAMETERS.hoursPerMonth, 720);

// 2. Verify instances formula: ceil(rps / (capacity * 0.7)), never below 1
assert.equal(calculateInstancesNeeded(0, 100), 1, "0 rps must still run min 1 instance");
assert.equal(calculateInstancesNeeded(70, 100), 1, "70 rps fits exactly 1 VM Small @ 70%");
assert.equal(calculateInstancesNeeded(71, 100), 2, "71 rps spills into 2 VM Small @ 70%");
assert.equal(calculateInstancesNeeded(140, 200), 1, "140 rps fits 1 VM Medium @ 70%");
assert.equal(calculateInstancesNeeded(280, 400), 1, "280 rps fits 1 VM Large @ 70%");
assert.equal(calculateInstancesNeeded(105, 150), 1, "105 rps fits 1 PaaS @ 70%");
assert.equal(calculateInstancesNeeded(106, 150), 2, "106 rps needs 2 PaaS @ 70%");

// 3. Verify 1-hour scale-up delay triggers SLA breach on sudden spike
const spikeCurve = Array(24).fill(20);
spikeCurve[10] = 200; // jump from 1 -> ceil(200 / 70) = 3 instances at hour 10
const spikeSim = simulateElasticity(spikeCurve, "VM Small", 4, 100);
assert.equal(spikeSim.hourly[10].desiredInstances, 3);
assert.equal(spikeSim.hourly[10].servingInstances, 1);
assert.equal(spikeSim.hourly[10].slaBreach, true);
assert.equal(spikeSim.hourly[11].slaBreach, false);
assert.deepEqual(spikeSim.slaBreachHours, [10]);
assert.equal(spikeSim.peakInstances, 3);

// 4. Verify reserved 40% discount across 720 hours & storage/transfer add-ons
const flatWorkload = {
  name: "Flat 70 rps",
  users: 10,
  trafficCurve: Array(24).fill(70),
  storageGb: 100, // ₹200
  dataOutGb: 50, // ₹250
  needsOsControl: false,
  dataOnCampus: false,
  preferredVmSize: "small" as const,
};
const flatEstimate = evaluateWorkload(flatWorkload);
const onDemand = flatEstimate.costComparison.find((o) => o.key === "iaas_on_demand")!;
const reserved = flatEstimate.costComparison.find((o) => o.key === "iaas_reserved")!;
const saas = flatEstimate.costComparison.find((o) => o.key === "saas")!;
const paas = flatEstimate.costComparison.find((o) => o.key === "paas")!;
const onPrem = flatEstimate.costComparison.find((o) => o.key === "on_premise")!;

assert.equal(onDemand.compute, 1 * 720 * 4); // ₹2,880
assert.equal(reserved.compute, 1 * 720 * 4 * 0.6); // ₹1,728
assert.equal(onDemand.storage, 200);
assert.equal(onDemand.transfer, 250);
assert.equal(paas.compute, 1 * 720 * 6); // ₹4,320
assert.equal(saas.compute, 10 * 150); // ₹1,500
assert.equal(onPrem.compute, Math.round((240000 / 36 + 3000) * 100) / 100);
assert.equal(flatEstimate.recommendation.serviceModel, "SaaS");
assert.equal(flatEstimate.recommendation.deploymentModel, "Public");

// 5. Verify Mixed plan is always <= pure On-Demand and <= pure Reserved
for (const tpl of WORKLOAD_TEMPLATES) {
  const est = evaluateWorkload(tpl.workload);
  const mix = calculateMixedPlan(tpl.workload.trafficCurve, est.selectedVmSize, 0);
  const vm = ABES_RATE_CARD.iaasVms[est.selectedVmSize];
  const pureOd =
    tpl.workload.trafficCurve.reduce(
      (s, rps) => s + calculateInstancesNeeded(rps, vm.capacityRps),
      0
    ) *
    30 *
    vm.pricePerHour;
  const pureRes =
    Math.max(
      ...tpl.workload.trafficCurve.map((rps) =>
        calculateInstancesNeeded(rps, vm.capacityRps)
      )
    ) *
    720 *
    vm.pricePerHour *
    0.6;
  assert.ok(mix.totalMonthlyCompute <= pureOd + 0.01);
  assert.ok(mix.totalMonthlyCompute <= pureRes + 0.01);
  assert.equal(est.elasticity.hourly.length, 24);
  assert.equal(est.breakEven.series.length, 60);
  console.log(
    `[OK] ${tpl.label.padEnd(22)} -> ${est.recommendation.serviceModel.padEnd(4)} + ${est.recommendation.deploymentModel.padEnd(9)} | Best: ${est.cheapestCloudOption.shortLabel} (₹${Math.round(est.cheapestCloudOption.total)}) | Waste: ${est.elasticity.overProvisioningWastePct}% | SLA breaches: ${est.elasticity.slaBreachCount} | BE: ${est.breakEven.cheapestCloudBreakEvenMonth ? "M" + est.breakEven.cheapestCloudBreakEvenMonth : ">60m"}`
  );
}

// 6. Verify dataOnCampus produces Private/Hybrid and needsOsControl forces IaaS
const erp = evaluateWorkload(WORKLOAD_TEMPLATES[0].workload);
assert.ok(
  erp.recommendation.deploymentModel === "Private" ||
    erp.recommendation.deploymentModel === "Hybrid"
);
const edtech = evaluateWorkload(WORKLOAD_TEMPLATES[2].workload);
assert.equal(edtech.recommendation.serviceModel, "IaaS");

console.log("\nALL CLOUDWISE ENGINE VERIFICATION CHECKS PASSED!");
