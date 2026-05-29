// Quick read-only inspection of which template the campaign system
// will pick up at send time. Mirrors the lookup in
// `EmailTemplateService.getTemplate('CAMPAIGN_EMAIL', 'CAMPAIGN')`.
const { Client } = require('pg');

(async () => {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL not set'); process.exit(1);
  }
  const client = new Client({ connectionString: url });
  await client.connect();

  console.log('--- Templates with custom_tag=CAMPAIGN_EMAIL ---');
  // First inspect column names so we don't guess.
  const cols = await client.query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema='md' AND table_name='templates'
    ORDER BY ordinal_position
  `);
  console.log('Columns on md.templates:', cols.rows.map((c) => c.column_name).join(', '));

  const r = await client.query(`
    SELECT *
    FROM md.templates
    WHERE LOWER(TRIM(custom_tag)) = 'campaign_email'
    ORDER BY status DESC NULLS LAST, updated_on DESC NULLS LAST
  `);
  for (const row of r.rows) {
    // Trim the html_code for readability.
    if (row.html_code) {
      row.html_preview = String(row.html_code).slice(0, 200);
      row.html_length = String(row.html_code).length;
      delete row.html_code;
    }
    console.log(JSON.stringify(row, null, 2));
  }
  if (r.rows.length === 0) {
    console.log('(no rows — campaign send would FAIL with "No active template found")');
  }

  await client.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
