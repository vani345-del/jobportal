import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMissingColumnsToJobs1778000000000 implements MigrationInterface {
    name = 'AddMissingColumnsToJobs1778000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."jobs"
                ADD COLUMN IF NOT EXISTS "job_mode" varchar(50) NULL,
                ADD COLUMN IF NOT EXISTS "company_logo_url" text NULL,
                ADD COLUMN IF NOT EXISTS "salary_currency" varchar(10) NULL,
                ADD COLUMN IF NOT EXISTS "work_authorization" varchar(100) NULL,
                ADD COLUMN IF NOT EXISTS "job_category_id" integer NULL,
                ADD COLUMN IF NOT EXISTS "our_company_id" bigint NULL,
                ADD COLUMN IF NOT EXISTS "viewed" boolean DEFAULT false NULL,
                ADD COLUMN IF NOT EXISTS "last_viewed_date" timestamp NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."jobs"
                DROP COLUMN IF EXISTS "job_mode",
                DROP COLUMN IF EXISTS "company_logo_url",
                DROP COLUMN IF EXISTS "salary_currency",
                DROP COLUMN IF EXISTS "work_authorization",
                DROP COLUMN IF EXISTS "job_category_id",
                DROP COLUMN IF EXISTS "our_company_id",
                DROP COLUMN IF EXISTS "viewed",
                DROP COLUMN IF EXISTS "last_viewed_date"
        `);
    }
}
