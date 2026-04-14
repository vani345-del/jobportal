import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddConsultantProfileCommissionConfig1783000000000 implements MigrationInterface {
    name = 'AddConsultantProfileCommissionConfig1783000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."consultant_profiles"
            ADD COLUMN IF NOT EXISTS "commission_type" text
        `);

        await queryRunner.query(`
            ALTER TABLE "cp"."consultant_profiles"
            ALTER COLUMN "commission_type" SET DEFAULT 'service'
        `);

        await queryRunner.query(`
            UPDATE "cp"."consultant_profiles"
            SET "commission_type" = 'service'
            WHERE "commission_type" IS NULL
               OR "commission_type" NOT IN ('service', 'consultant_profile')
        `);

        await queryRunner.query(`
            ALTER TABLE "cp"."consultant_profiles"
            ALTER COLUMN "commission_type" SET NOT NULL
        `);

        await queryRunner.query(`
            ALTER TABLE "cp"."consultant_profiles"
            ADD COLUMN IF NOT EXISTS "consultant_profile_commission_percentage" numeric(5,2)
        `);

        await queryRunner.query(`
            UPDATE "cp"."consultant_profiles"
            SET "consultant_profile_commission_percentage" = NULL
            WHERE "consultant_profile_commission_percentage" IS NOT NULL
              AND (
                "consultant_profile_commission_percentage" < 0
                OR "consultant_profile_commission_percentage" > 100
              )
        `);

        await queryRunner.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1
                    FROM pg_constraint
                    WHERE conname = 'chk_consultant_profiles_commission_type'
                ) THEN
                    ALTER TABLE "cp"."consultant_profiles"
                    ADD CONSTRAINT "chk_consultant_profiles_commission_type"
                    CHECK ("commission_type" IN ('service', 'consultant_profile'));
                END IF;
            END $$;
        `);

        await queryRunner.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1
                    FROM pg_constraint
                    WHERE conname = 'chk_consultant_profiles_commission_pct_range'
                ) THEN
                    ALTER TABLE "cp"."consultant_profiles"
                    ADD CONSTRAINT "chk_consultant_profiles_commission_pct_range"
                    CHECK (
                        "consultant_profile_commission_percentage" IS NULL
                        OR (
                            "consultant_profile_commission_percentage" >= 0
                            AND "consultant_profile_commission_percentage" <= 100
                        )
                    );
                END IF;
            END $$;
        `);

        await queryRunner.query(`
            DO $$
            BEGIN
                IF to_regclass('cp.consultant_commission_history') IS NOT NULL THEN
                    ALTER TABLE "cp"."consultant_commission_history"
                    ADD COLUMN IF NOT EXISTS "previous_commission_type" text;

                    ALTER TABLE "cp"."consultant_commission_history"
                    ADD COLUMN IF NOT EXISTS "new_commission_type" text;
                END IF;
            END $$;
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DO $$
            BEGIN
                IF to_regclass('cp.consultant_commission_history') IS NOT NULL THEN
                    ALTER TABLE "cp"."consultant_commission_history"
                    DROP COLUMN IF EXISTS "new_commission_type";

                    ALTER TABLE "cp"."consultant_commission_history"
                    DROP COLUMN IF EXISTS "previous_commission_type";
                END IF;
            END $$;
        `);

        await queryRunner.query(`
            ALTER TABLE "cp"."consultant_profiles"
            DROP CONSTRAINT IF EXISTS "chk_consultant_profiles_commission_pct_range"
        `);

        await queryRunner.query(`
            ALTER TABLE "cp"."consultant_profiles"
            DROP CONSTRAINT IF EXISTS "chk_consultant_profiles_commission_type"
        `);

        await queryRunner.query(`
            ALTER TABLE "cp"."consultant_profiles"
            DROP COLUMN IF EXISTS "consultant_profile_commission_percentage"
        `);

        await queryRunner.query(`
            ALTER TABLE "cp"."consultant_profiles"
            DROP COLUMN IF EXISTS "commission_type"
        `);
    }
}
