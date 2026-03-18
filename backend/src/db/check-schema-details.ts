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

async function checkSchemaDetails() {
  await AppDataSource.initialize();
  
  // Get columns of cp.jobs
  const cpJobsCols = await AppDataSource.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'cp' AND table_name = 'jobs'");
  console.log('cp.jobs columns:', cpJobsCols);

  // Get columns of api.raw_jobs
  const apiRawJobsCols = await AppDataSource.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'api' AND table_name = 'raw_jobs'");
  console.log('api.raw_jobs columns:', apiRawJobsCols);

  await AppDataSource.destroy();
}

checkSchemaDetails().catch(console.error);
