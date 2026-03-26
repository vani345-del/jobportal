import { connectionSource } from './src/db/datasource';
import * as fs from 'fs';

async function checkOverloads() {
  const lines: string[] = [];
  try {
    await connectionSource.initialize();
    lines.push('Connected!\n');

    const overloads = await connectionSource.query(`
      SELECT 
        p.proname as name,
        pg_get_function_arguments(p.oid) as arguments,
        p.oid::text as oid
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'api' AND p.proname = 'get_companies_listing'
      ORDER BY p.oid
    `);
    
    lines.push(`Total overloads: ${overloads.length}\n`);
    overloads.forEach((o: any, i: number) => {
      lines.push(`\n=== Overload ${i + 1} (oid: ${o.oid}) ===\n`);
      lines.push(o.arguments + '\n');
    });

  } catch (err: any) {
    lines.push('Error: ' + err.message + '\n');
  } finally {
    fs.writeFileSync('sp_overloads.txt', lines.join(''));
    console.log('Written to sp_overloads.txt');
    try { await connectionSource.destroy(); } catch {}
    process.exit(0);
  }
}

checkOverloads();
