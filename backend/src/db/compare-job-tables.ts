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

async function compareTables() {
  await AppDataSource.initialize();
  
  // Check if job 112 exists in api.raw_jobs
  const rawJob = await AppDataSource.query('SELECT * FROM api.raw_jobs WHERE id = 112');
  console.log('Job 112 in api.raw_jobs:', rawJob.length > 0 ? 'Exists' : 'NOT FOUND');

  // Check if job 112 exists in cp.jobs
  const cpJob = await AppDataSource.query('SELECT * FROM cp.jobs WHERE id = 112');
  console.log('Job 112 in cp.jobs:', cpJob.length > 0 ? 'Exists' : 'NOT FOUND');

  // Check row count in both
  const rawCount = await AppDataSource.query('SELECT count(*) FROM api.raw_jobs');
  const cpCount = await AppDataSource.query('SELECT count(*) FROM cp.jobs');
  console.log('api.raw_jobs count:', rawCount[0].count);
  console.log('cp.jobs count:', cpCount[0].count);

  await AppDataSource.destroy();
}

compareTables().catch(console.error);
