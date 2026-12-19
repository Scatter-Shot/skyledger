"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ExternalLink,
  FolderKanban,
  GitCompareArrows,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import type { SavedScenarioSummary } from "@/lib/types";
import { formatDateShort, formatINR } from "@/lib/format";

export default function ScenariosPage() {
  const [scenarios, setScenarios] = useState<SavedScenarioSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadScenarios = async () => {
    setLoading(true);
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
      setScenarios(data.scenarios ?? []);
    } catch {
      setError("Network error while fetching saved scenarios.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadScenarios();
  }, []);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/scenarios/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        setError(data.message || "Failed to delete scenario.");
        return;
      }
      setScenarios((prev) => prev.filter((s) => s.id !== id));
    } catch {
      setError("Network error while deleting scenario.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 flex items-center gap-2">
            <FolderKanban className="h-6 w-6 text-blue-700" />
            Saved Scenarios
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Stored persistently in cloud PostgreSQL. Every scenario has a shareable URL at{" "}
            <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs">
              /scenario/&#123;id&#125;
            </code>
            .
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/compare"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 shadow-xs"
          >
            <GitCompareArrows className="h-4 w-4 text-indigo-700" />
            Compare Two
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-xs"
          >
            <Plus className="h-4 w-4" />
            New Estimate
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>{error}</div>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-blue-700" />
          Loading scenarios from Postgres...
        </div>
      ) : scenarios.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
          <div className="text-base font-semibold text-slate-800">
            No saved scenarios yet
          </div>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Configure a workload on the Estimator page and click &ldquo;Save &amp; Get Share URL&rdquo; to persist it in the cloud database.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" /> Create First Scenario
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {scenarios.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-blue-300 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-slate-900 leading-snug">
                      {s.title}
                    </h2>
                    <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
                      /scenario/{s.id} · {formatDateShort(s.createdAt)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-800 border border-indigo-200">
                    {s.serviceModel}
                  </span>
                  <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 border border-sky-200">
                    {s.deploymentModel}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold border ${
                      s.slaBreachCount > 0
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}
                  >
                    {s.slaBreachCount} SLA breach{s.slaBreachCount === 1 ? "" : "es"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                  <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                    <div className="text-slate-500 text-[10px]">Best Cloud / mo</div>
                    <div className="font-bold font-mono text-slate-900">
                      {formatINR(s.cheapestMonthlyTotal)}
                    </div>
                    <div className="text-[10px] text-emerald-700">
                      {s.cheapestCloudLabel}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                    <div className="text-slate-500 text-[10px]">Scale</div>
                    <div className="font-semibold text-slate-800">
                      {s.users.toLocaleString("en-IN")} users
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Peak {s.peakRps} req/s
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <Link
                  href={`/scenario/${s.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                >
                  Open Share URL <ExternalLink className="h-3 w-3" />
                </Link>

                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/compare?left=${s.id}`}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Compare
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(s.id)}
                    disabled={deletingId === s.id}
                    aria-label={`Delete ${s.title}`}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                  >
                    {deletingId === s.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
