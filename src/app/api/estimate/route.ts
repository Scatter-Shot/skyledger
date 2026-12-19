import { NextResponse } from "next/server";
import { evaluateWorkload } from "@/lib/engine";
import { formatZodError, workloadSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * POST /api/estimate
 * Accepts a workload JSON payload and returns the complete CloudWise cost
 * breakdown, recommendation, elasticity simulation, mixed plan, and break-even data.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body. Send a valid JSON workload object." },
      { status: 400 }
    );
  }

  const parsed = workloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        message: formatZodError(parsed.error),
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const estimate = evaluateWorkload(parsed.data);
  return NextResponse.json(estimate, { status: 200 });
}
