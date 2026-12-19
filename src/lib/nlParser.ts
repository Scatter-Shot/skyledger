import type { WorkloadInput } from "./types";
import { WORKLOAD_TEMPLATES } from "./templates";

export interface ParseResult {
  workload: WorkloadInput;
  source: "huggingface" | "rule-based-nlp";
  summary: string;
}

const DEFAULT_MODEL =
  process.env.HF_MODEL_ID || "mistralai/Mistral-7B-Instruct-v0.3";

/**
 * Optional AI Bonus:
 * Converts a plain-English workload description into structured CloudWise inputs.
 * Uses Hugging Face Inference API when HF_API_TOKEN is set (free tier, no card).
 * Gracefully falls back to a deterministic rule-based NLP parser so the feature
 * always works cleanly offline or without an API token.
 */
export async function parsePlainEnglishWorkload(
  prompt: string
): Promise<ParseResult> {
  const token = process.env.HF_API_TOKEN?.trim();
  if (token) {
    try {
      const hfResult = await callHuggingFace(prompt, token);
      if (hfResult) return hfResult;
    } catch (err) {
      console.warn("[CloudWise] HF parse failed, using fallback parser:", err);
    }
  }
  return ruleBasedParse(prompt);
}

async function callHuggingFace(
  prompt: string,
  token: string
): Promise<ParseResult | null> {
  const systemInstruction = `Extract a cloud workload JSON object ONLY (no markdown, no explanation) matching:
{"name":string,"users":number,"peakRps":number,"storageGb":number,"dataOutGb":number,"needsOsControl":boolean,"dataOnCampus":boolean,"pattern":"erp"|"food"|"edtech"|"research"|"flash"|"steady"}
User description: """${prompt}"""
JSON:`;

  const response = await fetch(
    `https://api-inference.huggingface.co/models/${DEFAULT_MODEL}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: systemInstruction,
        parameters: {
          max_new_tokens: 220,
          temperature: 0.1,
          return_full_text: false,
        },
      }),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) return null;
  const payload = await response.json();
  const generatedText: string = Array.isArray(payload)
    ? payload[0]?.generated_text ?? ""
    : payload?.generated_text ?? "";

  const jsonMatch = generatedText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;

  const parsed = JSON.parse(jsonMatch[0]);
  const pattern = String(parsed.pattern ?? "steady").toLowerCase();
  const peakRps = clampNumber(Number(parsed.peakRps) || 180, 10, 5000);
  const template = pickTemplateByPattern(pattern);
  const scaledCurve = scaleCurveToPeak(template.workload.trafficCurve, peakRps);

  const workload: WorkloadInput = {
    name: String(parsed.name || template.workload.name).slice(0, 80),
    templateId: template.id,
    users: Math.round(clampNumber(Number(parsed.users) || 300, 1, 1_000_000)),
    trafficCurve: scaledCurve,
    storageGb: Math.round(
      clampNumber(Number(parsed.storageGb) || template.workload.storageGb, 1, 100_000)
    ),
    dataOutGb: Math.round(
      clampNumber(Number(parsed.dataOutGb) || template.workload.dataOutGb, 1, 100_000)
    ),
    needsOsControl: Boolean(parsed.needsOsControl),
    dataOnCampus: Boolean(parsed.dataOnCampus),
    preferredVmSize: "auto",
  };

  return {
    workload,
    source: "huggingface",
    summary: `Parsed via Hugging Face (${DEFAULT_MODEL}) — scaled "${template.label}" curve to ${peakRps} req/s peak.`,
  };
}

function ruleBasedParse(prompt: string): ParseResult {
  const lower = prompt.toLowerCase();

  let template = WORKLOAD_TEMPLATES[1]; // default food delivery
  if (/(erp|college|university|attendance|campus portal|exam|student)/.test(lower)) {
    template = WORKLOAD_TEMPLATES[0];
  } else if (/(food|delivery|restaurant|lunch|dinner|zomato|swiggy)/.test(lower)) {
    template = WORKLOAD_TEMPLATES[1];
  } else if (/(edtech|video|live class|stream|course|lecture)/.test(lower)) {
    template = WORKLOAD_TEMPLATES[2];
  } else if (/(research|ml|ai lab|gpu|batch|dataset|hpc)/.test(lower)) {
    template = WORKLOAD_TEMPLATES[3];
  } else if (/(ecommerce|e-commerce|sale|flash|shop|store|cart)/.test(lower)) {
    template = WORKLOAD_TEMPLATES[4];
  }

  const usersMatch = lower.match(/(\d[\d,]*)\s*(k\s*)?(users|students|customers|people|members|active)/);
  const users = usersMatch
    ? Math.round(
        Number(usersMatch[1].replace(/,/g, "")) * (usersMatch[2] ? 1000 : 1)
      )
    : template.workload.users;

  const rpsMatch = lower.match(/(\d[\d,]*)\s*(req\/s|rps|requests?\s*per\s*second|requests\/s)/);
  const peakRps = rpsMatch
    ? clampNumber(Number(rpsMatch[1].replace(/,/g, "")), 5, 50000)
    : Math.max(...template.workload.trafficCurve);

  const storageMatch = lower.match(
    /(\d[\d,.]*)\s*(tb|gb)\s*(of\s*)?(storage|disk|database|data(?!\s*out|\s*transfer))/
  );
  const storageGb = storageMatch
    ? Math.round(
        Number(storageMatch[1].replace(/,/g, "")) *
          (storageMatch[2] === "tb" ? 1000 : 1)
      )
    : template.workload.storageGb;

  const egressMatch = lower.match(
    /(\d[\d,.]*)\s*(tb|gb)\s*(of\s*)?(data[\s-]*out|egress|bandwidth|transfer)/
  );
  const dataOutGb = egressMatch
    ? Math.round(
        Number(egressMatch[1].replace(/,/g, "")) *
          (egressMatch[2] === "tb" ? 1000 : 1)
      )
    : template.workload.dataOutGb;

  const needsOsControl =
    /(root|ssh|os[\s-]*level|os control|custom kernel|linux|docker|vm access|full control|custom runtime)/.test(
      lower
    ) && !/(no os|don't need os|without os|no root)/.test(lower);

  const dataOnCampus =
    /(on[\s-]*campus|on[\s-]*prem|local server|in[\s-]*house|stay on campus|privacy|must not leave|campus only)/.test(
      lower
    ) && !/(not on campus|public cloud only|no campus)/.test(lower);

  const curve = scaleCurveToPeak(template.workload.trafficCurve, peakRps);

  // Build concise name from prompt
  const cleanName = prompt
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 5)
    .join(" ");

  return {
    workload: {
      name: cleanName.length >= 3 ? cleanName : template.workload.name,
      templateId: template.id,
      users: Math.round(clampNumber(users, 1, 1_000_000)),
      trafficCurve: curve,
      storageGb: Math.round(clampNumber(storageGb, 0, 100_000)),
      dataOutGb: Math.round(clampNumber(dataOutGb, 0, 100_000)),
      needsOsControl: needsOsControl || template.workload.needsOsControl && !/(no os|managed|serverless)/.test(lower),
      dataOnCampus,
      preferredVmSize: "auto",
    },
    source: "rule-based-nlp",
    summary: `Smart local parser matched "${template.label}" pattern (${users.toLocaleString(
      "en-IN"
    )} users, ${Math.round(peakRps)} req/s peak). Add HF_API_TOKEN for live Hugging Face LLM extraction.`,
  };
}

function pickTemplateByPattern(pattern: string) {
  if (pattern.includes("erp")) return WORKLOAD_TEMPLATES[0];
  if (pattern.includes("food")) return WORKLOAD_TEMPLATES[1];
  if (pattern.includes("edtech")) return WORKLOAD_TEMPLATES[2];
  if (pattern.includes("research")) return WORKLOAD_TEMPLATES[3];
  if (pattern.includes("flash")) return WORKLOAD_TEMPLATES[4];
  return WORKLOAD_TEMPLATES[1];
}

function scaleCurveToPeak(curve: number[], targetPeak: number): number[] {
  const currentPeak = Math.max(...curve, 1);
  const factor = targetPeak / currentPeak;
  return curve.map((v) => Math.max(0, Math.round(v * factor)));
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
