-- Migration: Add coverletter.read and job-match.write to all active agent assignments
-- that were created before these scopes were added to DEFAULT_AGENT_SCOPES.
--
-- Safe to run multiple times (checks before adding).

UPDATE cp.agent_assignments
SET allowed_scopes = array_append(allowed_scopes, 'coverletter.read')
WHERE status = 'active'
  AND NOT ('coverletter.read' = ANY(allowed_scopes));

UPDATE cp.agent_assignments
SET allowed_scopes = array_append(allowed_scopes, 'job-match.write')
WHERE status = 'active'
  AND NOT ('job-match.write' = ANY(allowed_scopes));

-- Verify
SELECT id, agent_id, allowed_scopes
FROM cp.agent_assignments
WHERE status = 'active'
ORDER BY id;
