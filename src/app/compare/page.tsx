"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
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
import { AlertCircle, GitCompareArrows, Loader2 } from "lucide-react";
import type { SavedScenario, SavedScenarioSummary } from "@/lib/types";
import { formatINR } from "@/lib/format";

function CompareContent() {
  const searchParams = useSearchParams();
  const initialLeft = searchParams.get("left") ?? "";
  const initialRight = searchParams.get("right") ?? "";

  const [list, setList] = useState<SavedScenarioSummary[]>([]);
  const [leftId, setLeftId] = useState(initialLeft);
  const [rightId, setRightId] = useState(initialRight);
  const [leftData, setLeftData] = useState<SavedScenario | null>(null);
  const [rightData, setRightData] = useState<SavedScenario | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingPair, setLoadingPair] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoadingList(true);
      setError(null);
      try {
        const res = await fetch("/api/scenarios", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setError(
            data.message || data.error || "Could not load saved scenarios."
          );
          return;
        }
        const items: SavedScenarioSummary[] = data.scenarios ?? [];
        setList(items);
        if (!initialLeft && items[0]) setLeftId(items[0].id);
        if (!initialRight && items[1]) setRightId(items[1].id);
        else if (!initialRight && initialLeft && items.length >= 2) {
          const other = items.find((i) => i.id !== initialLeft);
          if (other) setRightId(other.id);
        }
      } catch {
        setError("Network error while loading saved scenarios.");
      } finally {
        setLoadingList(false);
      }
    };
    load();
  }, [initialLeft, initialRight]);

  useEffect(() => {
    const fetchPair = async () => {
      if (!leftId && !rightId) return;
      setLoadingPair(true);
      try {
        const [lRes, rRes] = await Promise.all([
          leftId ? fetch(`/api/scenarios/${leftId}`, { cache: "no-store" }) : Promise.resolve(null),
          rightId ? fetch(`/api/scenarios/${rightId}`, { cache: "no-store" }) : Promise.resolve(null),
        ]);
        if (lRes && lRes.ok) {
          const lJson = await lRes.json();
          setLeftData(lJson.scenario ?? null);
        } else {
          setLeftData(null);
        }
        if (rRes && rRes.ok) {
          const rJson = await rRes.json();
          setRightData(rJson.scenario ?? null);
        } else {
          setRightData(null);
        }
      } catch {
        setError("Failed to fetch scenario details.");
      } finally {
        setLoadingPair(false);
      }
    };
    fetchPair();
  }, [leftId, rightId]);

  const chartData =
    leftData && rightData
      ? leftData.estimate.costComparison.map((item) => {
          const other = rightData.estimate.costComparison.find(
            (o) => o.key === item.key
          );
          return {
            option: item.shortLabel,
            [leftData.title]: Math.round(item.total),
            [rightData.title]: Math.round(other?.total ?? 0),
          };
        })
      : [];

  const diffRows =
    leftData && rightData
      ? [
          {
            label: "Recommended Service Model",
            a: leftData.estimate.recommendation.serviceModel,
            b: rightData.estimate.recommendation.serviceModel,
          },
          {
            label: "Recommended Deployment Model",
            a: leftData.estimate.recommendation.deploymentModel,
            b: rightData.estimate.recommendation.deploymentModel,
          },
          {
            label: "Active Users",
            a: leftData.workload.users.toLocaleString("en-IN"),
            b: rightData.workload.users.toLocaleString("en-IN"),
          },
          {
            label: "Peak / Avg Traffic (req/s)",
            a: `${leftData.estimate.trafficStats.peakRps} / ${leftData.estimate.trafficStats.avgRps}`,
            b: `${rightData.estimate.trafficStats.peakRps} / ${rightData.estimate.trafficStats.avgRps}`,
          },
          {
            label: "Storage / Data-Out (GB)",
            a: `${leftData.workload.storageGb} / ${leftData.workload.dataOutGb}`,
            b: `${rightData.workload.storageGb} / ${rightData.workload.dataOutGb}`,
          },
          {
            label: "OS Control / Data on Campus",
            a: `${leftData.workload.needsOsControl ? "Yes" : "No"} / ${leftData.workload.dataOnCampus ? "Yes" : "No"}`,
            b: `${rightData.workload.needsOsControl ? "Yes" : "No"} / ${rightData.workload.dataOnCampus ? "Yes" : "No"}`,
          },
          {
            label: "Cheapest Cloud Monthly Total",
            a: `${formatINR(leftData.estimate.cheapestCloudOption.total)} (${leftData.estimate.cheapestCloudOption.shortLabel})`,
            b: `${formatINR(rightData.estimate.cheapestCloudOption.total)} (${rightData.estimate.cheapestCloudOption.shortLabel})`,
            highlight: true,
          },
          {
            label: "Optimal Mixed Plan / mo",
            a: formatINR(leftData.estimate.mixedPlan.totalMonthlyWithAddons),
            b: formatINR(rightData.estimate.mixedPlan.totalMonthlyWithAddons),
          },
          {
            label: "Over-Provisioning Waste (%)",
            a: `${leftData.estimate.elasticity.overProvisioningWastePct}%`,
            b: `${rightData.estimate.elasticity.overProvisioningWastePct}%`,
          },
          {
            label: "Money Saved by Scaling / mo",
            a: formatINR(leftData.estimate.elasticity.moneySavedPerMonth),
            b: formatINR(rightData.estimate.elasticity.moneySavedPerMonth),
          },
          {
            label: "SLA Breach Hours (1h lag)",
            a: `${leftData.estimate.elasticity.slaBreachCount} hrs`,
            b: `${rightData.estimate.elasticity.slaBreachCount} hrs`,
          },
          {
            label: "On-Prem Break-Even Month",
            a: leftData.estimate.breakEven.cheapestCloudBreakEvenMonth
              ? `Month ${leftData.estimate.breakEven.cheapestCloudBreakEvenMonth}`
              : "> 60 months",
            b: rightData.estimate.breakEven.cheapestCloudBreakEvenMonth
              ? `Month ${rightData.estimate.breakEven.cheapestCloudBreakEvenMonth}`
              : "> 60 months",
          },
        ]
      : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 flex items-center gap-2">
          <GitCompareArrows className="h-6 w-6 text-indigo-700" />
          Side-by-Side Scenario Comparison
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Pick any two saved scenarios from PostgreSQL to compare architecture recommendations, monthly costs, elasticity waste, and break-even timelines.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loadingList ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-blue-700" />
          Loading saved scenarios...
        </div>
      ) : list.length < 2 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
          <div className="text-base font-semibold text-slate-800">
            Save at least 2 scenarios to compare
          </div>
          <p className="text-sm text-slate-500">
            You currently have {list.length} saved scenario{list.length === 1 ? "" : "s"}.
          </p>
          <Link
            href="/"
            className="inline-flex items-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Go to Estimator
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-blue-700 mb-1.5">
                Scenario A
              </label>
              <select
                value={leftId}
                onChange={(e) => setLeftId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                <option value="">Select Scenario A...</option>
                {list.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.serviceModel} · {formatINR(s.cheapestMonthlyTotal)}/mo)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-emerald-700 mb-1.5">
                Scenario B
              </label>
              <select
                value={rightId}
                onChange={(e) => setRightId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
              >
                <option value="">Select Scenario B...</option>
                {list.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.serviceModel} · {formatINR(s.cheapestMonthlyTotal)}/mo)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loadingPair ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin inline mr-2 text-blue-700" />
              Loading comparison...
            </div>
          ) : leftData && rightData ? (
            <div className="space-y-6">
              {/* Cost difference highlight banner */}
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
                <div>
                  <span className="font-bold text-indigo-950">Cheapest Cloud Delta: </span>
                  <span className="text-indigo-900">
                    {leftData.estimate.cheapestCloudOption.total <=
                    rightData.estimate.cheapestCloudOption.total ? (
                      <>
                        <strong>{leftData.title}</strong> is{" "}
                        <strong className="text-emerald-700">
                          {formatINR(
                            rightData.estimate.cheapestCloudOption.total -
                              leftData.estimate.cheapestCloudOption.total
                          )}
                          /mo cheaper
                        </strong>{" "}
                        than <strong>{rightData.title}</strong>.
                      </>
                    ) : (
                      <>
                        <strong>{rightData.title}</strong> is{" "}
                        <strong className="text-emerald-700">
                          {formatINR(
                            leftData.estimate.cheapestCloudOption.total -
                              rightData.estimate.cheapestCloudOption.total
                          )}
                          /mo cheaper
                        </strong>{" "}
                        than <strong>{leftData.title}</strong>.
                      </>
                    )}
                  </span>
                </div>
                <div className="flex gap-2 text-xs">
                  <Link
                    href={`/scenario/${leftData.id}`}
                    className="font-semibold text-blue-700 hover:underline"
                  >
                    Open A
                  </Link>
                  <span className="text-slate-300">|</span>
                  <Link
                    href={`/scenario/${rightData.id}`}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    Open B
                  </Link>
                </div>
              </div>

              {/* Grouped bar chart */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <h2 className="text-base font-bold text-slate-900 mb-4">
                  Monthly Total Cost by Option (INR)
                </h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="option" tick={{ fontSize: 11 }} />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        tickFormatter={(v) =>
                          v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`
                        }
                      />
                      <Tooltip formatter={(value) => formatINR(Number(value))} />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey={leftData.title} fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey={rightData.title} fill="#059669" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Side-by-side table */}
              <div className="overflow-x-auto table-scroll rounded-2xl border border-slate-200 bg-white shadow-xs">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="py-3 px-4">Metric</th>
                      <th className="py-3 px-4 text-blue-800">{leftData.title}</th>
                      <th className="py-3 px-4 text-emerald-800">{rightData.title}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {diffRows.map((row) => (
                      <tr
                        key={row.label}
                        className={row.highlight ? "bg-emerald-50/60 font-semibold" : ""}
                      >
                        <td className="py-2.5 px-4 text-slate-600">{row.label}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-900">{row.a}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-900">{row.b}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading comparator...
        </div>
      }
    >
      <CompareContent />
    </Suspense>
  );
}
