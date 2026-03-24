
import { connectionSource } from './src/db/datasource';

async function listCompanies() {
  try {
    console.log('Initializing connection...');
    await connectionSource.initialize();
    console.log('Connected!');

    const companies = await connectionSource.query('SELECT id, company_name FROM api.companies LIMIT 20');
    console.log('Companies found:', JSON.stringify(companies, null, 2));

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await connectionSource.destroy();
  }
}

listCompanies();
