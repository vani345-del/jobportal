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

async function verifyFix() {
  await AppDataSource.initialize();
  
  try {
    // Try to insert a report for job ID 112 (which should now work)
    console.log('Inserting test report for job 112...');
    const result = await AppDataSource.query(`
      INSERT INTO "cp"."report_job"("user_id", "job_id", "report_reason") 
      VALUES (55, 112, 'Verification Test - FK Fix') 
      RETURNING id, reported_on
    `);
    console.log('✅ Insertion successful:', result);

    // Clean up test data
    console.log('Cleaning up test data...');
    await AppDataSource.query('DELETE FROM "cp"."report_job" WHERE id = $1', [result[0].id]);
    console.log('✅ Cleanup successful!');

  } catch (error) {
    console.error('❌ Verification failed:', error);
  } finally {
    await AppDataSource.destroy();
  }
}

verifyFix().catch(console.error);
