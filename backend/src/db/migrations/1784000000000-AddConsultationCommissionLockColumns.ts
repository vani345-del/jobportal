import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddConsultationCommissionLockColumns1784000000000
  implements MigrationInterface
{
  name = 'AddConsultationCommissionLockColumns1784000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      ADD COLUMN IF NOT EXISTS "locked_commission_source" text
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      ADD COLUMN IF NOT EXISTS "locked_commission_percentage" numeric(5,2)
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      ADD COLUMN IF NOT EXISTS "locked_admin_commission_amount" numeric(10,2)
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      ADD COLUMN IF NOT EXISTS "locked_consultant_payout_amount" numeric(10,2)
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      ADD COLUMN IF NOT EXISTS "commission_locked_on" timestamptz
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      ADD COLUMN IF NOT EXISTS "commission_lock_version" integer
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'chk_user_consultations_locked_commission_source'
        ) THEN
          ALTER TABLE "cp"."user_consultations"
          ADD CONSTRAINT "chk_user_consultations_locked_commission_source"
          CHECK (
            "locked_commission_source" IS NULL
            OR "locked_commission_source" IN ('service', 'consultant_profile')
          );
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'chk_user_consultations_locked_commission_percentage'
        ) THEN
          ALTER TABLE "cp"."user_consultations"
          ADD CONSTRAINT "chk_user_consultations_locked_commission_percentage"
          CHECK (
            "locked_commission_percentage" IS NULL
            OR (
              "locked_commission_percentage" >= 0
              AND "locked_commission_percentage" <= 100
            )
          );
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'chk_user_consultations_locked_commission_amounts'
        ) THEN
          ALTER TABLE "cp"."user_consultations"
          ADD CONSTRAINT "chk_user_consultations_locked_commission_amounts"
          CHECK (
            (
              "locked_admin_commission_amount" IS NULL
              OR "locked_admin_commission_amount" >= 0
            )
            AND (
              "locked_consultant_payout_amount" IS NULL
              OR "locked_consultant_payout_amount" >= 0
            )
          );
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'chk_user_consultations_commission_lock_version'
        ) THEN
          ALTER TABLE "cp"."user_consultations"
          ADD CONSTRAINT "chk_user_consultations_commission_lock_version"
          CHECK (
            "commission_lock_version" IS NULL
            OR "commission_lock_version" >= 1
          );
        END IF;
      END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      DROP CONSTRAINT IF EXISTS "chk_user_consultations_commission_lock_version"
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      DROP CONSTRAINT IF EXISTS "chk_user_consultations_locked_commission_amounts"
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      DROP CONSTRAINT IF EXISTS "chk_user_consultations_locked_commission_percentage"
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      DROP CONSTRAINT IF EXISTS "chk_user_consultations_locked_commission_source"
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      DROP COLUMN IF EXISTS "commission_lock_version"
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      DROP COLUMN IF EXISTS "commission_locked_on"
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      DROP COLUMN IF EXISTS "locked_consultant_payout_amount"
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      DROP COLUMN IF EXISTS "locked_admin_commission_amount"
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      DROP COLUMN IF EXISTS "locked_commission_percentage"
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."user_consultations"
      DROP COLUMN IF EXISTS "locked_commission_source"
    `);
  }
}
