

CALL api.get_jobs(
 p_total_count_op => NULL::integer,
 p_status_id_op => NULL::boolean,
 p_status_remarks_op => NULL::varchar,
 p_user_id => 291::bigint,
 p_client_id => 0::smallint,
 p_search_string => ''::text,
 p_sort_column => 'post_date'::text,
 p_sort_order => 'DESC'::text,
 p_page_no => 1::integer,
 p_page_size => 20::integer,
 p_work_modes => NULL::text[],
 p_locations => NULL::text[],
 p_classifications => ARRAY['isdatacenter_job']::text[],
 p_salary_min => NULL::numeric,
 p_salary_max => NULL::numeric,
 p_work_auth => NULL::text[],
 p_skills => NULL::text[],
 p_industries => NULL::integer[],
 p_experience_min => NULL::smallint,
 p_experience_max => NULL::smallint,
 p_company_size_min => NULL::integer,
 p_company_size_max => NULL::integer,
 p_job_roles => NULL::integer[],
 p_job_levels => NULL::text[],
 p_companies => NULL::bigint[],
 p_posted_within_days => NULL::integer,
 p_hours => NULL::numeric,
 p_investment_stage => NULL::text[],
 p_job_mode => NULL::text[],
 p_responsive => NULL::boolean,
 p_job_category => NULL::integer[],
 p_result_io => 'job_cursor'::refcursor
 );
 FETCH ALL FROM job_cursor;



 SELECT 
    id,
    api_job_id,
    job_title,
    our_company_id,
    job_description,
    requirements,
    responsibilities,
    skills,
    post_date,
    city,
    state,
    country,
    salary_min,
    salary_max,
    salary_currency,
    salary_type,
    job_work_mode,
    status
FROM 
    api.raw_jobs 
WHERE 
    id = 177109;