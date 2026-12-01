-- ChromaGuard Initial PostgreSQL Schema
-- Stores user-scoped examination records, analysis workflow steps, and SHA-256 verification logs.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS examinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id VARCHAR(64) NOT NULL UNIQUE,
  user_id UUID NOT NULL,
  sample_id VARCHAR(128) NOT NULL,
  workflow_status VARCHAR(128) NOT NULL DEFAULT 'Image Received',
  verification_status VARCHAR(64) NOT NULL DEFAULT 'Pending Verification',
  is_demonstration_record BOOLEAN NOT NULL DEFAULT TRUE,
  image_path TEXT,
  image_url TEXT,
  image_sha256 CHAR(64),
  original_hash CHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_examinations_user_created
  ON examinations (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_examinations_record_id
  ON examinations (record_id);

CREATE TABLE IF NOT EXISTS analysis_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id UUID NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analysis_results_exam_id
  ON analysis_results (examination_id);

CREATE TABLE IF NOT EXISTS integrity_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id UUID NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
  verified_by UUID NOT NULL,
  expected_hash CHAR(64) NOT NULL,
  recalculated_hash CHAR(64) NOT NULL,
  is_match BOOLEAN NOT NULL,
  status VARCHAR(64) NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_integrity_verifications_exam_id
  ON integrity_verifications (examination_id, verified_at DESC);
