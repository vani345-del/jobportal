import {connectionSource as AppDataSource} from './src/db/datasource';
async function main(){
  await AppDataSource.initialize();
  const cols = await AppDataSource.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='md' AND table_name='templates' LIMIT 10`);
  console.log('Columns:', cols.map((c: any) => c.column_name).join(', '));
  // Look for the education body HTML - find 'education-item' in the HTML body (not CSS)
  // We need to find the first occurrence after </style>
  const r=await AppDataSource.query(`
    SELECT template_name,
      substr(html_code, 
        strpos(substr(html_code, strpos(html_code, '</style>')), 'education-item') + strpos(html_code, '</style>') - 1 - 50, 
        800
      ) as ctx 
    FROM md.templates 
    WHERE template_name IN ('Modern US Tech', 'Full Stack Portfolio')
  `);
  r.forEach((row: any) => {
    console.log('=== ' + row.template_name + ' ===');
    console.log(row.ctx);
    console.log('');
  });
  await AppDataSource.destroy();
}
main().catch(e=>{console.error(e);process.exit(1);});
