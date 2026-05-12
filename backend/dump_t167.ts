import { DataSource } from "typeorm";
import * as dotenv from "dotenv";
dotenv.config();
const ds = new DataSource({ type: "postgres", url: process.env.DATABASE_URL, schema: "md", ssl: { rejectUnauthorized: false } });
async function main() {
  await ds.initialize();
  const r = await ds.query("SELECT html_code FROM md.templates WHERE template_name='Full Stack Portfolio' AND template_type_id=1");
  const h = r[0].html_code;
  const m = h.match(/<style>([\s\S]*?)<\/style>/);
  if (m) console.log(m[1]);
  await ds.destroy();
}
main().catch(e => { console.error(e); process.exit(1); });
