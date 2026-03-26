import { Client } from 'pg';

async function run() {
    const client = new Client({ connectionString: 'postgresql://postgres:fbeViCgWXSXlxosMKYopIqdwmOHVJVIP@turntable.proxy.rlwy.net:47103/career-panda' });
    await client.connect();
    try {
        await client.query('BEGIN');
        await client.query(`CALL api.get_companies_listing(
          p_total_count_op    => NULL,
          p_status_id_op      => NULL,
          p_status_remarks_op => NULL,
          p_user_id           => 0,
          p_page_no           => 1,
          p_page_size         => 12,
          p_search            => 'Apple',
          p_industry          => '',
          p_featured          => NULL,
          p_sort_column       => 'created_on',
          p_sort_order        => 'DESC',
          p_result_io         => 'cur_companies'
        )`);
        const res = await client.query('FETCH ALL FROM "cur_companies"');
        console.table(res.rows.map(r => ({id: r.id, name: r.company_name, ind: r.industry})));
        await client.query('COMMIT');
    } catch(e) { console.error(e); }
    await client.end();
}
run();
