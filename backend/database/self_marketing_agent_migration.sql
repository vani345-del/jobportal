-- ============================================================
-- Self-Marketing Agent System Migration
-- Run this SQL directly against your PostgreSQL database.
-- Safe to run multiple times (IF NOT EXISTS / DO $$ guards).
-- ============================================================

-- ── 1. Add "agent" role ──────────────────────────────────────
INSERT INTO md.roles (name, description)
SELECT 'agent', 'Self-marketing career agent'
WHERE NOT EXISTS (SELECT 1 FROM md.roles WHERE name = 'agent');

-- ── 1b. Add is_agent flag to cp.users ────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='cp' AND table_name='users' AND column_name='is_agent') THEN
    ALTER TABLE cp.users ADD COLUMN is_agent BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
END $$;

-- ── 2. Patch cp.self_marketing_requests (add missing columns) ─
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='cp' AND table_name='self_marketing_requests' AND column_name='request_status') THEN
    ALTER TABLE cp.self_marketing_requests
      ADD COLUMN request_status VARCHAR(50) NOT NULL DEFAULT 'pending_assignment';
    COMMENT ON COLUMN cp.self_marketing_requests.request_status IS
      'Workflow status: pending_assignment | assigned | active | completed | cancelled';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='cp' AND table_name='self_marketing_requests' AND column_name='plan') THEN
    ALTER TABLE cp.self_marketing_requests ADD COLUMN plan VARCHAR(100);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='cp' AND table_name='self_marketing_requests' AND column_name='admin_notes') THEN
    ALTER TABLE cp.self_marketing_requests ADD COLUMN admin_notes TEXT;
  END IF;
END $$;

-- ── SECURITY: Null out legacy credential columns ──────────────
UPDATE cp.self_marketing_requests
SET login_username = NULL, login_password = NULL
WHERE login_username IS NOT NULL OR login_password IS NOT NULL;

-- ── 3. New table: cp.agent_profiles ──────────────────────────
CREATE TABLE IF NOT EXISTS cp.agent_profiles (
  user_id       BIGINT PRIMARY KEY REFERENCES cp.users(id) ON DELETE CASCADE,
  specialty     VARCHAR(200),
  max_capacity  INT NOT NULL DEFAULT 10,
  is_available  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── 4. New table: cp.agent_assignments ───────────────────────
CREATE TABLE IF NOT EXISTS cp.agent_assignments (
  id                   BIGSERIAL PRIMARY KEY,
  request_id           BIGINT NOT NULL REFERENCES cp.self_marketing_requests(id) ON DELETE RESTRICT,
  agent_id             BIGINT NOT NULL REFERENCES cp.users(id) ON DELETE RESTRICT,
  assigned_by_admin_id BIGINT NOT NULL REFERENCES cp.users(id) ON DELETE RESTRICT,
  allowed_scopes       TEXT[] NOT NULL DEFAULT '{}',
  status               VARCHAR(30) NOT NULL DEFAULT 'active',
  expires_at           TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_agent_assignments_agent_status
  ON cp.agent_assignments (agent_id, status);
CREATE INDEX IF NOT EXISTS idx_agent_assignments_request
  ON cp.agent_assignments (request_id);

-- ── 5. New table: cp.self_marketing_applications ─────────────
CREATE TABLE IF NOT EXISTS cp.self_marketing_applications (
  id                  BIGSERIAL PRIMARY KEY,
  request_id          BIGINT NOT NULL REFERENCES cp.self_marketing_requests(id) ON DELETE RESTRICT,
  user_id             BIGINT NOT NULL REFERENCES cp.users(id) ON DELETE RESTRICT,
  acted_by_agent_id   BIGINT REFERENCES cp.users(id) ON DELETE SET NULL,
  company             VARCHAR(255) NOT NULL,
  role_title          VARCHAR(255) NOT NULL,
  job_url             TEXT,
  application_status  VARCHAR(50) NOT NULL DEFAULT 'applied',
  notes               TEXT,
  applied_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sm_applications_user
  ON cp.self_marketing_applications (user_id);
CREATE INDEX IF NOT EXISTS idx_sm_applications_agent
  ON cp.self_marketing_applications (acted_by_agent_id);
CREATE INDEX IF NOT EXISTS idx_sm_applications_request
  ON cp.self_marketing_applications (request_id);

-- ── 6. Add acted_by_agent_id to cp.jobs ──────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='cp' AND table_name='jobs' AND column_name='acted_by_agent_id') THEN
    ALTER TABLE cp.jobs
      ADD COLUMN acted_by_agent_id BIGINT REFERENCES cp.users(id) ON DELETE SET NULL;
    COMMENT ON COLUMN cp.jobs.acted_by_agent_id IS
      'Agent who saved/applied this job on behalf of the user (NULL if user acted directly)';
    CREATE INDEX idx_jobs_acted_by_agent_id ON cp.jobs (acted_by_agent_id)
      WHERE acted_by_agent_id IS NOT NULL;
  END IF;
END $$;

-- Done.
