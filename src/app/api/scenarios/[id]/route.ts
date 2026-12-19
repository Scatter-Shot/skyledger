import { NextResponse } from "next/server";
import {
  DatabaseConfigError,
  deleteScenario,
  getScenarioById,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const scenario = await getScenarioById(id);
    if (!scenario) {
      return NextResponse.json(
        { error: "Not found", message: `No scenario found with id "${id}".` },
        { status: 404 }
      );
    }
    return NextResponse.json({ scenario }, { status: 200 });
  } catch (err) {
    if (err instanceof DatabaseConfigError) {
      return NextResponse.json(
        { error: "Database not configured", message: err.message },
        { status: 503 }
      );
    }
    console.error("[GET /api/scenarios/[id]]", err);
    return NextResponse.json(
      { error: "Database error", message: "Failed to load scenario." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const deleted = await deleteScenario(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Not found", message: `No scenario found with id "${id}".` },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (err) {
    if (err instanceof DatabaseConfigError) {
      return NextResponse.json(
        { error: "Database not configured", message: err.message },
        { status: 503 }
      );
    }
    console.error("[DELETE /api/scenarios/[id]]", err);
    return NextResponse.json(
      { error: "Database error", message: "Failed to delete scenario." },
      { status: 500 }
    );
  }
}
