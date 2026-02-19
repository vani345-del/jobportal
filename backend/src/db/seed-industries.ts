import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config();

const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'careerpanda',
  synchronize: false,
  logging: true,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

async function run() {
  await AppDataSource.initialize();

  // 1. Check table structure
  const cols = await AppDataSource.query(
    `SELECT column_name, data_type, is_nullable, character_maximum_length
     FROM information_schema.columns
     WHERE table_schema = 'md' AND table_name = 'industries'
     ORDER BY ordinal_position`
  );
  console.log('industries columns:', JSON.stringify(cols, null, 2));

  // 2. Insert 10 industries
  const industries = [
    { slug: 'technology', name: 'Technology' },
    { slug: 'healthcare', name: 'Healthcare' },
    { slug: 'finance', name: 'Finance & Banking' },
    { slug: 'education', name: 'Education' },
    { slug: 'manufacturing', name: 'Manufacturing' },
    { slug: 'retail', name: 'Retail & E-Commerce' },
    { slug: 'media', name: 'Media & Entertainment' },
    { slug: 'consulting', name: 'Consulting' },
    { slug: 'real-estate', name: 'Real Estate' },
    { slug: 'energy', name: 'Energy & Utilities' },
  ];

  for (const ind of industries) {
    const exists = await AppDataSource.query(
      `SELECT id FROM md.industries WHERE slug = $1`, [ind.slug]
    );
    if (exists.length > 0) {
      console.log(`Skipping "${ind.name}" — already exists`);
      continue;
    }

    // Build insert dynamically based on available columns
    const colNames = cols.map((c: any) => c.column_name);
    const hasSlug = colNames.includes('slug');
    const hasName = colNames.includes('name');
    const hasCreatedOn = colNames.includes('created_on');

    if (hasSlug && hasName && hasCreatedOn) {
      await AppDataSource.query(
        `INSERT INTO md.industries (slug, name, created_on) VALUES ($1, $2, NOW())`,
        [ind.slug, ind.name]
      );
    } else if (hasSlug && hasName) {
      await AppDataSource.query(
        `INSERT INTO md.industries (slug, name) VALUES ($1, $2)`,
        [ind.slug, ind.name]
      );
    } else if (hasName) {
      await AppDataSource.query(
        `INSERT INTO md.industries (name) VALUES ($1)`,
        [ind.name]
      );
    }
    console.log(`Inserted: ${ind.name}`);
  }

  console.log('Done seeding industries.');
  await AppDataSource.destroy();
}

run().catch(e => { console.error(e); process.exit(1); });
