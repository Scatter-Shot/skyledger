import { NextResponse } from "next/server";
import { parsePlainEnglishWorkload } from "@/lib/nlParser";
import { formatZodError, parseWorkloadPromptSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Optional AI Bonus: POST /api/parse-workload
 * Turns a plain-English workload description into structured CloudWise form inputs.
 */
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

  const parsed = parseWorkloadPromptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        message: formatZodError(parsed.error),
      },
      { status: 400 }
    );
  }

  const result = await parsePlainEnglishWorkload(parsed.data.prompt);
  return NextResponse.json(result, { status: 200 });
}
