import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config();

const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  synchronize: false,
  logging: true,
  entities: [],
  ssl: { rejectUnauthorized: false },
});

async function migrateFk() {
  await AppDataSource.initialize();
  
  const queryRunner = AppDataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    console.log('Dropping old foreign key constraint...');
    await queryRunner.query(`
      ALTER TABLE "cp"."report_job" 
      DROP CONSTRAINT IF EXISTS "report_job_job_id_fkey"
    `);

    console.log('Adding new foreign key constraint pointing to api.raw_jobs...');
    await queryRunner.query(`
      ALTER TABLE "cp"."report_job" 
      ADD CONSTRAINT "report_job_job_id_fkey" 
      FOREIGN KEY ("job_id") 
      REFERENCES "api"."raw_jobs"("id")
    `);

    await queryRunner.commitTransaction();
    console.log('✅ Migration successful!');
  } catch (error) {
    await queryRunner.rollbackTransaction();
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    await queryRunner.release();
    await AppDataSource.destroy();
  }
}

migrateFk().catch(console.error);
