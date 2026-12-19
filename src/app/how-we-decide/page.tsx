import Link from "next/link";
import { ArrowLeft, Code2, Cpu, IndianRupee, Scale } from "lucide-react";
import {
  ABES_RATE_CARD,
  SYSTEM_PARAMETERS,
  getEffectiveCapacityRps,
  getOnPremMonthlyPerServer,
} from "@/config/cloudConfig";
import { DEPLOYMENT_RULES, SERVICE_RULES } from "@/lib/rules";
import { formatINR } from "@/lib/format";

export default function HowWeDecidePage() {
  const vmList = Object.values(ABES_RATE_CARD.iaasVms);

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 flex items-center gap-2.5">
            <Scale className="h-7 w-7 text-blue-700" />
            How We Decide
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Every recommendation rule, formula, system parameter, and ABES Cloud price used by SkyLedger — read directly from{" "}
            <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs">
              src/config/cloudConfig.ts
            </code>{" "}
            and{" "}
            <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs">
              src/lib/rules.ts
            </code>
            .
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 shrink-0"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Estimator
        </Link>
      </div>

      {/* System Parameters */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Cpu className="h-5 w-5 text-indigo-700" />
          System Parameters (Single Config File)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="text-xs font-medium text-slate-500">Target Utilisation</div>
            <div className="text-2xl font-bold text-slate-950 mt-1">
              {Math.round(SYSTEM_PARAMETERS.targetUtilisation * 100)}%
            </div>
            <div className="text-[11px] text-slate-500">per instance</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="text-xs font-medium text-slate-500">Minimum Instances</div>
            <div className="text-2xl font-bold text-slate-950 mt-1">
              {SYSTEM_PARAMETERS.minInstances}
            </div>
            <div className="text-[11px] text-slate-500">at every hour of the day</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="text-xs font-medium text-slate-500">Scale-Up Delay</div>
            <div className="text-2xl font-bold text-slate-950 mt-1">
              {SYSTEM_PARAMETERS.scaleUpDelayHours} hour
            </div>
            <div className="text-[11px] text-slate-500">
              new instance serves from next hour
            </div>
          </div>
        </div>
        <div className="rounded-xl bg-blue-50 border border-blue-200 p-4 text-sm text-blue-950 font-mono">
          instances(hour) = max({SYSTEM_PARAMETERS.minInstances}, ceil(req/s ÷ (instance_capacity × {SYSTEM_PARAMETERS.targetUtilisation})))
        </div>
      </section>

      {/* Deployment Model Rules */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          1. Deployment Model Rules (evaluated top to bottom)
        </h2>
        <div className="space-y-3">
          {DEPLOYMENT_RULES.map((rule) => (
            <div
              key={rule.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col md:flex-row md:items-start gap-4"
            >
              <div className="flex items-center gap-2 shrink-0 md:w-44">
                <span className="rounded-lg bg-sky-100 border border-sky-200 px-2 py-1 font-mono text-xs font-bold text-sky-900">
                  {rule.id}
                </span>
                <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                  {rule.outcome}
                </span>
              </div>
              <div className="space-y-1 text-sm">
                <div className="font-bold text-slate-900">{rule.title}</div>
                <div className="text-slate-700">
                  <span className="font-semibold text-slate-900">IF:</span>{" "}
                  {rule.condition}
                </div>
                <div className="text-xs text-slate-500 leading-relaxed">
                  {rule.rationale}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Service Model Rules */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          2. Service Model Rules (evaluated top to bottom)
        </h2>
        <div className="space-y-3">
          {SERVICE_RULES.map((rule) => (
            <div
              key={rule.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col md:flex-row md:items-start gap-4"
            >
              <div className="flex items-center gap-2 shrink-0 md:w-44">
                <span className="rounded-lg bg-indigo-100 border border-indigo-200 px-2 py-1 font-mono text-xs font-bold text-indigo-900">
                  {rule.id}
                </span>
                <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                  {rule.outcome}
                </span>
              </div>
              <div className="space-y-1 text-sm">
                <div className="font-bold text-slate-900">{rule.title}</div>
                <div className="text-slate-700">
                  <span className="font-semibold text-slate-900">IF:</span>{" "}
                  {rule.condition}
                </div>
                <div className="text-xs text-slate-500 leading-relaxed">
                  {rule.rationale}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ABES Cloud Rate Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <IndianRupee className="h-5 w-5 text-emerald-700" />
          ABES Cloud Rate Card (Fictional)
        </h2>
        <div className="overflow-x-auto table-scroll rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="py-2.5 px-4">Option</th>
                <th className="py-2.5 px-4">Price</th>
                <th className="py-2.5 px-4">Raw Capacity</th>
                <th className="py-2.5 px-4">Effective @ {Math.round(SYSTEM_PARAMETERS.targetUtilisation * 100)}%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vmList.map((vm) => (
                <tr key={vm.key}>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{vm.label}</td>
                  <td className="py-2.5 px-4 font-mono">₹{vm.pricePerHour} / hr</td>
                  <td className="py-2.5 px-4 font-mono">{vm.capacityRps} req/s</td>
                  <td className="py-2.5 px-4 font-mono text-blue-700">
                    {getEffectiveCapacityRps(vm.capacityRps)} req/s
                  </td>
                </tr>
              ))}
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">
                  Reserved IaaS (any size)
                </td>
                <td className="py-2.5 px-4 font-mono">
                  {ABES_RATE_CARD.reservedIaaS.discountFraction * 100}% off ×{" "}
                  {ABES_RATE_CARD.reservedIaaS.billedHoursPerMonth} hrs/mo
                </td>
                <td className="py-2.5 px-4">Same as on-demand</td>
                <td className="py-2.5 px-4">Same as on-demand</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">
                  {ABES_RATE_CARD.paas.label}
                </td>
                <td className="py-2.5 px-4 font-mono">
                  ₹{ABES_RATE_CARD.paas.pricePerHour} / hr
                </td>
                <td className="py-2.5 px-4 font-mono">
                  {ABES_RATE_CARD.paas.capacityRps} req/s
                </td>
                <td className="py-2.5 px-4 font-mono text-blue-700">
                  {getEffectiveCapacityRps(ABES_RATE_CARD.paas.capacityRps)} req/s
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">
                  {ABES_RATE_CARD.saas.label}
                </td>
                <td className="py-2.5 px-4 font-mono">
                  ₹{ABES_RATE_CARD.saas.pricePerUserPerMonth} / user / mo
                </td>
                <td className="py-2.5 px-4">Unlimited</td>
                <td className="py-2.5 px-4">Unlimited</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">
                  {ABES_RATE_CARD.onPremise.label}
                </td>
                <td className="py-2.5 px-4 font-mono">
                  {formatINR(ABES_RATE_CARD.onPremise.oneTimeCapex)} /{" "}
                  {ABES_RATE_CARD.onPremise.amortizationMonths} mo +{" "}
                  {formatINR(ABES_RATE_CARD.onPremise.monthlyPowerAndUpkeep)}/mo (
                  {formatINR(getOnPremMonthlyPerServer())}/mo)
                </td>
                <td className="py-2.5 px-4 font-mono">
                  {ABES_RATE_CARD.onPremise.capacityRps} req/s
                </td>
                <td className="py-2.5 px-4 font-mono text-blue-700">
                  {getEffectiveCapacityRps(ABES_RATE_CARD.onPremise.capacityRps)} req/s
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">Storage</td>
                <td className="py-2.5 px-4 font-mono">
                  ₹{ABES_RATE_CARD.storagePerGbMonth} / GB-month
                </td>
                <td className="py-2.5 px-4">–</td>
                <td className="py-2.5 px-4">–</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">
                  Data transfer out
                </td>
                <td className="py-2.5 px-4 font-mono">
                  ₹{ABES_RATE_CARD.dataTransferOutPerGb} / GB
                </td>
                <td className="py-2.5 px-4">–</td>
                <td className="py-2.5 px-4">–</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* REST API Reference */}
      <section className="rounded-2xl border border-slate-200 bg-slate-900 p-6 text-slate-100 space-y-3">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Code2 className="h-5 w-5 text-sky-400" />
          REST API Quick Reference
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3.5">
            <span className="text-emerald-400 font-bold">POST</span> /api/estimate
            <p className="font-sans text-slate-300 mt-1">
              Returns full cost breakdown, recommendation, elasticity simulation, mixed plan &amp; break-even JSON.
            </p>
          </div>
          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3.5">
            <span className="text-sky-400 font-bold">GET</span> /health
            <p className="font-sans text-slate-300 mt-1">
              Returns roll number, problem number (2), and 7-char deployed git commit SHA.
            </p>
          </div>
          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3.5">
            <span className="text-emerald-400 font-bold">POST</span> /api/scenarios ·{" "}
            <span className="text-sky-400 font-bold">GET</span> /api/scenarios
            <p className="font-sans text-slate-300 mt-1">
              Persists and lists saved scenarios in cloud PostgreSQL.
            </p>
          </div>
          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3.5">
            <span className="text-sky-400 font-bold">GET / DELETE</span> /api/scenarios/&#123;id&#125;
            <p className="font-sans text-slate-300 mt-1">
              Fetches or removes a single shareable scenario by ID.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
