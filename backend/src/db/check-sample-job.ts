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

async function checkJob() {
  await AppDataSource.initialize();
  const result = await AppDataSource.query('SELECT * FROM api.raw_jobs LIMIT 1');
  console.log('Sample Job:', JSON.stringify(result[0], null, 2));
  await AppDataSource.destroy();
}

checkJob().catch(console.error);
