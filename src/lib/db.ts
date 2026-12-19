import crypto from "crypto";
import { Pool } from "pg";
import { evaluateWorkload } from "./engine";
import type {
  EstimateResult,
  SavedScenario,
  SavedScenarioSummary,
  WorkloadInput,
} from "./types";

/**
 * Stateless Postgres database layer (Neon Free / Supabase Free).
 * Uses a global singleton pool to stay connection-friendly in serverless functions.
 * No scenario data is ever persisted in server memory or local disk.
 */
declare global {
  var __cloudwisePgPool: Pool | undefined;
  var __cloudwiseSchemaReady: boolean | undefined;
}

export class DatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigError";
  }
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new DatabaseConfigError(
      "DATABASE_URL is not configured. Connect a free Neon or Supabase Postgres database and add DATABASE_URL to your environment variables."
    );
  }

  if (!global.__cloudwisePgPool) {
    const needsSsl =
      !/localhost|127\.0\.0\.1/i.test(connectionString) ||
      /sslmode=require/i.test(connectionString);

    global.__cloudwisePgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
  }

  return global.__cloudwisePgPool;
}

async function ensureSchema(pool: Pool): Promise<void> {
  if (global.__cloudwiseSchemaReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS scenarios (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      workload_json JSONB NOT NULL,
      estimate_json JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_scenarios_created_at
      ON scenarios (created_at DESC);
  `);
  global.__cloudwiseSchemaReady = true;
}

function generateShortId(): string {
  return crypto.randomBytes(5).toString("base64url").toLowerCase().slice(0, 8);
}

interface ScenarioRow {
  id: string;
  title: string;
  workload_json: WorkloadInput;
  estimate_json: EstimateResult;
  created_at: Date | string;
}

function rowToScenario(row: ScenarioRow): SavedScenario {
  // Re-evaluate against current cloudConfig.ts so parameter updates reflect cleanly
  const recomputed = evaluateWorkload(row.workload_json);
  return {
    id: row.id,
    title: row.title,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
    workload: row.workload_json,
    estimate: recomputed,
  };
}

export async function createScenario(
  title: string,
  workload: WorkloadInput
): Promise<SavedScenario> {
  const pool = getPool();
  await ensureSchema(pool);

  const id = generateShortId();
  const estimate = evaluateWorkload(workload);

  const result = await pool.query<ScenarioRow>(
    `INSERT INTO scenarios (id, title, workload_json, estimate_json)
     VALUES ($1, $2, $3::jsonb, $4::jsonb)
     RETURNING id, title, workload_json, estimate_json, created_at`,
    [id, title, JSON.stringify(workload), JSON.stringify(estimate)]
  );

  return rowToScenario(result.rows[0]);
}

export async function getScenarioById(id: string): Promise<SavedScenario | null> {
  const cleanId = id.trim();
  if (!cleanId || cleanId.length > 64) return null;

  const pool = getPool();
  await ensureSchema(pool);

  const result = await pool.query<ScenarioRow>(
    `SELECT id, title, workload_json, estimate_json, created_at
     FROM scenarios
     WHERE id = $1`,
    [cleanId]
  );

  if (result.rows.length === 0) return null;
  return rowToScenario(result.rows[0]);
}

export async function listScenarios(limit = 50): Promise<SavedScenarioSummary[]> {
  const pool = getPool();
  await ensureSchema(pool);

  const safeLimit = Math.min(Math.max(1, Math.floor(limit)), 100);
  const result = await pool.query<ScenarioRow>(
    `SELECT id, title, workload_json, estimate_json, created_at
     FROM scenarios
     ORDER BY created_at DESC
     LIMIT $1`,
    [safeLimit]
  );

  return result.rows.map((row) => {
    const scenario = rowToScenario(row);
    return {
      id: scenario.id,
      title: scenario.title,
      createdAt: scenario.createdAt,
      users: scenario.workload.users,
      storageGb: scenario.workload.storageGb,
      dataOutGb: scenario.workload.dataOutGb,
      peakRps: scenario.estimate.trafficStats.peakRps,
      avgRps: scenario.estimate.trafficStats.avgRps,
      serviceModel: scenario.estimate.recommendation.serviceModel,
      deploymentModel: scenario.estimate.recommendation.deploymentModel,
      cheapestMonthlyTotal: scenario.estimate.cheapestCloudOption.total,
      cheapestCloudLabel: scenario.estimate.cheapestCloudOption.shortLabel,
      slaBreachCount: scenario.estimate.elasticity.slaBreachCount,
    };
  });
}

export async function deleteScenario(id: string): Promise<boolean> {
  const cleanId = id.trim();
  if (!cleanId || cleanId.length > 64) return false;

  const pool = getPool();
  await ensureSchema(pool);

  const result = await pool.query(
    `DELETE FROM scenarios WHERE id = $1`,
    [cleanId]
  );
  return (result.rowCount ?? 0) > 0;
}
