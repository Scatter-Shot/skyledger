"use client";

import { useState } from "react";
import {
  Sparkles,
  Server,
  HardDrive,
  ArrowUpRight,
  Users,
  Shield,
  Terminal,
  Loader2,
  BarChart3,
} from "lucide-react";
import { WORKLOAD_TEMPLATES } from "@/lib/templates";
import type { VmSelection, WorkloadInput } from "@/lib/types";
import { formatHour } from "@/lib/format";

interface WorkloadFormProps {
  workload: WorkloadInput;
  onChange: (next: WorkloadInput) => void;
}

export function WorkloadForm({ workload, onChange }: WorkloadFormProps) {
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [showCurveEditor, setShowCurveEditor] = useState(true);

  const maxRps = Math.max(...workload.trafficCurve, 1);

  const updateField = <K extends keyof WorkloadInput>(
    key: K,
    value: WorkloadInput[K]
  ) => {
    onChange({ ...workload, [key]: value });
  };

  const updateHourRps = (hour: number, raw: string) => {
    const val = Math.max(0, Math.min(100000, Number(raw) || 0));
    const nextCurve = [...workload.trafficCurve];
    nextCurve[hour] = val;
    onChange({ ...workload, trafficCurve: nextCurve, templateId: undefined });
  };

  const applyScale = (factor: number) => {
    const nextCurve = workload.trafficCurve.map((v) =>
      Math.max(0, Math.round(v * factor))
    );
    onChange({ ...workload, trafficCurve: nextCurve, templateId: undefined });
  };

  const handleAiFill = async () => {
    if (aiPrompt.trim().length < 8) {
      setAiNotice({
        type: "error",
        text: "Describe your app in at least a few words (e.g., 'Food delivery app for 1500 students peaking at 400 req/s with 300 GB storage').",
      });
      return;
    }

    setAiLoading(true);
    setAiNotice(null);
    try {
      const res = await fetch("/api/parse-workload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiNotice({
          type: "error",
          text: data.message || data.error || "Could not parse description.",
        });
        return;
      }
      onChange(data.workload);
      setAiNotice({
        type: "success",
        text: data.summary,
      });
    } catch {
      setAiNotice({
        type: "error",
        text: "Network error while parsing description. Please try again.",
      });
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
      {/* Optional AI Plain-English Autofill */}
      <div className="rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 to-blue-50/50 p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            AI Bonus: Describe in Plain English
          </span>
          <span className="text-[10px] font-medium text-indigo-600 uppercase tracking-wide">
            Auto-fills form
          </span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAiFill();
              }
            }}
            placeholder="e.g. College ERP for 900 students, 220 req/s peak, 400 GB storage, data on campus"
            className="flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          <button
            type="button"
            onClick={handleAiFill}
            disabled={aiLoading}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 transition-colors shrink-0"
          >
            {aiLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Fill Form
          </button>
        </div>
        {aiNotice && (
          <p
            className={`text-[11px] leading-snug ${
              aiNotice.type === "success" ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {aiNotice.text}
          </p>
        )}
      </div>

      {/* Templates */}
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
          Start from a Workload Template
        </div>
        <div className="flex flex-wrap gap-1.5">
          {WORKLOAD_TEMPLATES.map((tpl) => {
            const active = workload.templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                title={tpl.tagline}
                onClick={() => onChange({ ...tpl.workload })}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:border-slate-300"
                }`}
              >
                {tpl.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Workload Name */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Workload Name
        </label>
        <input
          type="text"
          value={workload.name}
          onChange={(e) => updateField("name", e.target.value)}
          maxLength={80}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
        />
      </div>

      {/* Numeric parameters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
            <Users className="h-3.5 w-3.5 text-slate-500" />
            Users
          </label>
          <input
            type="number"
            min={1}
            max={10000000}
            value={workload.users}
            onChange={(e) =>
              updateField("users", Math.max(1, Number(e.target.value) || 1))
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          <span className="text-[10px] text-slate-400">SaaS: ₹150/user/mo</span>
        </div>

        <div>
          <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
            <HardDrive className="h-3.5 w-3.5 text-slate-500" />
            Storage (GB)
          </label>
          <input
            type="number"
            min={0}
            max={1000000}
            value={workload.storageGb}
            onChange={(e) =>
              updateField("storageGb", Math.max(0, Number(e.target.value) || 0))
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          <span className="text-[10px] text-slate-400">₹2 / GB-month</span>
        </div>

        <div>
          <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 mb-1">
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-500" />
            Data-Out (GB)
          </label>
          <input
            type="number"
            min={0}
            max={1000000}
            value={workload.dataOutGb}
            onChange={(e) =>
              updateField("dataOutGb", Math.max(0, Number(e.target.value) || 0))
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          <span className="text-[10px] text-slate-400">₹5 / GB egress</span>
        </div>
      </div>

      {/* Constraints & VM Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label
          className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
            workload.needsOsControl
              ? "border-indigo-400 bg-indigo-50/70"
              : "border-slate-200 bg-slate-50/60 hover:bg-slate-50"
          }`}
        >
          <input
            type="checkbox"
            checked={workload.needsOsControl}
            onChange={(e) => updateField("needsOsControl", e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <div className="text-xs">
            <div className="font-semibold text-slate-900 flex items-center gap-1">
              <Terminal className="h-3.5 w-3.5 text-indigo-600" />
              OS-level control needed
            </div>
            <div className="text-slate-500 mt-0.5">
              Root SSH, custom kernel, bespoke runtimes
            </div>
          </div>
        </label>

        <label
          className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
            workload.dataOnCampus
              ? "border-violet-400 bg-violet-50/70"
              : "border-slate-200 bg-slate-50/60 hover:bg-slate-50"
          }`}
        >
          <input
            type="checkbox"
            checked={workload.dataOnCampus}
            onChange={(e) => updateField("dataOnCampus", e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
          />
          <div className="text-xs">
            <div className="font-semibold text-slate-900 flex items-center gap-1">
              <Shield className="h-3.5 w-3.5 text-violet-600" />
              Data must stay on campus
            </div>
            <div className="text-slate-500 mt-0.5">
              Drives Private or Hybrid deployment
            </div>
          </div>
        </label>
      </div>

      {/* Preferred IaaS VM size */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Server className="h-3.5 w-3.5 text-blue-700" />
          IaaS VM Size Override
        </div>
        <select
          value={workload.preferredVmSize ?? "auto"}
          onChange={(e) =>
            updateField("preferredVmSize", e.target.value as VmSelection)
          }
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="auto">Auto (Cheapest VM per plan)</option>
          <option value="small">VM Small (₹4/hr · 100 req/s)</option>
          <option value="medium">VM Medium (₹8/hr · 200 req/s)</option>
          <option value="large">VM Large (₹16/hr · 400 req/s)</option>
        </select>
      </div>

      {/* 24-hour Traffic Curve Editor */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowCurveEditor((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-800 hover:text-blue-700"
          >
            <BarChart3 className="h-4 w-4 text-blue-700" />
            24-Hour Traffic Curve (req/s) — {showCurveEditor ? "Hide" : "Edit"}
          </button>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500">Quick scale:</span>
            {[
              { label: "0.5×", factor: 0.5 },
              { label: "1.5×", factor: 1.5 },
              { label: "2×", factor: 2 },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => applyScale(btn.factor)}
                className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Visual mini bar preview */}
        <div className="flex items-end gap-0.5 h-16 rounded-xl border border-slate-200 bg-slate-50 p-2">
          {workload.trafficCurve.map((rps, hour) => {
            const heightPct = Math.max(4, Math.round((rps / maxRps) * 100));
            return (
              <div
                key={hour}
                title={`${formatHour(hour)}: ${rps} req/s`}
                className="flex-1 flex flex-col justify-end h-full group"
              >
                <div
                  className="w-full rounded-t-sm bg-blue-500 group-hover:bg-blue-700 transition-all"
                  style={{ height: `${heightPct}%` }}
                />
              </div>
            );
          })}
        </div>

        {showCurveEditor && (
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
            {workload.trafficCurve.map((rps, hour) => (
              <div key={hour} className="flex flex-col gap-0.5">
                <label className="text-[10px] font-mono text-slate-500">
                  {formatHour(hour)}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={rps}
                  onChange={(e) => updateHourRps(hour, e.target.value)}
                  className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-mono text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
