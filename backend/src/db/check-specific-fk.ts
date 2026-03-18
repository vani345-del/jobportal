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

async function checkSpecificConstraint() {
  await AppDataSource.initialize();
  
  const result = await AppDataSource.query(`
    SELECT
        ccu.table_schema AS foreign_table_schema,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name 
    FROM 
        information_schema.table_constraints AS tc 
        JOIN information_schema.key_column_usage AS kcu
          ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage AS ccu
          ON ccu.constraint_name = tc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY' 
      AND tc.table_schema = 'cp'
      AND tc.table_name = 'report_job'
      AND kcu.column_name = 'job_id';
  `);
  
  console.log('FK for job_id:', JSON.stringify(result, null, 2));

  // Also check all tables in cp schema
  const tables = await AppDataSource.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'cp'");
  console.log('Tables in cp schema:', tables.map((t: any) => t.table_name));

  await AppDataSource.destroy();
}

checkSpecificConstraint().catch(console.error);
