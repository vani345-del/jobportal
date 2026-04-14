import pg from 'pg';
import Stripe from 'stripe';
const { Client } = pg;
const client = new Client({ connectionString: 'postgresql://postgres:fbeViCgWXSXlxosMKYopIqdwmOHVJVIP@turntable.proxy.rlwy.net:47103/career-panda' });
await client.connect();
const res = await client.query("SELECT value FROM md.config_keys WHERE key = 'STRIPE_SECRET_KEY'");
const key = res.rows[0]?.value?.trim();
console.log('Key:', key ? key.slice(0,12)+'...' : 'NOT FOUND');
await client.end();
if (!key) process.exit(1);
const stripe = new Stripe(key);
try {
  const acct = await stripe.accounts.create({ type: 'express', email: 'test@careerpanda.com', tos_acceptance: { service_agreement: 'recipient' }, capabilities: { transfers: { requested: true } } });
  console.log('SUCCESS:', acct.id);
  await stripe.accounts.del(acct.id);
  console.log('Cleaned up test account');
} catch(e) { console.log('ERROR:', e.message); }
