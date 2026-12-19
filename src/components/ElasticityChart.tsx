"use client";

import { useState } from "react";
import {
  ComposedChart,
  Line,
  Area,
  Bar,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceDot,
} from "recharts";
import { Activity, AlertTriangle, CheckCircle2 } from "lucide-react";
import type { EstimateResult } from "@/lib/types";
import { formatHour, formatINR } from "@/lib/format";

interface ElasticityChartProps {
  estimate: EstimateResult;
}

export function ElasticityChart({ estimate }: ElasticityChartProps) {
  const [mode, setMode] = useState<"iaas" | "paas">("iaas");
  const sim = mode === "iaas" ? estimate.elasticity : estimate.paasElasticity;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-700" />
            24-Hour Elasticity Simulator
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Target {Math.round(estimate.parameters.targetUtilisation * 100)}% utilisation ·
            Min {estimate.parameters.minInstances} instance ·{" "}
            {estimate.parameters.scaleUpDelayHours}h scale-up delay ·{" "}
            {sim.optionLabel} ({sim.effectiveCapacityRps} req/s effective/inst)
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 shrink-0">
          <button
            type="button"
            onClick={() => setMode("iaas")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "iaas"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {estimate.elasticity.optionLabel}
          </button>
          <button
            type="button"
            onClick={() => setMode("paas")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "paas"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            PaaS (150 req/s)
          </button>
        </div>
      </div>

      {/* KPI summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
          <div className="text-[11px] font-medium text-slate-500">
            Over-Provisioning Waste
          </div>
          <div className="text-xl font-bold text-amber-700 mt-0.5">
            {sim.overProvisioningWastePct}%
          </div>
          <div className="text-[11px] text-slate-500">
            {sim.elasticInstanceHoursPerDay} vs {sim.peakInstanceHoursPerDay} inst-hrs/day
          </div>
        </div>

        <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 p-3">
          <div className="text-[11px] font-medium text-emerald-700">
            Money Saved by Scaling
          </div>
          <div className="text-xl font-bold text-emerald-800 mt-0.5">
            {formatINR(sim.moneySavedPerMonth)}
            <span className="text-xs font-normal">/mo</span>
          </div>
          <div className="text-[11px] text-emerald-700/80">
            {formatINR(sim.moneySavedPerDay)} / day vs fixed peak
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
          <div className="text-[11px] font-medium text-slate-500">
            Fixed Peak Provisioning
          </div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">
            {sim.peakInstances}
            <span className="text-xs font-normal text-slate-500"> instances</span>
          </div>
          <div className="text-[11px] text-slate-500">
            Peak {sim.peakRps} req/s · Avg {sim.avgRps} req/s
          </div>
        </div>

        <div
          className={`rounded-xl border p-3 ${
            sim.slaBreachCount > 0
              ? "bg-rose-50 border-rose-200"
              : "bg-emerald-50 border-emerald-200"
          }`}
        >
          <div
            className={`text-[11px] font-medium ${
              sim.slaBreachCount > 0 ? "text-rose-700" : "text-emerald-700"
            }`}
          >
            SLA Breach Hours
          </div>
          <div
            className={`text-xl font-bold mt-0.5 ${
              sim.slaBreachCount > 0 ? "text-rose-700" : "text-emerald-800"
            }`}
          >
            {sim.slaBreachCount}
            <span className="text-xs font-normal"> hr{sim.slaBreachCount === 1 ? "" : "s"}</span>
          </div>
          <div
            className={`text-[11px] ${
              sim.slaBreachCount > 0 ? "text-rose-700/90" : "text-emerald-700/80"
            }`}
          >
            {sim.slaBreachCount > 0
              ? "Due to 1h scale-up delay"
              : "No lag-induced breaches"}
          </div>
        </div>
      </div>

      {/* Main Chart */}
      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={sim.hourly}
            margin={{ top: 12, right: 16, left: -10, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={1} />
            <YAxis
              yAxisId="inst"
              allowDecimals={false}
              tick={{ fontSize: 11 }}
              label={{
                value: "Instances",
                angle: -90,
                position: "insideLeft",
                offset: 18,
                style: { fontSize: 11, fill: "#64748b" },
              }}
            />
            <YAxis
              yAxisId="rps"
              orientation="right"
              tick={{ fontSize: 10, fill: "#94a3b8" }}
              hide
            />
            <Tooltip
              contentStyle={{
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
                fontSize: "12px",
              }}
              formatter={(value, name) => {
                if (name === "Traffic (req/s)") return [`${value} req/s`, name];
                return [value, name];
              }}
              labelFormatter={(label, payload) => {
                const pt = payload?.[0]?.payload;
                return pt?.slaBreach
                  ? `${label} — SLA BREACH (-${pt.shortfallInstances} inst)`
                  : String(label);
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Area
              yAxisId="rps"
              type="monotone"
              dataKey="rps"
              name="Traffic (req/s)"
              fill="#dbeafe"
              stroke="#93c5fd"
              fillOpacity={0.35}
            />
            <Bar
              yAxisId="inst"
              dataKey="desiredInstances"
              name="Instances Needed"
              fill="#1d4ed8"
              radius={[3, 3, 0, 0]}
              barSize={16}
            />
            <Line
              yAxisId="inst"
              type="stepAfter"
              dataKey="servingInstances"
              name="Serving (with 1h lag)"
              stroke="#e11d48"
              strokeWidth={2}
              dot={false}
            />
            <Line
              yAxisId="inst"
              type="monotone"
              dataKey="peakInstances"
              name="Fixed Peak Provisioned"
              stroke="#d97706"
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={false}
            />
            {sim.hourly
              .filter((p) => p.slaBreach)
              .map((p) => (
                <ReferenceDot
                  key={p.hour}
                  yAxisId="inst"
                  x={p.label}
                  y={p.desiredInstances}
                  r={5}
                  fill="#e11d48"
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* SLA Breach Hours Callout */}
      {sim.slaBreachCount > 0 ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-rose-800 mb-2">
            <AlertTriangle className="h-4 w-4" />
            SLA Breach Hours Caused by {estimate.parameters.scaleUpDelayHours}-Hour Scale-Up Delay
          </div>
          <div className="flex flex-wrap gap-2">
            {sim.hourly
              .filter((p) => p.slaBreach)
              .map((p) => (
                <div
                  key={p.hour}
                  className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs text-rose-900"
                >
                  <span className="font-mono font-bold">{formatHour(p.hour)}</span>{" "}
                  <span className="text-slate-600">
                    ({p.rps} req/s · needed {p.desiredInstances}, serving{" "}
                    {p.servingInstances})
                  </span>
                </div>
              ))}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 flex items-center gap-2 text-xs text-emerald-800 font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Zero SLA breach hours! Traffic ramps smoothly enough that the 1-hour scale-up delay never leaves you under-provisioned.
        </div>
      )}
    </section>
  );
}
