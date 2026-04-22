import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config();

const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  synchronize: false,
  logging: true,
  ssl: { rejectUnauthorized: false },
});

async function checkSubscription() {
  await AppDataSource.initialize();
  console.log('✅ Database connected\n');

  // Replace with your user ID
  const userId = 256; // Change this to your actual user ID

  // 1. Check active subscription
  const subscription = await AppDataSource.query(`
    SELECT 
      us.id,
      us.user_id,
      us.subscription_id,
      us.start_date,
      us.end_date,
      us.status,
      s.name as plan_name,
      sc.max_cover_letters_per_month
    FROM cp.user_subscriptions us
    JOIN md.subscriptions s ON us.subscription_id = s.id
    LEFT JOIN md.subscription_configurations sc ON s.id = sc.subscription_id
    WHERE us.user_id = $1 AND us.status = 'active'
    ORDER BY us.start_date DESC
    LIMIT 1
  `, [userId]);

  console.log('📋 Active Subscription:');
  console.log(subscription[0]);
  console.log('');

  if (subscription.length === 0) {
    console.log('❌ No active subscription found!');
    await AppDataSource.destroy();
    return;
  }

  const startDate = subscription[0].start_date;
  const maxCoverLetters = subscription[0].max_cover_letters_per_month;

  // 2. Count cover letters created since subscription start
  const coverLetters = await AppDataSource.query(`
    SELECT 
      id,
      title,
      company_name,
      created_on
    FROM cp.cover_letters
    WHERE user_id = $1 AND created_on >= $2
    ORDER BY created_on DESC
  `, [userId, startDate]);

  console.log(`📝 Cover Letters Created Since ${startDate}:`);
  console.log(`   Count: ${coverLetters.length} / ${maxCoverLetters} (limit)`);
  console.log('');

  coverLetters.forEach((cl, index) => {
    console.log(`   ${index + 1}. ID: ${cl.id}, Title: ${cl.title}, Company: ${cl.company_name}`);
    console.log(`      Created: ${cl.created_on}`);
  });

  console.log('');

  // 3. Check if limit is reached
  if (coverLetters.length >= maxCoverLetters) {
    console.log('🚫 LIMIT REACHED! User should be blocked.');
  } else {
    console.log('✅ User can create more cover letters.');
  }

  // 4. Show ALL cover letters (even before subscription)
  const allCoverLetters = await AppDataSource.query(`
    SELECT 
      id,
      title,
      company_name,
      created_on
    FROM cp.cover_letters
    WHERE user_id = $1
    ORDER BY created_on DESC
  `, [userId]);

  console.log('');
  console.log(`📚 ALL Cover Letters (Total: ${allCoverLetters.length}):`);
  allCoverLetters.forEach((cl, index) => {
    const isCountedInLimit = new Date(cl.created_on) >= new Date(startDate);
    console.log(`   ${index + 1}. ID: ${cl.id}, Created: ${cl.created_on} ${isCountedInLimit ? '✅ COUNTED' : '❌ NOT COUNTED (before subscription)'}`);
  });

  await AppDataSource.destroy();
}

checkSubscription().catch((error) => {
  console.error('❌ Error:', error);
  process.exit(1);
});
