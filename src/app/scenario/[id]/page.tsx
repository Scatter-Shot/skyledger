import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { DatabaseConfigError, getScenarioById } from "@/lib/db";
import { EstimateDashboard } from "@/components/EstimateDashboard";

export const dynamic = "force-dynamic";

export default async function ScenarioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  try {
    const scenario = await getScenarioById(id);

    if (!scenario) {
      return (
        <div className="max-w-xl mx-auto mt-12 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            Scenario not found
          </h1>
          <p className="text-sm text-slate-600">
            We couldn&apos;t find a saved scenario with ID{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
              {id}
            </code>
            . It may have been deleted or the URL may be mistyped.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Estimator
            </Link>
            <Link
              href="/scenarios"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Browse Saved
            </Link>
          </div>
        </div>
      );
    }

    return (
      <EstimateDashboard
        initialWorkload={scenario.workload}
        savedScenarioId={scenario.id}
        savedTitle={scenario.title}
        savedCreatedAt={scenario.createdAt}
      />
    );
  } catch (err) {
    const message =
      err instanceof DatabaseConfigError
        ? err.message
        : "Unable to connect to the cloud Postgres database right now.";
    return (
      <div className="max-w-xl mx-auto mt-12 rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center space-y-3">
        <h1 className="text-lg font-bold text-rose-900">
          Database unavailable
        </h1>
        <p className="text-sm text-rose-800">{message}</p>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" /> Return to Estimator
        </Link>
      </div>
    );
  }
}
