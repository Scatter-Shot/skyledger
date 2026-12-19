import { NextResponse } from "next/server";
import {
  DatabaseConfigError,
  createScenario,
  listScenarios,
} from "@/lib/db";
import { formatZodError, saveScenarioSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limitParam = Number(searchParams.get("limit") ?? 50);
    const scenarios = await listScenarios(
      Number.isFinite(limitParam) ? limitParam : 50
    );
    return NextResponse.json({ scenarios }, { status: 200 });
  } catch (err) {
    if (err instanceof DatabaseConfigError) {
      return NextResponse.json(
        { error: "Database not configured", message: err.message },
        { status: 503 }
      );
    }
    console.error("[GET /api/scenarios]", err);
    return NextResponse.json(
      {
        error: "Database error",
        message: "Failed to load saved scenarios. Please try again.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const parsed = saveScenarioSchema.safeParse(body);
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

  try {
    const scenario = await createScenario(parsed.data.title, parsed.data.workload);
    return NextResponse.json(
      {
        scenario,
        shareUrl: `/scenario/${scenario.id}`,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof DatabaseConfigError) {
      return NextResponse.json(
        { error: "Database not configured", message: err.message },
        { status: 503 }
      );
    }
    console.error("[POST /api/scenarios]", err);
    return NextResponse.json(
      {
        error: "Database error",
        message: "Could not save scenario to Postgres. Check DATABASE_URL and retry.",
      },
      { status: 500 }
    );
  }
}
