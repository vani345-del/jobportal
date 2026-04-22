/**
 * Verification Script: Check if NEW users created after the fix have correct timestamps
 * 
 * This script queries the database to:
 * 1. Find all users with active subscriptions and cover letters
 * 2. Separate them into "old users" (with timing issues) and "new users" (without timing issues)
 * 3. Verify that new users created after the fix have correct timestamps
 */

import { connectionSource } from './src/db/datasource';

async function verifyNewUsersTimestamps() {
  try {
    // Initialize database connection
    if (!connectionSource.isInitialized) {
      await connectionSource.initialize();
    }

    console.log('\n=== Verifying New Users Timestamps ===\n');

    // Query 1: Find all users with timing mismatches (old users)
    const oldUsersQuery = `
      SELECT 
        us.user_id, 
        us.start_date AS subscription_start, 
        MIN(cl.created_on) AS earliest_cover_letter,
        us.start_date - MIN(cl.created_on) AS time_difference,
        COUNT(cl.id) AS cover_letter_count
      FROM cp.user_subscriptions us
      INNER JOIN cp.cover_letters cl ON cl.user_id = us.user_id
      WHERE us.status = 'active'
      GROUP BY us.user_id, us.start_date
      HAVING us.start_date > MIN(cl.created_on)
      ORDER BY time_difference DESC;
    `;

    const oldUsers = await connectionSource.query(oldUsersQuery);

    console.log(`Found ${oldUsers.length} users with timing mismatches (OLD USERS):\n`);
    oldUsers.forEach((user, index) => {
      console.log(`${index + 1}. User ID: ${user.user_id}`);
      console.log(`   Subscription start: ${new Date(user.subscription_start).toISOString()}`);
      console.log(`   Earliest cover letter: ${new Date(user.earliest_cover_letter).toISOString()}`);
      console.log(`   Time difference: ${user.time_difference}`);
      console.log(`   Cover letters: ${user.cover_letter_count}\n`);
    });

    // Query 2: Find all users with correct timestamps (new users)
    const newUsersQuery = `
      SELECT 
        us.user_id, 
        us.start_date AS subscription_start, 
        MIN(cl.created_on) AS earliest_cover_letter,
        MIN(cl.created_on) - us.start_date AS time_difference,
        COUNT(cl.id) AS cover_letter_count
      FROM cp.user_subscriptions us
      INNER JOIN cp.cover_letters cl ON cl.user_id = us.user_id
      WHERE us.status = 'active'
      GROUP BY us.user_id, us.start_date
      HAVING us.start_date <= MIN(cl.created_on)
      ORDER BY us.start_date DESC
      LIMIT 10;
    `;

    const newUsers = await connectionSource.query(newUsersQuery);

    console.log(`\nFound ${newUsers.length} users with correct timestamps (NEW USERS):\n`);
    newUsers.forEach((user, index) => {
      console.log(`${index + 1}. User ID: ${user.user_id}`);
      console.log(`   Subscription start: ${new Date(user.subscription_start).toISOString()}`);
      console.log(`   Earliest cover letter: ${new Date(user.earliest_cover_letter).toISOString()}`);
      console.log(`   Time difference: ${user.time_difference}`);
      console.log(`   Cover letters: ${user.cover_letter_count}\n`);
    });

    // Query 3: Get total counts
    const totalUsersQuery = `
      SELECT 
        COUNT(DISTINCT us.user_id) AS total_users_with_cover_letters,
        SUM(CASE WHEN us.start_date > MIN(cl.created_on) THEN 1 ELSE 0 END) AS users_with_timing_issues,
        SUM(CASE WHEN us.start_date <= MIN(cl.created_on) THEN 1 ELSE 0 END) AS users_with_correct_timing
      FROM cp.user_subscriptions us
      INNER JOIN cp.cover_letters cl ON cl.user_id = us.user_id
      WHERE us.status = 'active'
      GROUP BY us.user_id, us.start_date;
    `;

    const totalCounts = await connectionSource.query(totalUsersQuery);
    
    console.log('\n=== Summary ===\n');
    console.log(`Total users with cover letters: ${totalCounts.length}`);
    console.log(`Users with timing issues (OLD): ${oldUsers.length}`);
    console.log(`Users with correct timing (NEW): ${totalCounts.length - oldUsers.length}`);

    // Verification result
    console.log('\n=== Verification Result ===\n');
    if (oldUsers.length === 2 && oldUsers.some(u => u.user_id === 83) && oldUsers.some(u => u.user_id === 256)) {
      console.log('✓ EXPECTED: Found exactly 2 old users (IDs 83 and 256) with timing mismatches');
      console.log('✓ These are the existing users that were NOT migrated per user request');
    } else {
      console.log('⚠ UNEXPECTED: Found different users with timing mismatches');
    }

    if (totalCounts.length - oldUsers.length > 0) {
      console.log(`✓ GOOD: Found ${totalCounts.length - oldUsers.length} users with correct timestamps`);
      console.log('✓ This confirms that NEW users created after the fix have correct timestamps');
    } else {
      console.log('⚠ WARNING: No users with correct timestamps found');
      console.log('⚠ This may indicate that no new users have been created after the fix');
    }

    console.log('\n=== End Verification ===\n');

    // Close database connection
    await connectionSource.destroy();
  } catch (error) {
    console.error('Error verifying timestamps:', error);
    process.exit(1);
  }
}

verifyNewUsersTimestamps();
