"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { EstimateResult } from "./types";

function inrAscii(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString("en-IN")}`;
}

/**
 * Bonus feature: Exports a clean multi-section scenario report PDF directly in the browser.
 * Note: Uses "Rs." prefix so standard jsPDF Helvetica renders currency glyphs cleanly everywhere.
 */
export function exportScenarioPdf(estimate: EstimateResult, scenarioUrl?: string): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const { workload, recommendation, costComparison, elasticity, mixedPlan, breakEven, parameters } =
    estimate;

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("CloudWise — Scenario Cost Report", 14, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `ABES Cloud (Simulated Fictional Rate Card) · Generated ${new Date().toLocaleString("en-IN")}`,
    14,
    21
  );
  if (scenarioUrl) {
    doc.text(`Shareable URL: ${scenarioUrl}`, 14, 27);
  }

  let y = 40;

  // Workload summary
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`1. Workload: ${workload.name}`, 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [30, 58, 138], fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    head: [["Parameter", "Value", "System Config", "Value"]],
    body: [
      [
        "Active Users",
        workload.users.toLocaleString("en-IN"),
        "Target Utilisation",
        `${Math.round(parameters.targetUtilisation * 100)}%`,
      ],
      [
        "Peak / Avg Traffic",
        `${estimate.trafficStats.peakRps} / ${estimate.trafficStats.avgRps} req/s`,
        "Minimum Instances",
        `${parameters.minInstances} / hour`,
      ],
      [
        "Storage / Data-Out",
        `${workload.storageGb} GB / ${workload.dataOutGb} GB`,
        "Scale-Up Delay",
        `${parameters.scaleUpDelayHours} hour`,
      ],
      [
        "OS Control / On-Campus",
        `${workload.needsOsControl ? "Yes" : "No"} / ${workload.dataOnCampus ? "Yes" : "No"}`,
        "Billing Window",
        `${parameters.daysPerMonth} days (${parameters.hoursPerMonth} hrs)`,
      ],
    ],
  });

  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  // Recommendation box
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(147, 197, 253);
  doc.roundedRect(14, y, 182, 30, 2, 2, "FD");
  doc.setTextColor(30, 58, 138);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    `2. Recommendation: ${recommendation.serviceModel}  |  ${recommendation.deploymentModel} Cloud`,
    18,
    y + 7
  );
  doc.setTextColor(30, 41, 59);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const serviceLines = doc.splitTextToSize(
    `Service (${recommendation.triggeredRules.find((r) => r.category === "service")?.id ?? ""}): ${recommendation.serviceReason}`,
    174
  );
  doc.text(serviceLines.slice(0, 2), 18, y + 13);
  const depLines = doc.splitTextToSize(
    `Deployment (${recommendation.triggeredRules.find((r) => r.category === "deployment")?.id ?? ""}): ${recommendation.deploymentReason}`,
    174
  );
  doc.text(depLines.slice(0, 2), 18, y + 21);

  y += 38;

  // Monthly cost comparison table
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("3. Monthly Cost Comparison (30-Day Month)", 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: "striped",
    headStyles: { fillColor: [15, 23, 42], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    head: [["Option", "Provisioning", "Compute", "Storage", "Transfer", "Total / mo"]],
    body: costComparison.map((o) => [
      `${o.shortLabel}${o.isCheapestCloud ? " (Best Cloud)" : ""}`,
      o.unitCountLabel,
      inrAscii(o.compute),
      inrAscii(o.storage),
      inrAscii(o.transfer),
      inrAscii(o.total),
    ]),
  });

  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  // Elasticity & Mixed plan summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("4. Elasticity Simulator & Optimal Mixed Plan", 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [6, 95, 70], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    head: [["Metric", "Elasticity Value", "Mixed Plan Metric", "Value"]],
    body: [
      [
        "Simulated Option",
        elasticity.optionLabel,
        "Optimal Base Reserved",
        `${mixedPlan.optimalReservedInstances} VMs (40% off)`,
      ],
      [
        "Peak Provisioned",
        `${elasticity.peakInstances} inst (${elasticity.peakInstanceHoursPerDay} h/d)`,
        "Max On-Demand Burst",
        `${mixedPlan.maxOnDemandBurstInstances} VMs`,
      ],
      [
        "Over-Provisioning Waste",
        `${elasticity.overProvisioningWastePct}%`,
        "Mixed Total / mo (incl. add-ons)",
        inrAscii(mixedPlan.totalMonthlyWithAddons),
      ],
      [
        "Money Saved by Scaling",
        `${inrAscii(elasticity.moneySavedPerMonth)} / mo`,
        "Savings vs Pure On-Demand",
        `${inrAscii(mixedPlan.savingsVsPureOnDemand)} / mo`,
      ],
      [
        "SLA Breach Hours",
        elasticity.slaBreachCount > 0
          ? `${elasticity.slaBreachCount} (${elasticity.slaBreachHours.map((h) => `${h}:00`).join(", ")})`
          : "0 hours",
        "On-Prem Break-Even",
        breakEven.cheapestCloudBreakEvenMonth
          ? `Month ${breakEven.cheapestCloudBreakEvenMonth} vs ${breakEven.cheapestCloudLabel}`
          : `> 60 months vs ${breakEven.cheapestCloudLabel}`,
      ],
    ],
  });

  // Page 2: 24-hour elasticity breakdown table
  doc.addPage();
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("5. Hourly Elasticity Schedule (00:00 – 23:00)", 14, 18);

  autoTable(doc, {
    startY: 22,
    theme: "striped",
    headStyles: { fillColor: [15, 23, 42], fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    head: [["Hour", "Traffic (req/s)", "Needed", "Serving", "Fixed Peak", "SLA Status", "Elastic Cost"]],
    body: elasticity.hourly.map((pt) => [
      pt.label,
      String(pt.rps),
      String(pt.desiredInstances),
      String(pt.servingInstances),
      String(pt.peakInstances),
      pt.slaBreach ? `BREACH (-${pt.shortfallInstances})` : "OK",
      inrAscii(pt.elasticCost),
    ]),
  });

  // Footer on all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `CloudWise · Fundamental Cloud Computing (25VA302) · ABES Engineering College · Page ${i} of ${pageCount}`,
      14,
      290
    );
  }

  const slug = workload.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  doc.save(`cloudwise-report-${slug || "scenario"}.pdf`);
}
