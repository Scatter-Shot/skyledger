"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookmarkPlus,
  Check,
  Copy,
  FileDown,
  GitCompareArrows,
  Loader2,
  ExternalLink,
  AlertCircle,
} from "lucide-react";
import { evaluateWorkload } from "@/lib/engine";
import { DEFAULT_TEMPLATE } from "@/lib/templates";
import { exportScenarioPdf } from "@/lib/pdfExport";
import type { WorkloadInput } from "@/lib/types";
import { WorkloadForm } from "./WorkloadForm";
import { RecommendationCard } from "./RecommendationCard";
import { CostComparisonChart } from "./CostComparisonChart";
import { ElasticityChart } from "./ElasticityChart";
import { MixedPlanCard } from "./MixedPlanCard";
import { BreakEvenChart } from "./BreakEvenChart";

interface EstimateDashboardProps {
  initialWorkload?: WorkloadInput;
  savedScenarioId?: string;
  savedTitle?: string;
  savedCreatedAt?: string;
}

export function EstimateDashboard({
  initialWorkload,
  savedScenarioId,
  savedTitle,
  savedCreatedAt,
}: EstimateDashboardProps) {
  const [workload, setWorkload] = useState<WorkloadInput>(
    initialWorkload ?? { ...DEFAULT_TEMPLATE.workload }
  );
  const [saveTitle, setSaveTitle] = useState(
    savedTitle ?? initialWorkload?.name ?? DEFAULT_TEMPLATE.workload.name
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedLink, setSavedLink] = useState<string | null>(
    savedScenarioId ? `/scenario/${savedScenarioId}` : null
  );
  const [copied, setCopied] = useState(false);

  const estimate = useMemo(() => evaluateWorkload(workload), [workload]);

  const handleSave = async () => {
    const titleToUse = saveTitle.trim() || workload.name.trim() || "Saved Scenario";
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: titleToUse,
          workload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(
          data.message || data.error || "Could not save scenario right now."
        );
        return;
      }
      setSavedLink(data.shareUrl);
    } catch {
      setSaveError("Network error while saving scenario. Check connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleCopyLink = async () => {
    if (!savedLink) return;
    const fullUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${savedLink}`
        : savedLink;
    await navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportPdf = () => {
    const fullUrl =
      savedLink && typeof window !== "undefined"
        ? `${window.location.origin}${savedLink}`
        : undefined;
    exportScenarioPdf(estimate, fullUrl);
  };

  return (
    <div className="space-y-6">
      {/* Header / Action bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          {savedScenarioId ? (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 mb-1.5">
              Saved Scenario · ID: <span className="font-mono">{savedScenarioId}</span>
              {savedCreatedAt && (
                <span className="font-normal text-emerald-700">
                  · {new Date(savedCreatedAt).toLocaleDateString("en-IN")}
                </span>
              )}
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800 mb-1.5">
              ABES Incubation Cell · Cloud Cost &amp; Elasticity Advisor
            </div>
          )}
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            {savedTitle ?? "Plan your startup workload on ABES Cloud"}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Get instant IaaS / PaaS / SaaS &amp; deployment recommendations, 30-day cost breakdowns, and 24-hour elasticity simulations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors shadow-xs"
          >
            <FileDown className="h-4 w-4 text-blue-700" />
            Export PDF Report
          </button>

          <Link
            href={
              savedScenarioId
                ? `/compare?left=${savedScenarioId}`
                : "/compare"
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors shadow-xs"
          >
            <GitCompareArrows className="h-4 w-4 text-indigo-700" />
            Compare Scenarios
          </Link>
        </div>
      </div>

      {/* Save scenario bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col md:flex-row md:items-center gap-3">
        <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <label className="text-xs font-semibold text-slate-700 whitespace-nowrap">
            Save to Cloud DB:
          </label>
          <input
            type="text"
            value={saveTitle}
            onChange={(e) => setSaveTitle(e.target.value)}
            placeholder="Scenario title (e.g. CampusBites Peak Q3)"
            maxLength={100}
            className="flex-1 rounded-lg border border-slate-300 bg-slate-50/60 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors shrink-0"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <BookmarkPlus className="h-3.5 w-3.5" />
            )}
            {savedScenarioId ? "Save as New Link" : "Save & Get Share URL"}
          </button>
        </div>

        {savedLink && (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs">
            <Link
              href={savedLink}
              className="font-mono font-semibold text-emerald-800 hover:underline flex items-center gap-1"
            >
              {savedLink}
              <ExternalLink className="h-3 w-3" />
            </Link>
            <button
              type="button"
              onClick={handleCopyLink}
              className="rounded bg-white border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 inline-flex items-center gap-1"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" /> Copy
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {saveError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Save failed: </span>
            {saveError}
          </div>
        </div>
      )}

      {/* Main Layout: Form left + Live Recommendation & Charts right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5 xl:sticky xl:top-20">
          <WorkloadForm
            workload={workload}
            onChange={(next) => {
              setWorkload(next);
              if (!savedScenarioId && next.name !== workload.name) {
                setSaveTitle(next.name);
              }
            }}
          />
        </div>

        <div className="xl:col-span-7 space-y-6">
          <RecommendationCard estimate={estimate} />
          <ElasticityChart estimate={estimate} />
          <CostComparisonChart estimate={estimate} />
          <MixedPlanCard mixedPlan={estimate.mixedPlan} />
          <BreakEvenChart breakEven={estimate.breakEven} />
        </div>
      </div>
    </div>
  );
}
