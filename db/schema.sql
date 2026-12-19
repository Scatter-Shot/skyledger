-- SkyLedger — PostgreSQL schema (works on Neon Free and Supabase Free)
-- The app also executes CREATE TABLE IF NOT EXISTS automatically on first query.

CREATE TABLE IF NOT EXISTS scenarios (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  workload_json JSONB NOT NULL,
  estimate_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scenarios_created_at
  ON scenarios (created_at DESC);
