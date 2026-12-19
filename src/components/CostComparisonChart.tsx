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
import { IndianRupee, Trophy } from "lucide-react";
import type { EstimateResult } from "@/lib/types";
import { formatINR } from "@/lib/format";

interface CostComparisonChartProps {
  estimate: EstimateResult;
}

export function CostComparisonChart({ estimate }: CostComparisonChartProps) {
  const { costComparison, vmComparisons } = estimate;

  const chartData = costComparison.map((item) => ({
    name: item.shortLabel,
    Compute: Math.round(item.compute),
    Storage: Math.round(item.storage),
    Transfer: Math.round(item.transfer),
    total: Math.round(item.total),
  }));

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-blue-700" />
            Monthly Cost Comparison (30-Day Month)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Compute, Storage (₹2/GB-mo), and Data Transfer Out (₹5/GB) shown separately across all ABES Cloud options.
          </p>
        </div>
        <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
          720 hours / month · Simulated INR
        </span>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis
              tick={{ fontSize: 11 }}
              tickFormatter={(v) =>
                v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`
              }
            />
            <Tooltip
              formatter={(value) => formatINR(Number(value))}
              contentStyle={{
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
                fontSize: "12px",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Bar dataKey="Compute" stackId="cost" fill="#1d4ed8" />
            <Bar dataKey="Storage" stackId="cost" fill="#0d9488" />
            <Bar
              dataKey="Transfer"
              stackId="cost"
              fill="#f59e0b"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Cost breakdown table */}
      <div className="overflow-x-auto table-scroll rounded-xl border border-slate-200">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3.5">Option</th>
              <th className="py-2.5 px-3">Sizing</th>
              <th className="py-2.5 px-3 text-right">Compute</th>
              <th className="py-2.5 px-3 text-right">Storage</th>
              <th className="py-2.5 px-3 text-right">Transfer</th>
              <th className="py-2.5 px-3.5 text-right">Monthly Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {costComparison.map((item) => (
              <tr
                key={item.key}
                className={
                  item.isCheapestCloud
                    ? "bg-emerald-50/70"
                    : "hover:bg-slate-50/80"
                }
              >
                <td className="py-2.5 px-3.5">
                  <div className="flex items-center gap-2 font-medium text-slate-900">
                    <span>{item.label}</span>
                    {item.isCheapestCloud && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <Trophy className="h-2.5 w-2.5" />
                        Best Cloud
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">{item.notes}</div>
                </td>
                <td className="py-2.5 px-3 text-xs font-mono text-slate-600 whitespace-nowrap">
                  {item.unitCountLabel}
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-slate-800 whitespace-nowrap">
                  {formatINR(item.compute)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                  {formatINR(item.storage)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                  {formatINR(item.transfer)}
                </td>
                <td className="py-2.5 px-3.5 text-right font-mono font-bold text-slate-950 whitespace-nowrap">
                  {formatINR(item.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* IaaS VM size comparison helper */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
          IaaS VM Size Breakdown (Compute Only / mo)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {vmComparisons.map((vm) => (
            <div
              key={vm.vmSize}
              className={`rounded-xl border p-3.5 text-xs ${
                vm.isBestOnDemand
                  ? "border-blue-300 bg-blue-50/40"
                  : "border-slate-200 bg-slate-50/50"
              }`}
            >
              <div className="flex items-center justify-between font-semibold text-slate-900 mb-1">
                <span>{vm.label.replace("IaaS ", "")}</span>
                {vm.isBestOnDemand && (
                  <span className="rounded bg-blue-700 px-1.5 py-0.5 text-[10px] text-white">
                    Optimal
                  </span>
                )}
              </div>
              <div className="text-slate-500 mb-2">
                ₹{vm.pricePerHour}/hr · {vm.capacityRps} req/s raw ({vm.effectiveCapacityRps} @ 70%) · Peak {vm.peakInstances} VM{vm.peakInstances > 1 ? "s" : ""}
              </div>
              <div className="space-y-1 font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-600">On-Demand:</span>
                  <span className="font-semibold text-slate-900">
                    {formatINR(vm.onDemandMonthlyCompute)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Reserved:</span>
                  <span className="font-semibold text-slate-900">
                    {formatINR(vm.reservedMonthlyCompute)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Mixed ({vm.optimalReservedCount}R):</span>
                  <span className="font-semibold text-violet-800">
                    {formatINR(vm.mixedMonthlyCompute)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
