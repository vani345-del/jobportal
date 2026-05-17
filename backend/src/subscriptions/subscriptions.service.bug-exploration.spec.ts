import { DataSource } from 'typeorm';
import { connectionSource } from '../db/datasource';
import * as fc from 'fast-check';

/**
 * Bug Condition Exploration Test
 *
 * **Validates: Requirements 1.1, 1.2, 1.3, 1.4**
 *
 * This property-based test explores the subscription timing bug in EXISTING data.
 *
 * **IMPORTANT**: This test is designed to run on the UNFIXED database BEFORE migration.
 * It is EXPECTED TO FAIL, which confirms the bug exists in production data.
 *
 * **Bug Condition**:
 * Subscription start_date was set using JavaScript new Date() (timezone conversion)
 * while cover letter created_on uses database CURRENT_TIMESTAMP (pure UTC).
 * This creates temporal paradoxes where cover letters appear to be created BEFORE
 * the subscription started.
 *
 * **Property**: For all users with active subscriptions who have created cover letters,
 * subscription.start_date <= MIN(coverLetter.created_on)
 *
 * **Expected Outcome**: Test FAILS with counterexamples showing users where
 * subscription.start_date > earliest cover letter created_on
 */
describe('Bug Condition Exploration - Subscription Timestamp Synchronization', () => {
  let dataSource: DataSource;

  beforeAll(async () => {
    // Initialize database connection
    if (!connectionSource.isInitialized) {
      await connectionSource.initialize();
    }
    dataSource = connectionSource;
  });

  afterAll(async () => {
    // Close database connection
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  /**
   * Property 1: Bug Condition - Subscription Start Date Synchronization
   *
   * **Validates: Requirements 1.1, 1.2, 1.3, 1.4**
   *
   * For any user with an active subscription who has created cover letters,
   * the subscription start_date MUST be less than or equal to the earliest
   * cover letter created_on timestamp.
   *
   * **EXPECTED**: This test FAILS on unfixed database, surfacing counterexamples
   * that demonstrate the bug exists in production data.
   */
  it('Property 1: subscription.start_date <= MIN(coverLetter.created_on) for all users with active subscriptions', async () => {
    // Query to identify affected users
    const affectedUsersQuery = `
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

    const affectedUsers = await dataSource.query(affectedUsersQuery);

    // Document counterexamples found
    if (affectedUsers.length > 0) {
      console.log('\n=== BUG CONDITION COUNTEREXAMPLES FOUND ===\n');
      console.log(
        `Found ${affectedUsers.length} users with subscription timing mismatches:\n`,
      );

      affectedUsers.forEach((user, index) => {
        const subscriptionStart = new Date(user.subscription_start);
        const earliestCoverLetter = new Date(user.earliest_cover_letter);
        const timeDiffMs =
          subscriptionStart.getTime() - earliestCoverLetter.getTime();
        const timeDiffHours = (timeDiffMs / (1000 * 60 * 60)).toFixed(2);
        const timeDiffDays = (timeDiffMs / (1000 * 60 * 60 * 24)).toFixed(2);

        console.log(`Counterexample ${index + 1}:`);
        console.log(`  User ID: ${user.user_id}`);
        console.log(
          `  Subscription start_date: ${subscriptionStart.toISOString()}`,
        );
        console.log(
          `  Earliest cover letter created_on: ${earliestCoverLetter.toISOString()}`,
        );
        console.log(
          `  Time difference: ${timeDiffHours} hours (${timeDiffDays} days)`,
        );
        console.log(`  Total cover letters: ${user.cover_letter_count}`);
        console.log(
          `  TEMPORAL PARADOX: Cover letter created ${Math.abs(parseFloat(timeDiffHours))} hours BEFORE subscription started!\n`,
        );
      });

      console.log('=== END COUNTEREXAMPLES ===\n');
    } else {
      console.log('\n=== NO COUNTEREXAMPLES FOUND ===');
      console.log(
        'All users have correct subscription timing (start_date <= earliest cover letter).\n',
      );
    }

    // Property assertion: For all users with active subscriptions and cover letters,
    // subscription.start_date <= MIN(coverLetter.created_on)
    //
    // EXPECTED: This assertion FAILS on unfixed database
    expect(affectedUsers.length).toBe(0);
  }, 30000); // 30 second timeout for database query

  /**
   * Scoped Property-Based Test: Verify timestamp synchronization for sampled users
   *
   * This test uses fast-check to generate test cases by sampling from actual
   * database users with active subscriptions and cover letters.
   */
  it('Property 1 (PBT): For all sampled users, subscription.start_date <= MIN(coverLetter.created_on)', async () => {
    // Get all users with active subscriptions who have created cover letters
    const usersQuery = `
      SELECT DISTINCT us.user_id
      FROM cp.user_subscriptions us
      INNER JOIN cp.cover_letters cl ON cl.user_id = us.user_id
      WHERE us.status = 'active'
      LIMIT 100;
    `;

    const users = await dataSource.query(usersQuery);

    if (users.length === 0) {
      console.log(
        'No users with active subscriptions and cover letters found. Skipping PBT.',
      );
      return;
    }

    console.log(`\nRunning property-based test on ${users.length} users...\n`);

    // Create arbitrary that samples from actual user IDs
    const userIdArbitrary = fc.constantFrom(...users.map((u) => u.user_id));

    // Property: For each user, subscription.start_date <= MIN(coverLetter.created_on)
    await fc.assert(
      fc.asyncProperty(userIdArbitrary, async (userId) => {
        const query = `
          SELECT 
            us.start_date AS subscription_start,
            MIN(cl.created_on) AS earliest_cover_letter
          FROM cp.user_subscriptions us
          INNER JOIN cp.cover_letters cl ON cl.user_id = us.user_id
          WHERE us.user_id = $1 AND us.status = 'active'
          GROUP BY us.start_date;
        `;

        const result = await dataSource.query(query, [userId]);

        if (result.length === 0) {
          return true; // No data for this user, skip
        }

        const subscriptionStart = new Date(result[0].subscription_start);
        const earliestCoverLetter = new Date(result[0].earliest_cover_letter);

        // Property: subscription start must be <= earliest cover letter
        const isValid = subscriptionStart <= earliestCoverLetter;

        if (!isValid) {
          console.log(`\nCounterexample found for User ID ${userId}:`);
          console.log(
            `  Subscription start: ${subscriptionStart.toISOString()}`,
          );
          console.log(
            `  Earliest cover letter: ${earliestCoverLetter.toISOString()}`,
          );
          console.log(
            `  Difference: ${subscriptionStart.getTime() - earliestCoverLetter.getTime()}ms\n`,
          );
        }

        return isValid;
      }),
      { numRuns: Math.min(users.length, 50) }, // Test up to 50 users
    );
  }, 60000); // 60 second timeout for property-based test
});
