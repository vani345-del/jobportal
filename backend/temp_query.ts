const {AppDataSource}=require('./src/db/datasource');
async function main(){
  await AppDataSource.initialize();
  const r=await AppDataSource.query(`SELECT html_code FROM md.templates WHERE template_name='Modern US Tech' AND template_type_id=1`);
  const h=r[0].html_code;
  const m=h.match(/<style>([\s\S]*?)<\/style>/);
  if(m)process.stdout.write(m[1]);
  await AppDataSource.destroy();
}
main().catch(e=>{console.error(e);process.exit(1);});
