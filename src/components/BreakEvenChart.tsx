"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp } from "lucide-react";
import type { BreakEvenResult } from "@/lib/types";
import { formatINR } from "@/lib/format";

interface BreakEvenChartProps {
  breakEven: BreakEvenResult;
}

export function BreakEvenChart({ breakEven }: BreakEvenChartProps) {
  const milestones = [
    {
      label: "vs IaaS On-Demand",
      month: breakEven.breakEvenMonths.iaasOnDemand,
      color: "text-blue-700 bg-blue-50 border-blue-200",
    },
    {
      label: "vs IaaS Reserved",
      month: breakEven.breakEvenMonths.iaasReserved,
      color: "text-indigo-700 bg-indigo-50 border-indigo-200",
    },
    {
      label: "vs IaaS Mixed",
      month: breakEven.breakEvenMonths.iaasMixed,
      color: "text-violet-700 bg-violet-50 border-violet-200",
    },
    {
      label: "vs PaaS",
      month: breakEven.breakEvenMonths.paas,
      color: "text-emerald-700 bg-emerald-50 border-emerald-200",
    },
    {
      label: "vs SaaS",
      month: breakEven.breakEvenMonths.saas,
      color: "text-amber-700 bg-amber-50 border-amber-200",
    },
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
              <TrendingUp className="h-3 w-3" />
              Bonus: Break-Even Analysis
            </span>
            <h2 className="text-base font-bold text-slate-900">
              On-Premise vs Cloud (60-Month Cumulative Cost)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            On-premise requires {breakEven.serversNeeded} server
            {breakEven.serversNeeded > 1 ? "s" : ""} ({formatINR(breakEven.upfrontCapex)}{" "}
            upfront capex + {formatINR(breakEven.monthlyOngoingOnPrem)}/mo power, upkeep &amp; add-ons).
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-right shrink-0">
          <div className="text-[11px] text-slate-500">
            Break-even vs {breakEven.cheapestCloudLabel}
          </div>
          <div className="text-sm font-bold text-slate-900">
            {breakEven.cheapestCloudBreakEvenMonth
              ? `Month ${breakEven.cheapestCloudBreakEvenMonth} (${(
                  breakEven.cheapestCloudBreakEvenMonth / 12
                ).toFixed(1)} yrs)`
              : "Beyond 60 months (Cloud wins)"}
          </div>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={breakEven.series}
            margin={{ top: 10, right: 16, left: 6, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11 }}
              tickFormatter={(m) => `M${m}`}
              interval={5}
            />
            <YAxis
              tick={{ fontSize: 11 }}
              tickFormatter={(v) =>
                v >= 100000
                  ? `₹${(v / 100000).toFixed(1)}L`
                  : `₹${(v / 1000).toFixed(0)}k`
              }
            />
            <Tooltip
              formatter={(value) => formatINR(Number(value))}
              labelFormatter={(m) => `Month ${m}`}
              contentStyle={{
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
                fontSize: "12px",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <ReferenceLine
              x={36}
              stroke="#94a3b8"
              strokeDasharray="4 4"
              label={{
                value: "36m amort.",
                position: "insideTopRight",
                fill: "#64748b",
                fontSize: 10,
              }}
            />
            {breakEven.cheapestCloudBreakEvenMonth && (
              <ReferenceLine
                x={breakEven.cheapestCloudBreakEvenMonth}
                stroke="#dc2626"
                strokeDasharray="3 3"
                label={{
                  value: `BE: M${breakEven.cheapestCloudBreakEvenMonth}`,
                  position: "insideTopLeft",
                  fill: "#b91c1c",
                  fontSize: 10,
                }}
              />
            )}
            <Line
              type="monotone"
              dataKey="onPremise"
              name="On-Premise"
              stroke="#0f172a"
              strokeWidth={2.5}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="iaasOnDemand"
              name="IaaS On-Demand"
              stroke="#2563eb"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="iaasMixed"
              name="IaaS Mixed"
              stroke="#7c3aed"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="paas"
              name="PaaS"
              stroke="#059669"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="saas"
              name="SaaS"
              stroke="#d97706"
              strokeWidth={1.75}
              strokeDasharray="4 3"
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {milestones.map((m) => (
          <div
            key={m.label}
            className={`rounded-xl border px-3 py-2 text-xs ${m.color}`}
          >
            <div className="opacity-80 font-medium">{m.label}</div>
            <div className="font-bold mt-0.5">
              {m.month ? `Month ${m.month}` : "> 60 months"}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
