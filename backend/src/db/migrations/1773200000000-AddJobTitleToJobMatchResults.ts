import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddJobTitleToJobMatchResults1773200000000 implements MigrationInterface {
    name = 'AddJobTitleToJobMatchResults1773200000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."job_match_results"
                ADD COLUMN IF NOT EXISTS "job_title" varchar(300)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."job_match_results"
                DROP COLUMN IF EXISTS "job_title"
        `);
    }
}
