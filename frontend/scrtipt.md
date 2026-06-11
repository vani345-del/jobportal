-- PROCEDURE: api.get_jobs(bigint, smallint, text, text, text, integer, integer, text[], text[], text[], numeric, numeric, numeric, text[], text[], integer[], smallint, smallint, integer, integer, integer[], text[], bigint[], integer, text[], text[], boolean, integer[], refcursor)

-- DROP PROCEDURE IF EXISTS api.get_jobs(bigint, smallint, text, text, text, integer, integer, text[], text[], text[], numeric, numeric, numeric, text[], text[], integer[], smallint, smallint, integer, integer, integer[], text[], bigint[], integer, text[], text[], boolean, integer[], refcursor);

CREATE OR REPLACE PROCEDURE api.get_jobs(
	OUT p_total_count_op integer,
	OUT p_status_id_op boolean,
	OUT p_status_remarks_op character varying,
	IN p_user_id bigint,
	IN p_client_id smallint DEFAULT 0,
	IN p_search_string text DEFAULT ''::text,
	IN p_sort_column text DEFAULT 'post_date'::text,
	IN p_sort_order text DEFAULT 'DESC'::text,
	IN p_page_no integer DEFAULT 1,
	IN p_page_size integer DEFAULT 20,
	IN p_work_modes text[] DEFAULT NULL::text[],
	IN p_locations text[] DEFAULT NULL::text[],
	IN p_classifications text[] DEFAULT NULL::text[],
	IN p_salary_min numeric DEFAULT NULL::numeric,
	IN p_hours numeric DEFAULT NULL::numeric,
	IN p_salary_max numeric DEFAULT NULL::numeric,
	IN p_work_auth text[] DEFAULT NULL::text[],
	IN p_skills text[] DEFAULT NULL::text[],
	IN p_industries integer[] DEFAULT NULL::integer[],
	IN p_experience_min smallint DEFAULT NULL::smallint,
	IN p_experience_max smallint DEFAULT NULL::smallint,
	IN p_company_size_min integer DEFAULT NULL::integer,
	IN p_company_size_max integer DEFAULT NULL::integer,
	IN p_job_roles integer[] DEFAULT NULL::integer[],
	IN p_job_levels text[] DEFAULT NULL::text[],
	IN p_companies bigint[] DEFAULT NULL::bigint[],
	IN p_posted_within_days integer DEFAULT NULL::integer,
	IN p_investment_stage text[] DEFAULT NULL::text[],
	IN p_job_mode text[] DEFAULT NULL::text[],
	IN p_responsive boolean DEFAULT NULL::boolean,
	IN p_job_category integer[] DEFAULT NULL::integer[],
	INOUT p_result_io refcursor DEFAULT NULL::refcursor)
LANGUAGE 'plpgsql'
AS $BODY$
DECLARE v_now_utc TIMESTAMP := (NOW() AT TIME ZONE 'UTC'); v_offset INT; v_sort_col TEXT; v_sort_dir TEXT; v_user_skill_cnt INT := 0;
		v_user_skills_arr TEXT[]; v_subscription_id int;
		
BEGIN

    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'user_id is required';
    END IF;

    v_sort_col := LOWER(COALESCE(p_sort_column, 'post_date'));
    IF v_sort_col NOT IN ('post_date','salary_min','salary_max','match_score','company_name','job_title') THEN
        v_sort_col := 'post_date';
    END IF;

    v_sort_dir := UPPER(COALESCE(p_sort_order, 'DESC'));
    IF v_sort_dir NOT IN ('ASC','DESC') THEN
        v_sort_dir := 'DESC';
    END IF;

	SELECT subscription_id INTO v_subscription_id
	FROM cp.user_subscriptions
	WHERE user_id = p_user_id AND status = 'active' AND end_date >= NOW()
	ORDER BY end_date DESC
	LIMIT 1;

	IF v_subscription_id IS NULL THEN
	    v_subscription_id := 1; 
	END IF;

    DROP TABLE IF EXISTS t_user_skills;
    CREATE TEMP TABLE t_user_skills (
        skill_name TEXT PRIMARY KEY
    ) ON COMMIT DROP;

    WITH picked_resume AS (
        SELECT r.id
        FROM cp.resumes r
        WHERE r.user_id = p_user_id
        ORDER BY r.is_default DESC, r.updated_on DESC NULLS LAST, r.created_on DESC
        LIMIT 1
    )
    INSERT INTO t_user_skills (skill_name)
    SELECT DISTINCT LOWER(s.name)
    FROM picked_resume pr
    JOIN cp.profile_skills ps ON ps.resume_id = pr.id
    JOIN md.skills s         ON s.id = ps.skill_id;

    IF p_skills IS NOT NULL AND array_length(p_skills,1) > 0 THEN
        INSERT INTO t_user_skills (skill_name)
        SELECT DISTINCT LOWER(TRIM(x)) FROM unnest(p_skills) x
        ON CONFLICT (skill_name) DO NOTHING;
    END IF;

	SELECT array_agg(skill_name) INTO v_user_skills_arr FROM t_user_skills;

    SELECT COUNT(*) INTO v_user_skill_cnt FROM t_user_skills;

DROP TABLE IF EXISTS t_jobs_filtered;

CREATE TEMP TABLE t_jobs_filtered AS
WITH -- ROLE BASED JOBS
base AS (
    SELECT
        r.id AS raw_job_pk,
        r.api_job_id, r.job_link, r.job_title, r.job_description,
        r.requirements, r.responsibilities,
        r.skills AS job_skill_arr,
        r.easy_apply, r.job_apply_grad, r.job_benefits,
        r.our_company_id, r.job_domain, r.job_sub_domain,
        r.education_qualification, r.experience_years,
        r.industry_id, r.post_date, r.last_date,
        r.role, r.job_level, r.city, r.state, r.country,
        r.salary_min, r.salary_max, r.salary_type,
        r.security_clearance, r.shift_schedule,
        r.sponsorship, r.travel_requirement,
        r.job_work_mode,
        r.status, r.updated_on, r.created_on, r.technical,
        r.job_category_id, r.salary_currency, r.work_authorization,
        r.job_role_id,
        r.is_c2c, r.is_w2, r.is_staffing, r.is_sponsored,
        r.is_h1b_sponsored, r.is_university_job, r.is_startup_job,
        r.is_non_profit_job, r.is_contract_job, r.is_freelance_job,
        r.is_prime_vendor, r.is_contract_to_hire, r.is_datacenter_job, r.is_opt_cpt, 
		r.is_tn_visa, r.is_e3_visa, r.is_j1_visa, r.is_green_card, r.is_security_clearance_required, r.is_veterans_eligible,
		CASE
		    -- Less than 1 hour
		    WHEN r.post_date >= NOW() - INTERVAL '1 hour' THEN
		        'less than an hour ago'
	
		    -- Today (more than 1 hour)
		    WHEN r.post_date >= CURRENT_DATE THEN
		        FLOOR(EXTRACT(EPOCH FROM (NOW() - r.post_date)) / 3600) || ' hrs ago'
		
		    -- Yesterday
		    WHEN r.post_date >= CURRENT_DATE - INTERVAL '1 day' THEN
		        'Yesterday'
		
		    -- Older
		    ELSE
		        FLOOR(EXTRACT(EPOCH FROM (CURRENT_DATE - r.post_date)) / 86400) || ' days ago'
		END AS tag
    FROM api.raw_jobs r
    LEFT JOIN cp.user_target_roles ur 
        ON ur.user_id = p_user_id 
       AND ur.job_role_id = r.job_role_id
	LEFT JOIN cp.users u ON ur.user_id = u.id
    WHERE COALESCE(r.status, TRUE) = TRUE --and source NOT IN ('Workday') 
	  AND r.job_link IS NOT NULL AND r.job_description IS NOT NULL 
	  AND r.city IS NOT NULL AND r.state IS NOT NULL
	  AND r.country IS NOT NULL AND r.salary_range_text IS NOT NULL
	AND ((v_subscription_id = 1 AND r.post_date <= CURRENT_DATE - INTERVAL '2 days')
    OR (v_subscription_id = 2 AND r.post_date >= NOW() - INTERVAL '24 hours')
    OR (v_subscription_id IN (3,4)))
	AND (
    -- If NULL → no restriction (all data)
    p_hours IS NULL

    OR

    -- If 1 → last 1 week
    (p_hours = 1 
     AND r.post_date >= NOW() - INTERVAL '1 week')

    OR

    -- If 2 → last 2 weeks
    (p_hours = 2 
     AND r.post_date >= NOW() - INTERVAL '2 weeks')

    OR

    -- If any value > 2 (like 12, 24, etc.) → last X hours
    (p_hours > 2 
     AND r.post_date >= NOW() - (p_hours * INTERVAL '1 hour'))
)
	ORDER BY
    CASE WHEN ur.job_role_id IS NOT NULL THEN 1
        WHEN r.skills && v_user_skills_arr THEN 2
        ELSE 3
    END,
    r.post_date DESC
    --LIMIT 100000
),

with_user_flags AS (
    SELECT
        b.*,
        COALESCE(uj_api.viewed, uj_link.viewed, FALSE) AS viewed,
        COALESCE(uj_api.saved, uj_link.saved, FALSE) AS saved,
        COALESCE(uj_api.applied, uj_link.applied, FALSE) AS applied,
        COALESCE(uj_api.last_viewed_date, uj_link.last_viewed_date) AS last_viewed_date,
        COALESCE(uj_api.saved_date, uj_link.saved_date) AS saved_date,
        COALESCE(uj_api.applied_date, uj_link.applied_date) AS applied_date
    FROM base b
    LEFT JOIN cp.jobs uj_api 
        ON uj_api.user_id = p_user_id AND uj_api.api_job_id = b.api_job_id
    LEFT JOIN cp.jobs uj_link 
        ON uj_link.user_id = p_user_id AND uj_link.job_link = b.job_link
),

joined_company AS (
    SELECT
        f.*,
        c.id           AS company_id,
        c.company_name,
        c.company_size,
        c.featured,
        c.industry_id  AS company_industry,
        c.website,
        c.logo_url
    FROM with_user_flags f
    LEFT JOIN api.companies c ON c.id = f.our_company_id
	-- where c.logo_url is not null
)

SELECT *
FROM joined_company j
WHERE 

        -- search (title/company/desc/req/resp/skills)
         (
            p_search_string IS NULL OR p_search_string = '' OR
            (
                j.job_title ILIKE '%'||p_search_string||'%' OR
                j.company_name ILIKE '%'||p_search_string||'%' OR
                j.job_description ILIKE '%'||p_search_string||'%' OR
                j.requirements ILIKE '%'||p_search_string||'%' OR
                j.responsibilities ILIKE '%'||p_search_string||'%' OR
                j.job_skill_arr && STRING_TO_ARRAY(LOWER(p_search_string), ' ')
            )
        )

        -- work modes
        AND (
            p_work_modes IS NULL OR array_length(p_work_modes,1) IS NULL OR
            LOWER(COALESCE(j.job_work_mode,'')) = ANY (SELECT LOWER(x) FROM unnest(p_work_modes) x)
        )
        AND (
            p_job_mode IS NULL OR array_length(p_job_mode,1) IS NULL OR
            LOWER(COALESCE(j.job_work_mode,'')) = ANY (SELECT LOWER(x) FROM unnest(p_job_mode) x)
        )

        -- locations
        AND (
            p_locations IS NULL OR array_length(p_locations,1) IS NULL OR EXISTS (
                SELECT 1 FROM unnest(p_locations) AS loc(x)
                WHERE j.city ILIKE '%'||loc.x||'%' OR j.state ILIKE '%'||loc.x||'%' OR j.country ILIKE '%'||loc.x||'%'
            )
        )

        -- salary overlap
        AND (
            p_salary_min IS NULL OR j.salary_max IS NULL OR j.salary_max >= p_salary_min
        )
        AND (
            p_salary_max IS NULL OR j.salary_min IS NULL OR j.salary_min <= p_salary_max
        )

        -- work authorization tokens
        AND (
            p_work_auth IS NULL OR array_length(p_work_auth,1) IS NULL OR EXISTS (
                SELECT 1 FROM unnest(p_work_auth) wa(x)
                WHERE j.work_authorization ILIKE '%'||wa.x||'%'
            )
        )

        -- industries
        AND (
            p_industries IS NULL OR array_length(p_industries,1) IS NULL OR
            j.industry_id = ANY (p_industries)
        )

        -- experience
        AND (
            p_experience_min IS NULL OR j.experience_years IS NULL OR j.experience_years >= p_experience_min
        )
        AND (
            p_experience_max IS NULL OR j.experience_years IS NULL OR j.experience_years <= p_experience_max
        )

        -- company size
        AND (
            p_company_size_min IS NULL OR j.company_size IS NULL OR j.company_size >= p_company_size_min
        )
        AND (
            p_company_size_max IS NULL OR j.company_size IS NULL OR j.company_size <= p_company_size_max
        )

        -- job roles
        AND (
            p_job_roles IS NULL OR array_length(p_job_roles,1) IS NULL OR
            j.job_role_id = ANY (p_job_roles)
        )

        -- job levels
        AND (
            p_job_levels IS NULL OR array_length(p_job_levels,1) IS NULL OR
            LOWER(j.job_level) = ANY (SELECT LOWER(x) FROM unnest(p_job_levels) x)
        )

        -- companies
        AND (
            p_companies IS NULL OR array_length(p_companies,1) IS NULL OR
            j.company_id = ANY (p_companies)
        )

        -- posted within days
		AND (
		    p_posted_within_days IS NULL
		    OR j.post_date IS NULL
		    OR j.post_date::DATE >= (CURRENT_DATE - p_posted_within_days)
		)
        -- job category
        AND (
            p_job_category IS NULL OR array_length(p_job_category,1) IS NULL OR
            j.job_category_id = ANY (p_job_category)
        )
		
		--classifications
		AND (p_classifications IS NULL OR array_length(p_classifications,1) IS NULL
        OR EXISTS (
            SELECT 1 FROM unnest(p_classifications) cls
            WHERE (cls='is_c2c' AND j.is_c2c) OR
                (cls='is_w2' AND j.is_w2) OR
                (cls='is_staffing' AND j.is_staffing) OR
                (cls='is_sponsored' AND j.is_sponsored) OR
                (cls='is_h1b_sponsored' AND j.is_h1b_sponsored) OR
                (cls='is_university_job' AND j.is_university_job) OR
                (cls='is_startup_job' AND j.is_startup_job) OR
                (cls='is_non_profit_job' AND j.is_non_profit_job) OR
                (cls='is_contract_job' AND j.is_contract_job) OR
                (cls='is_freelance_job' AND j.is_freelance_job) OR
                (cls='is_prime_vendor' AND j.is_prime_vendor) OR
                (cls='is_contract_to_hire' AND j.is_contract_to_hire) OR
				(cls='is_datacenter_job' AND j.is_datacenter_job) OR
				(cls='is_opt_cpt' AND j.is_opt_cpt) OR
                (cls='is_tn_visa' AND j.is_tn_visa) OR
                (cls='is_e3_visa' AND j.is_e3_visa) OR
                (cls='is_j1_visa' AND j.is_j1_visa) OR
                --(cls='is_government' AND j.is_government) OR
                (cls='is_veterans_eligible' AND j.is_veterans_eligible) OR
                (cls='is_security_clearance_required' AND j.is_security_clearance_required) 				
        ));

    -- 3) Scoring components
   --  DROP TABLE IF EXISTS t_jobs_scored;
   --  CREATE TEMP TABLE t_jobs_scored AS
   --  WITH filtered AS (
   --      SELECT j.*,
   --             LOWER(
   --                 COALESCE(j.job_title,'') || ' ' ||
   --                 COALESCE(j.job_description,'') || ' ' ||
   --                 COALESCE(j.requirements,'') || ' ' ||
   --                 COALESCE(j.responsibilities,'')
   --             ) AS full_text,
   --             COALESCE(
   --               (SELECT array_agg(LOWER(TRIM(s))) FROM unnest(j.job_skill_arr) s),
   --               ARRAY[]::TEXT[]
   --             ) AS job_skills_norm
   --      FROM t_jobs_filtered j
   --  ),
   --  scored AS (
   --      SELECT
   --          f.*,
   --          -- overlap of job skills vs user profile skills
   --          (
   --              SELECT COUNT(*)
   --              FROM unnest(f.job_skills_norm) js
   --              JOIN t_user_skills us ON us.skill_name = js
   --          ) AS overlap_cnt,

   --          -- user skill tokens present in job combined text
   --          (SELECT COUNT(*) FROM t_user_skills us2
   --  			WHERE v_user_skill_cnt > 0 AND POSITION(us2.skill_name IN f.full_text) > 0
			-- ) AS text_hits,

   --          -- selected filter families
   --          NULLIF(
   --              (CASE WHEN p_work_modes IS NOT NULL AND array_length(p_work_modes,1) IS NOT NULL THEN 1 ELSE 0 END) +
   --              (CASE WHEN p_job_mode   IS NOT NULL AND array_length(p_job_mode,1)   IS NOT NULL THEN 1 ELSE 0 END) +
   --              (CASE WHEN p_locations  IS NOT NULL AND array_length(p_locations,1)  IS NOT NULL THEN 1 ELSE 0 END) +
   --              (CASE WHEN p_work_auth  IS NOT NULL AND array_length(p_work_auth,1)  IS NOT NULL THEN 1 ELSE 0 END) +
   --              (CASE WHEN p_salary_min IS NOT NULL OR  p_salary_max IS NOT NULL     THEN 1 ELSE 0 END)
   --          , 0) AS total_selected_filters,

   --          -- matched filter families
   --          (
   --              (CASE
   --                  WHEN p_work_modes IS NULL OR array_length(p_work_modes,1) IS NULL THEN 0
   --                  WHEN LOWER(COALESCE(f.job_work_mode,'')) = ANY (SELECT LOWER(x) FROM unnest(p_work_modes) x) THEN 1
   --                  ELSE 0
   --               END)
   --             +
   --               CASE
   --                  WHEN p_job_mode IS NULL OR array_length(p_job_mode,1) IS NULL THEN 0
   --                  WHEN LOWER(COALESCE(f.job_work_mode,'')) = ANY (SELECT LOWER(x) FROM unnest(p_job_mode) x) THEN 1
   --                  ELSE 0
   --               END
   --             +
   --               CASE
   --                  WHEN p_locations IS NULL OR array_length(p_locations,1) IS NULL THEN 0
   --                  WHEN EXISTS (
   --                      SELECT 1 FROM unnest(p_locations) AS loc(x)
   --                      WHERE f.city ILIKE '%'||loc.x||'%' OR f.state ILIKE '%'||loc.x||'%' OR f.country ILIKE '%'||loc.x||'%'
   --                  ) THEN 1 ELSE 0
   --               END
   --             +
   --               CASE
   --                  WHEN p_work_auth IS NULL OR array_length(p_work_auth,1) IS NULL THEN 0
   --                  WHEN EXISTS (
   --                      SELECT 1 FROM unnest(p_work_auth) AS wa(x)
   --                      WHERE f.work_authorization ILIKE '%'||wa.x||'%'
   --                  ) THEN 1 ELSE 0
   --               END
   --             +
   --               CASE
   --                  WHEN p_salary_min IS NULL AND p_salary_max IS NULL THEN 0
   --                  WHEN (p_salary_min IS NULL OR f.salary_max IS NULL OR f.salary_max >= p_salary_min)
   --                    AND (p_salary_max IS NULL OR f.salary_min IS NULL OR f.salary_min <= p_salary_max) THEN 1
   --                  ELSE 0
   --               END
   --          ) AS matched_filters
   --      FROM filtered f
   --  )
   --  SELECT
   --      s.*,
   --      -- normalize 0..1
   --      CASE WHEN array_length(s.job_skills_norm,1) IS NULL OR array_length(s.job_skills_norm,1) = 0
   --           THEN 0::NUMERIC
   --           ELSE s.overlap_cnt::NUMERIC / GREATEST(array_length(s.job_skills_norm,1),1)
   --      END AS skills_ratio,

   --      CASE WHEN v_user_skill_cnt = 0
   --           THEN 0::NUMERIC
   --           ELSE s.text_hits::NUMERIC / v_user_skill_cnt
   --      END AS text_ratio,

   --      CASE WHEN s.total_selected_filters IS NULL
   --           THEN 1::NUMERIC
   --           ELSE s.matched_filters::NUMERIC / GREATEST(s.total_selected_filters,1)
   --      END AS filter_ratio
   --  FROM scored s;

    DROP TABLE IF EXISTS final_results;
    CREATE TEMP TABLE final_results AS
    SELECT
        j.raw_job_pk,
        j.api_job_id,
        j.job_link,

        -- job + company
        j.job_title,
        j.company_id,
        j.company_name,
        j.logo_url,
        j.website,
        j.company_industry,
        j.company_size,
        j.featured,

        -- location & dates
        j.city, j.state, j.country,
        j.post_date, j.last_date,

        -- attributes
        j.job_level,
        j.role,
        j.experience_years,
        j.job_work_mode,
        j.job_domain,
        j.job_sub_domain,
        j.education_qualification,
        j.shift_schedule,
        j.security_clearance,
        j.travel_requirement,

        -- salary & auth
        j.salary_min, j.salary_max, j.salary_currency, j.salary_type,
        j.work_authorization, j.sponsorship,

        -- taxonomy
        j.industry_id, j.job_category_id, j.job_role_id,

        -- user flags
        j.viewed, j.saved, j.applied,
        j.last_viewed_date, j.saved_date, j.applied_date,

        -- status meta
        j.status, j.updated_on, j.created_on, j.technical,
		0 as match_score,  '' as match_band,
        -- score
        -- LEAST(100, GREATEST(0,
        --     ROUND( 100 * (
        --         0.60 * j.skills_ratio
        --       + 0.20 * j.text_ratio
        --       + 0.20 * j.filter_ratio
        --     ))
        -- ))::TEXT || '%' AS match_score,

        -- CASE
        --     WHEN (0.60*j.skills_ratio + 0.20*j.text_ratio + 0.20*j.filter_ratio) >= 0.85 THEN 'excellent'
        --     WHEN (0.60*j.skills_ratio + 0.20*j.text_ratio + 0.20*j.filter_ratio) >= 0.70 THEN 'good'
        --     WHEN (0.60*j.skills_ratio + 0.20*j.text_ratio + 0.20*j.filter_ratio) >= 0.50 THEN 'medium'
        --     WHEN (0.60*j.skills_ratio + 0.20*j.text_ratio + 0.20*j.filter_ratio) >= 0.30 THEN 'low'
        --     ELSE 'poor'
        -- END AS match_band,

        FALSE::BOOLEAN AS liked  , tag, is_c2c, is_w2, is_staffing, is_sponsored, is_h1b_sponsored, is_university_job, is_startup_job,
        is_non_profit_job, is_contract_job, is_freelance_job, is_prime_vendor, is_contract_to_hire, is_datacenter_job,
		is_opt_cpt, is_tn_visa, is_e3_visa, is_j1_visa, is_green_card
	FROM t_jobs_filtered j
    --FROM t_jobs_scored j
    ;

	SELECT COUNT(*) INTO p_total_count_op FROM final_results;

    -- Sorting & pagination
    DROP TABLE IF EXISTS sorted_results;
    EXECUTE format(
    'CREATE TEMP TABLE sorted_results AS
     SELECT * FROM final_results
     ORDER BY %s, post_date DESC NULLS LAST, raw_job_pk ASC',
    CASE WHEN v_sort_col = 'post_date'    THEN format('post_date %s',    v_sort_dir)
        WHEN v_sort_col = 'salary_min'   THEN format('salary_min %s',   v_sort_dir)
        WHEN v_sort_col = 'salary_max'   THEN format('salary_max %s',   v_sort_dir)
        WHEN v_sort_col = 'match_score'  THEN format('match_score %s',  v_sort_dir)
        WHEN v_sort_col = 'company_name' THEN format('company_name %s', v_sort_dir)
        WHEN v_sort_col = 'job_title'    THEN format('job_title %s',    v_sort_dir)
        ELSE format('post_date %s', v_sort_dir)
    END
);

    IF p_result_io IS NULL THEN
        p_result_io := 'p_result_io';
    END IF;

    OPEN p_result_io FOR
        SELECT *
        FROM sorted_results
        OFFSET (p_page_no-1)*p_page_size
		FETCH NEXT p_page_size ROWS ONLY;

    p_status_id_op := TRUE;
    p_status_remarks_op := 'Jobs fetched successfully';
EXCEPTION WHEN OTHERS THEN
    p_status_id_op := FALSE;
    p_status_remarks_op := SQLERRM;
    RAISE NOTICE 'fdw_bg.get_jobs error: %', SQLERRM;
END;
$BODY$;
ALTER PROCEDURE api.get_jobs(bigint, smallint, text, text, text, integer, integer, text[], text[], text[], numeric, numeric, numeric, text[], text[], integer[], smallint, smallint, integer, integer, integer[], text[], bigint[], integer, text[], text[], boolean, integer[], refcursor)
    OWNER TO postgres;

