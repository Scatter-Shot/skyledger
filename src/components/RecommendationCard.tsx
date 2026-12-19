"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, CloudCog, Globe2, ShieldCheck } from "lucide-react";
import type { EstimateResult } from "@/lib/types";
import { formatINR } from "@/lib/format";

interface RecommendationCardProps {
  estimate: EstimateResult;
}

const SERVICE_BADGE: Record<string, string> = {
  IaaS: "bg-indigo-100 text-indigo-800 border-indigo-200",
  PaaS: "bg-emerald-100 text-emerald-800 border-emerald-200",
  SaaS: "bg-amber-100 text-amber-800 border-amber-200",
};

const DEPLOYMENT_BADGE: Record<string, string> = {
  Public: "bg-sky-100 text-sky-800 border-sky-200",
  Private: "bg-slate-200 text-slate-800 border-slate-300",
  Hybrid: "bg-violet-100 text-violet-800 border-violet-200",
  Community: "bg-teal-100 text-teal-800 border-teal-200",
};

export function RecommendationCard({ estimate }: RecommendationCardProps) {
  const { recommendation, cheapestCloudOption, elasticity } = estimate;
  const serviceRule = recommendation.triggeredRules.find(
    (r) => r.category === "service"
  );
  const deploymentRule = recommendation.triggeredRules.find(
    (r) => r.category === "deployment"
  );

  return (
    <section className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-white via-blue-50/40 to-indigo-50/40 p-5 sm:p-6 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-700 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Recommended Architecture
            </span>
            <Link
              href="/how-we-decide"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 hover:underline"
            >
              How we decide <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-sm font-bold ${
                SERVICE_BADGE[recommendation.serviceModel]
              }`}
            >
              <CloudCog className="h-4 w-4" />
              {recommendation.serviceModel}
            </span>
            <span className="text-slate-300 font-light">+</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-sm font-bold ${
                DEPLOYMENT_BADGE[recommendation.deploymentModel]
              }`}
            >
              <Globe2 className="h-4 w-4" />
              {recommendation.deploymentModel} Cloud
            </span>
          </div>
        </div>

        {/* Highlight KPI chips */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 shrink-0">
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">
              Cheapest Cloud
            </div>
            <div className="text-lg font-bold text-slate-900">
              {formatINR(cheapestCloudOption.total)}
              <span className="text-xs font-normal text-slate-500">/mo</span>
            </div>
            <div className="text-[11px] font-medium text-emerald-700">
              {cheapestCloudOption.shortLabel}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">
              Elastic Savings
            </div>
            <div className="text-lg font-bold text-emerald-700">
              {formatINR(elasticity.moneySavedPerMonth)}
              <span className="text-xs font-normal text-slate-500">/mo</span>
            </div>
            <div className="text-[11px] text-slate-500">
              {elasticity.overProvisioningWastePct}% peak waste avoided
            </div>
          </div>

          <div className="col-span-2 sm:col-span-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">
              SLA Breach Hours
            </div>
            <div
              className={`text-lg font-bold ${
                elasticity.slaBreachCount > 0
                  ? "text-rose-600"
                  : "text-emerald-700"
              }`}
            >
              {elasticity.slaBreachCount}
              <span className="text-xs font-normal text-slate-500"> / 24 hrs</span>
            </div>
            <div className="text-[11px] text-slate-500">
              1h scale-up lag
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3.5">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Service Model Rationale
            </span>
            {serviceRule && (
              <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                {serviceRule.id}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">
            {recommendation.serviceReason}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3.5">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Deployment Model Rationale
            </span>
            {deploymentRule && (
              <span className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-sky-700 ring-1 ring-inset ring-sky-200">
                {deploymentRule.id}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">
            {recommendation.deploymentReason}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-600">
        <ShieldCheck className="h-3.5 w-3.5 text-blue-600 shrink-0" />
        <span>{recommendation.confidenceNote}</span>
      </div>
    </section>
  );
}
