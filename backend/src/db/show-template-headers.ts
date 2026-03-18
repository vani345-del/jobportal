import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config();

const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  synchronize: false,
  logging: false,
  entities: [],
  ssl: { rejectUnauthorized: false },
});

async function showTemplateHeaders() {
  await AppDataSource.initialize();
  const qr = AppDataSource.createQueryRunner();
  await qr.connect();

  try {
    const rows = await qr.query(
      `SELECT id, template_name, SUBSTRING(html_code, 1, 1000) as preview, (html_code LIKE '%{{headline}}%') as has_headline
       FROM md.templates WHERE template_type_id = 1 ORDER BY id`
    );
    rows.forEach((r: any) => {
      console.log(`\n=== ID:${r.id} "${r.template_name}" has_headline:${r.has_headline} ===`);
      console.log(r.preview);
      console.log('---');
    });
  } finally {
    await qr.release();
    await AppDataSource.destroy();
  }
}

showTemplateHeaders().catch(console.error);
