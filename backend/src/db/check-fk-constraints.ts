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

async function checkConstraints() {
  await AppDataSource.initialize();
  
  // Check foreign key constraints for cp.report_job
  const constraints = await AppDataSource.query(`
    SELECT
        kcu.column_name, 
        ccu.table_schema AS foreign_table_schema,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name 
    FROM 
        information_schema.table_constraints AS tc 
        JOIN information_schema.key_column_usage AS kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage AS ccu
          ON ccu.constraint_name = tc.constraint_name
          AND ccu.table_schema = tc.table_schema
    WHERE tc.constraint_type = 'FOREIGN KEY' 
      AND tc.table_schema = 'cp'
      AND tc.table_name = 'report_job';
  `);
  
  console.log('Constraints:', JSON.stringify(constraints, null, 2));

  // Also check if ID 112 exists in api.raw_jobs if that's what it references
  const jobExists = await AppDataSource.query('SELECT id FROM api.raw_jobs WHERE id = 112');
  console.log('Job 112 in api.raw_jobs:', jobExists);

  await AppDataSource.destroy();
}

checkConstraints().catch(console.error);
