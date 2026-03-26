import { DataSource } from 'typeorm';

async function checkSp() {
  const dataSource = new DataSource({
    type: 'postgres',
    url: 'postgres://postgres:postgres@localhost:5432/career_panda_db',
  });
  
  await dataSource.initialize();
  const res = await dataSource.query(`
    SELECT p.proname, pg_get_function_arguments(p.oid) as args
    FROM pg_proc p 
    JOIN pg_namespace n ON p.pronamespace = n.oid 
    WHERE n.nspname = 'api' AND p.proname = 'get_companies_listing';
  `);
  console.log(JSON.stringify(res, null, 2));
  await dataSource.destroy();
}

checkSp();
