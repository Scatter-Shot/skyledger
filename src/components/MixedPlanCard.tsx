"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Sparkles } from "lucide-react";
import type { MixedPlanResult } from "@/lib/types";
import { formatINR } from "@/lib/format";

interface MixedPlanCardProps {
  mixedPlan: MixedPlanResult;
}

export function MixedPlanCard({ mixedPlan }: MixedPlanCardProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 ring-1 ring-inset ring-violet-200">
              <Sparkles className="h-3 w-3" />
              Bonus: Optimal Mixed Plan
            </span>
            <h2 className="text-base font-bold text-slate-900">
              Reserved Base + On-Demand Burst
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Automatically tested every mix from 0 to {mixedPlan.peakInstances} reserved{" "}
            {mixedPlan.vmLabel.replace("IaaS ", "")} instances (40% off × 720h) plus on-demand burst capacity.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="rounded-xl bg-violet-50 border border-violet-200 px-3 py-2 text-right">
            <div className="text-[11px] text-violet-700 font-medium">
              Optimal Split
            </div>
            <div className="text-sm font-bold text-violet-950">
              {mixedPlan.optimalReservedInstances} Reserved + up to{" "}
              {mixedPlan.maxOnDemandBurstInstances} On-Demand
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
          <div className="text-[11px] text-slate-500">Mixed Compute / mo</div>
          <div className="text-base font-bold text-slate-900">
            {formatINR(mixedPlan.totalMonthlyCompute)}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
          <div className="text-[11px] text-slate-500">Mixed Total (incl. add-ons)</div>
          <div className="text-base font-bold text-slate-900">
            {formatINR(mixedPlan.totalMonthlyWithAddons)}
          </div>
        </div>
        <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 p-3">
          <div className="text-[11px] text-emerald-700">Saved vs Pure On-Demand</div>
          <div className="text-base font-bold text-emerald-800">
            {formatINR(mixedPlan.savingsVsPureOnDemand)}/mo
          </div>
        </div>
        <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 p-3">
          <div className="text-[11px] text-emerald-700">Saved vs Pure Reserved</div>
          <div className="text-base font-bold text-emerald-800">
            {formatINR(mixedPlan.savingsVsPureReserved)}/mo
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={mixedPlan.hourlyMix}
              margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={2} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  borderRadius: "10px",
                  border: "1px solid #e2e8f0",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar
                dataKey="reserved"
                stackId="a"
                name="Reserved Base"
                fill="#4f46e5"
                radius={[0, 0, 0, 0]}
              />
              <Bar
                dataKey="onDemand"
                stackId="a"
                name="On-Demand Burst"
                fill="#f59e0b"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <div className="bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 border-b border-slate-200">
            Candidate Mix Search (Compute / mo)
          </div>
          <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 text-xs">
            {mixedPlan.candidates.map((c) => (
              <div
                key={c.reservedCount}
                className={`flex items-center justify-between px-3 py-2 ${
                  c.isOptimal
                    ? "bg-violet-50 font-semibold text-violet-900"
                    : "text-slate-600"
                }`}
              >
                <span>
                  {c.reservedCount} Res + ≤{mixedPlan.peakInstances - c.reservedCount} OD
                  {c.isOptimal && (
                    <span className="ml-1.5 rounded bg-violet-600 px-1.5 py-0.5 text-[10px] text-white">
                      BEST
                    </span>
                  )}
                </span>
                <span className="font-mono">{formatINR(c.monthlyCompute)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
