import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWorkModeAndIndustryIdToJobs1779000000000 implements MigrationInterface {
    name = 'AddWorkModeAndIndustryIdToJobs1779000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."jobs"
                ADD COLUMN IF NOT EXISTS "work_mode" varchar(50) NULL,
                ADD COLUMN IF NOT EXISTS "industry_id" integer NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."jobs"
                DROP COLUMN IF EXISTS "work_mode",
                DROP COLUMN IF EXISTS "industry_id"
        `);
    }
}
