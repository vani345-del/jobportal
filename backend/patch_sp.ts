import { Client } from 'pg';

async function run() {
    const client = new Client({ connectionString: 'postgresql://postgres:fbeViCgWXSXlxosMKYopIqdwmOHVJVIP@turntable.proxy.rlwy.net:47103/career-panda' });
    await client.connect();
    
    const patchSql = `
CREATE OR REPLACE PROCEDURE api.get_companies_listing(
  OUT p_total_count_op integer, 
  OUT p_status_id_op boolean, 
  OUT p_status_remarks_op character varying, 
  IN p_user_id bigint, 
  IN p_page_no integer DEFAULT 1, 
  IN p_page_size integer DEFAULT 20, 
  IN p_search text DEFAULT ''::text, 
  IN p_industry text DEFAULT ''::text, 
  IN p_featured boolean DEFAULT NULL::boolean, 
  IN p_sort_column text DEFAULT ''::text, 
  IN p_sort_order text DEFAULT 'DESC'::text, 
  IN p_location text DEFAULT ''::text,
  IN p_job_title text DEFAULT ''::text,
  IN p_job_domains text DEFAULT ''::text,
  INOUT p_result_io refcursor DEFAULT NULL::refcursor
)
 LANGUAGE plpgsql
AS $procedure$
DECLARE
    v_pg_exception_context TEXT;
    v_start_time TIMESTAMP := clock_timestamp();
    v_total_records BIGINT := 0;
BEGIN

	IF NOT EXISTS (SELECT 1 FROM cp.users u WHERE u.id = p_user_id) THEN
        p_total_count_op := 0;
        p_status_id_op := TRUE;
        p_status_remarks_op := 'No data: user not found.';

        OPEN p_result_io FOR
        SELECT NULL::INT AS id, NULL::VARCHAR AS company_name, NULL::TEXT AS logo_url, NULL::TEXT AS industry, NULL::VARCHAR AS company_type,
            NULL::TEXT AS about_company, NULL::TEXT AS website, NULL::TEXT AS career_page, NULL::INT AS company_size, NULL::BOOLEAN AS featured,
            NULL::BIGINT AS job_count, NULL::TIMESTAMP  AS created_on
        WHERE FALSE;

        RETURN;
    END IF;

    DROP TABLE IF EXISTS tmp_company_counts, tmp_companies_filtered, tmp_companies_enriched, tmp_companies_sorted;

    CREATE TEMP TABLE tmp_company_counts AS
    SELECT r.our_company_id::INT AS company_id, COUNT(*)::BIGINT      AS job_count
    FROM api.raw_jobs r
    WHERE r.status IS TRUE
      AND r.our_company_id IS NOT NULL
      AND (COALESCE(NULLIF(p_location, ''), '') = '' OR TRIM(COALESCE(r.city, '') || ', ' || COALESCE(r.country, '')) ILIKE '%' || p_location || '%')
      AND (COALESCE(NULLIF(p_job_title, ''), '') = '' OR r.job_title ILIKE '%' || p_job_title || '%')
      AND (COALESCE(NULLIF(p_job_domains, ''), '') = '' OR r.job_domain = ANY(string_to_array(p_job_domains, ',')))
    GROUP BY r.our_company_id;

    CREATE TEMP TABLE tmp_companies_filtered AS
    SELECT c.id, c.company_name, c.logo_url, c.industry_id::text industry, c.company_type, c.about_company, c.website, c.career_page, c.company_size, c.featured, c.created_on
    FROM api.companies c
    WHERE(COALESCE(NULLIF(p_search, ''), '') = ''
          OR c.company_name ILIKE '%' || p_search || '%'
          OR c.industry_id::text ILIKE '%' || p_search || '%'
          OR c.about_company ILIKE '%' || p_search || '%'
          OR c.website ILIKE '%' || p_search || '%'
          OR c.company_type ILIKE '%' || p_search || '%')
      AND (COALESCE(NULLIF(p_industry, ''), '') = '' OR c.industry_id::text ILIKE '%' || p_industry || '%')
      AND (p_featured IS NULL OR c.featured = p_featured);

    CREATE TEMP TABLE tmp_companies_enriched AS
    SELECT f.*, COALESCE(jc.job_count, 0) AS job_count
    FROM tmp_companies_filtered f
    LEFT JOIN tmp_company_counts jc ON jc.company_id = f.id
    WHERE (
       (COALESCE(NULLIF(p_location, ''), '') = '' AND COALESCE(NULLIF(p_job_title, ''), '') = '' AND COALESCE(NULLIF(p_job_domains, ''), '') = '')
       OR jc.job_count > 0
    );

	CREATE TEMP TABLE tmp_companies_sorted AS
	SELECT id, company_name, logo_url, industry, company_type, about_company, website, career_page, company_size, featured, job_count, created_on
	FROM tmp_companies_enriched
	ORDER BY
	CASE WHEN p_sort_column = 'created_on' AND p_sort_order = 'DESC' THEN created_on END DESC,
    CASE WHEN p_sort_column = 'created_on' AND p_sort_order = 'ASC'  THEN created_on END ASC,

    CASE WHEN p_sort_column = 'company_name' AND p_sort_order = 'DESC' THEN company_name END DESC,
    CASE WHEN p_sort_column = 'company_name' AND p_sort_order = 'ASC'  THEN company_name END ASC,

    CASE WHEN p_sort_column = 'job_count' AND p_sort_order = 'DESC' THEN job_count END DESC,
    CASE WHEN p_sort_column = 'job_count' AND p_sort_order = 'ASC'  THEN job_count END ASC,

    CASE WHEN p_sort_column = 'featured' AND p_sort_order = 'DESC' THEN featured END DESC,
    CASE WHEN p_sort_column = 'featured' AND p_sort_order = 'ASC'  THEN featured END ASC,

    CASE WHEN p_sort_column = 'company_size' AND p_sort_order = 'DESC' THEN company_size END DESC,
    CASE WHEN p_sort_column = 'company_size' AND p_sort_order = 'ASC'  THEN company_size END ASC,

    CASE WHEN p_sort_column = 'industry' AND p_sort_order = 'DESC' THEN industry END DESC,
    CASE WHEN p_sort_column = 'industry' AND p_sort_order = 'ASC'  THEN industry END ASC,
    id DESC;

	OPEN p_result_io FOR
	SELECT id, company_name, logo_url, industry, company_type, about_company, website, career_page, company_size, featured, job_count, created_on
	FROM tmp_companies_sorted
	OFFSET (p_page_no - 1) * p_page_size
	FETCH NEXT p_page_size ROWS ONLY;

	p_status_id_op := TRUE;
	p_status_remarks_op := 'Companies list fetched successfully.';

END;
$procedure$;`;

    try {
        await client.query('BEGIN');
        await client.query(patchSql);
        await client.query('COMMIT');
        console.log('SUCCESS: Patched api.get_companies_listing procedure.');
    } catch(e) { 
        await client.query('ROLLBACK');
        console.error(e); 
    }
    await client.end();
}
run();
