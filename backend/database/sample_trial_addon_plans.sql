-- =====================================================
-- Sample Trial and Add-on Plans Setup
-- =====================================================
-- This script creates sample trial plans and add-on plans
-- for the subscription system.
--
-- TASK 25: Create sample trial and add-on plans
-- 
-- Usage:
--   Run this script after the main subscription system is set up
--   to populate sample trial and add-on plans for testing and production.
--
-- =====================================================

-- =====================================================
-- TASK 25.3: Add "Premium Trial" (7 days free, then $19.99/month)
-- =====================================================
INSERT INTO md.subscriptions (
    name,
    description,
    price,
    duration_days,
    max_resumes_download,
    max_cover_letters_download,
    max_jobs_apply,
    max_jobs_tailor,
    max_ats_checks,
    max_job_match,
    max_resumes_build,
    is_trial,
    trial_duration_days,
    is_addon
) VALUES (
    'Premium Trial',
    '7-day free trial of Premium plan with full access to all features. After trial ends, you will be charged $19.99/month.',
    19.99,
    30, -- 30 days subscription after trial
    50, -- 50 resume downloads
    50, -- 50 cover letter downloads
    30, -- 30 job applications
    30, -- 30 job tailoring
    20, -- 20 ATS checks
    100, -- 100 job matches
    10, -- 10 resume builds
    true, -- is_trial
    7, -- 7 days free trial
    false -- not an add-on
)
ON CONFLICT (name) DO UPDATE SET
    description = EXCLUDED.description,
    price = EXCLUDED.price,
    duration_days = EXCLUDED.duration_days,
    max_resumes_download = EXCLUDED.max_resumes_download,
    max_cover_letters_download = EXCLUDED.max_cover_letters_download,
    max_jobs_apply = EXCLUDED.max_jobs_apply,
    max_jobs_tailor = EXCLUDED.max_jobs_tailor,
    max_ats_checks = EXCLUDED.max_ats_checks,
    max_job_match = EXCLUDED.max_job_match,
    max_resumes_build = EXCLUDED.max_resumes_build,
    is_trial = EXCLUDED.is_trial,
    trial_duration_days = EXCLUDED.trial_duration_days,
    is_addon = EXCLUDED.is_addon;

-- =====================================================
-- TASK 25.4: Add "Extra 5 Resumes" add-on ($4.99)
-- =====================================================
INSERT INTO md.subscriptions (
    name,
    description,
    price,
    duration_days,
    max_resumes_download,
    max_cover_letters_download,
    max_jobs_apply,
    max_jobs_tailor,
    max_ats_checks,
    max_job_match,
    max_resumes_build,
    is_trial,
    trial_duration_days,
    is_addon
) VALUES (
    'Extra 5 Resumes',
    'Add 5 extra resume downloads to your current plan. Valid for 30 days.',
    4.99,
    30, -- 30 days validity
    5, -- 5 extra resume downloads
    0, -- no cover letters
    0, -- no job applications
    0, -- no job tailoring
    0, -- no ATS checks
    0, -- no job matches
    0, -- no resume builds
    false, -- not a trial
    0, -- no trial duration
    true -- is an add-on
)
ON CONFLICT (name) DO UPDATE SET
    description = EXCLUDED.description,
    price = EXCLUDED.price,
    duration_days = EXCLUDED.duration_days,
    max_resumes_download = EXCLUDED.max_resumes_download,
    max_cover_letters_download = EXCLUDED.max_cover_letters_download,
    max_jobs_apply = EXCLUDED.max_jobs_apply,
    max_jobs_tailor = EXCLUDED.max_jobs_tailor,
    max_ats_checks = EXCLUDED.max_ats_checks,
    max_job_match = EXCLUDED.max_job_match,
    max_resumes_build = EXCLUDED.max_resumes_build,
    is_trial = EXCLUDED.is_trial,
    trial_duration_days = EXCLUDED.trial_duration_days,
    is_addon = EXCLUDED.is_addon;

-- =====================================================
-- TASK 25.5: Add "Extra 10 ATS Checks" add-on ($3.99)
-- =====================================================
INSERT INTO md.subscriptions (
    name,
    description,
    price,
    duration_days,
    max_resumes_download,
    max_cover_letters_download,
    max_jobs_apply,
    max_jobs_tailor,
    max_ats_checks,
    max_job_match,
    max_resumes_build,
    is_trial,
    trial_duration_days,
    is_addon
) VALUES (
    'Extra 10 ATS Checks',
    'Add 10 extra ATS compatibility checks to your current plan. Valid for 30 days.',
    3.99,
    30, -- 30 days validity
    0, -- no resume downloads
    0, -- no cover letters
    0, -- no job applications
    0, -- no job tailoring
    10, -- 10 extra ATS checks
    0, -- no job matches
    0, -- no resume builds
    false, -- not a trial
    0, -- no trial duration
    true -- is an add-on
)
ON CONFLICT (name) DO UPDATE SET
    description = EXCLUDED.description,
    price = EXCLUDED.price,
    duration_days = EXCLUDED.duration_days,
    max_resumes_download = EXCLUDED.max_resumes_download,
    max_cover_letters_download = EXCLUDED.max_cover_letters_download,
    max_jobs_apply = EXCLUDED.max_jobs_apply,
    max_jobs_tailor = EXCLUDED.max_jobs_tailor,
    max_ats_checks = EXCLUDED.max_ats_checks,
    max_job_match = EXCLUDED.max_job_match,
    max_resumes_build = EXCLUDED.max_resumes_build,
    is_trial = EXCLUDED.is_trial,
    trial_duration_days = EXCLUDED.trial_duration_days,
    is_addon = EXCLUDED.is_addon;

-- =====================================================
-- TASK 25.6: Add "Extra 5 Job Applications" add-on ($2.99)
-- =====================================================
INSERT INTO md.subscriptions (
    name,
    description,
    price,
    duration_days,
    max_resumes_download,
    max_cover_letters_download,
    max_jobs_apply,
    max_jobs_tailor,
    max_ats_checks,
    max_job_match,
    max_resumes_build,
    is_trial,
    trial_duration_days,
    is_addon
) VALUES (
    'Extra 5 Job Applications',
    'Add 5 extra job applications to your current plan. Valid for 30 days.',
    2.99,
    30, -- 30 days validity
    0, -- no resume downloads
    0, -- no cover letters
    5, -- 5 extra job applications
    0, -- no job tailoring
    0, -- no ATS checks
    0, -- no job matches
    0, -- no resume builds
    false, -- not a trial
    0, -- no trial duration
    true -- is an add-on
)
ON CONFLICT (name) DO UPDATE SET
    description = EXCLUDED.description,
    price = EXCLUDED.price,
    duration_days = EXCLUDED.duration_days,
    max_resumes_download = EXCLUDED.max_resumes_download,
    max_cover_letters_download = EXCLUDED.max_cover_letters_download,
    max_jobs_apply = EXCLUDED.max_jobs_apply,
    max_jobs_tailor = EXCLUDED.max_jobs_tailor,
    max_ats_checks = EXCLUDED.max_ats_checks,
    max_job_match = EXCLUDED.max_job_match,
    max_resumes_build = EXCLUDED.max_resumes_build,
    is_trial = EXCLUDED.is_trial,
    trial_duration_days = EXCLUDED.trial_duration_days,
    is_addon = EXCLUDED.is_addon;

-- =====================================================
-- Verification Query
-- =====================================================
-- Run this query to verify the sample plans were created successfully:
--
-- SELECT 
--     id,
--     name,
--     price,
--     duration_days,
--     is_trial,
--     trial_duration_days,
--     is_addon,
--     max_resumes_download,
--     max_ats_checks,
--     max_jobs_apply
-- FROM md.subscriptions
-- WHERE is_trial = true OR is_addon = true
-- ORDER BY is_trial DESC, is_addon DESC, price ASC;
