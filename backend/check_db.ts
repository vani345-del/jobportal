
import { connectionSource } from './src/db/datasource';

async function listCompanies() {
  try {
    console.log('Initializing connection...');
    await connectionSource.initialize();
    console.log('Connected!');

    const companies = await connectionSource.query('SELECT id, company_name, public_id FROM api.companies LIMIT 20');
    console.log('Companies found:', JSON.stringify(companies, null, 2));

    const checkUuid = '02b3e120-6ef0-4597-b625-09db6e56b580';
    const specific = await connectionSource.query('SELECT id, company_name, public_id FROM api.companies WHERE public_id = $1', [checkUuid]);
    console.log(`Checking specific UUID ${checkUuid}:`, JSON.stringify(specific, null, 2));

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await connectionSource.destroy();
  }
}

listCompanies();
