import { NextResponse } from "next/server";
import { PROJECT_META } from "@/config/cloudConfig";

export const dynamic = "force-dynamic";

/**
 * Mandatory GET /health endpoint (Page 2 deployment rule #1).
 * Format: { "roll_no": "2300320100147", "problem": 2, "commit": "a1b2c3d" }
 */
export async function GET() {
  const rollNo = process.env.ROLL_NO?.trim() || PROJECT_META.defaultRollNo;
  const fullSha =
    process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
    process.env.GIT_COMMIT_SHA?.trim() ||
    "local-dev";
  const commit = fullSha.slice(0, 7);

  return NextResponse.json(
    {
      roll_no: rollNo,
      problem: PROJECT_META.problemNumber,
      commit,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
