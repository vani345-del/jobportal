import { MigrationInterface, QueryRunner } from 'typeorm';

export class EventBookingSchemaHardening1786000000000
  implements MigrationInterface
{
  name = 'EventBookingSchemaHardening1786000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."events"
      ADD COLUMN IF NOT EXISTS "duration_min" integer DEFAULT 60
    `);

    await queryRunner.query(`
      UPDATE "cp"."events"
      SET "duration_min" = 60
      WHERE "duration_min" IS NULL
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."events"
      ALTER COLUMN "duration_min" SET DEFAULT 60
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."event_registrations"
      ADD COLUMN IF NOT EXISTS "user_id" bigint
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."event_registrations"
      ADD COLUMN IF NOT EXISTS "payment_amount" numeric(10, 2) DEFAULT 0
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."event_registrations"
      ADD COLUMN IF NOT EXISTS "locked_price" numeric(10, 2) DEFAULT 0
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."event_registrations"
      ADD COLUMN IF NOT EXISTS "stripe_payment_id" varchar(255)
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."event_registrations"
      ADD COLUMN IF NOT EXISTS "transaction_id" bigint
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."event_registrations"
      ADD COLUMN IF NOT EXISTS "payment_date" timestamptz
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."event_registrations"
      ADD COLUMN IF NOT EXISTS "payment_status" varchar(30) DEFAULT 'pending'
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."event_registrations"
      ADD COLUMN IF NOT EXISTS "registration_status" varchar(30) DEFAULT 'registered'
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."event_registrations"
      ADD COLUMN IF NOT EXISTS "currency" varchar(20) DEFAULT 'USD'
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."event_registrations"
      ADD COLUMN IF NOT EXISTS "time_zone" varchar(120)
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."event_registrations"
      ADD COLUMN IF NOT EXISTS "created_at" timestamptz DEFAULT NOW()
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."event_registrations"
      ADD COLUMN IF NOT EXISTS "updated_at" timestamptz DEFAULT NOW()
    `);

    await queryRunner.query(`
      UPDATE "cp"."event_registrations"
      SET "payment_amount" = COALESCE("payment_amount", 0),
          "locked_price" = COALESCE("locked_price", "payment_amount", 0),
          "payment_status" = COALESCE(NULLIF(TRIM("payment_status"), ''), 'pending'),
          "registration_status" = COALESCE(NULLIF(TRIM("registration_status"), ''), 'registered'),
          "currency" = COALESCE(NULLIF(TRIM("currency"), ''), 'USD'),
          "created_at" = COALESCE("created_at", NOW()),
          "updated_at" = COALESCE("updated_at", NOW())
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_event_registrations_event_id"
      ON "cp"."event_registrations" ("event_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_event_registrations_user_id"
      ON "cp"."event_registrations" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_event_registrations_registration_status"
      ON "cp"."event_registrations" ("registration_status")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_event_registrations_event_user"
      ON "cp"."event_registrations" ("event_id", "user_id")
      WHERE "user_id" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_event_registrations_stripe_payment_id"
      ON "cp"."event_registrations" ("stripe_payment_id")
      WHERE "stripe_payment_id" IS NOT NULL
    `);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // Intentionally left as a no-op to avoid destructive column/index drops in shared environments.
  }
}
