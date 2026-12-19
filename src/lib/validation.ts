import { z } from "zod";
import { SYSTEM_PARAMETERS } from "@/config/cloudConfig";

export const workloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Workload name must be at least 2 characters.")
    .max(80, "Workload name must be 80 characters or fewer.")
    .default("Untitled Workload"),
  templateId: z.string().trim().max(40).optional(),
  users: z.coerce
    .number()
    .finite("Users must be a valid number.")
    .int("Users must be a whole number.")
    .min(1, "Enter at least 1 user.")
    .max(10_000_000, "Users must be 10,000,000 or fewer."),
  trafficCurve: z
    .array(
      z.coerce
        .number()
        .finite("Each traffic value must be a valid number.")
        .min(0, "Traffic req/s cannot be negative.")
        .max(100_000, "Traffic req/s must be 100,000 or less.")
    )
    .length(
      SYSTEM_PARAMETERS.hoursPerDay,
      `Traffic curve must contain exactly ${SYSTEM_PARAMETERS.hoursPerDay} hourly values (00:00–23:00).`
    ),
  storageGb: z.coerce
    .number()
    .finite("Storage GB must be a valid number.")
    .min(0, "Storage cannot be negative.")
    .max(1_000_000, "Storage must be 1,000,000 GB or less."),
  dataOutGb: z.coerce
    .number()
    .finite("Data transfer out GB must be a valid number.")
    .min(0, "Data transfer out cannot be negative.")
    .max(1_000_000, "Data transfer out must be 1,000,000 GB or less."),
  needsOsControl: z.boolean().default(false),
  dataOnCampus: z.boolean().default(false),
  preferredVmSize: z.enum(["auto", "small", "medium", "large"]).default("auto"),
});

export const saveScenarioSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Scenario title must be at least 2 characters.")
    .max(100, "Scenario title must be 100 characters or fewer."),
  workload: workloadSchema,
});

export const parseWorkloadPromptSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(8, "Please describe your workload in at least a few words.")
    .max(1000, "Description must be 1,000 characters or fewer."),
});

export function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return `${path}${issue.message}`;
    })
    .join(" ");
}
