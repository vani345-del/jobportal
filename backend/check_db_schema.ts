
import { connectionSource } from './src/db/datasource';

async function listCompanies() {
  try {
    console.log('Initializing connection...');
    await connectionSource.initialize();
    console.log('Connected!');

    // Get table schema
    const columns = await connectionSource.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'api' AND table_name = 'companies'
    `);
    console.log('Table columns:', JSON.stringify(columns, null, 2));

    const companies = await connectionSource.query('SELECT * FROM api.companies LIMIT 5');
    console.log('Sample rows:', JSON.stringify(companies, null, 2));

  } catch (err) {
    console.error('Error during execution:', err);
  } finally {
    try {
      await connectionSource.destroy();
    } catch {}
  }
}

listCompanies();
