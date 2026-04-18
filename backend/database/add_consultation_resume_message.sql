-- Migration: Add resume_url, consultant_message, user_admin_request to user_consultations
-- Run this script once on your database.

ALTER TABLE cp.user_consultations
  ADD COLUMN IF NOT EXISTS resume_url        TEXT         NULL,
  ADD COLUMN IF NOT EXISTS consultant_message TEXT        NULL,
  ADD COLUMN IF NOT EXISTS user_admin_request TEXT        NULL;
