import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMissingColumnsToJobMatchResults1773100000000 implements MigrationInterface {
    name = 'AddMissingColumnsToJobMatchResults1773100000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."job_match_results"
                ADD COLUMN IF NOT EXISTS "job_title" varchar(300),
                ADD COLUMN IF NOT EXISTS "company_name" varchar(300),
                ADD COLUMN IF NOT EXISTS "job_description" text,
                ADD COLUMN IF NOT EXISTS "job_description_source" varchar(20) DEFAULT 'manual'
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."job_match_results"
                DROP COLUMN IF EXISTS "job_title",
                DROP COLUMN IF EXISTS "company_name",
                DROP COLUMN IF EXISTS "job_description",
                DROP COLUMN IF EXISTS "job_description_source"
        `);
    }
}
