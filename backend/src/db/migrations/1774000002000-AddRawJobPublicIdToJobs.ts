import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRawJobPublicIdToJobs1774000002000 implements MigrationInterface {
    name = 'AddRawJobPublicIdToJobs1774000002000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
      ALTER TABLE "cp"."jobs"
        ADD COLUMN IF NOT EXISTS "raw_job_public_id" varchar(36) NULL
    `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
      ALTER TABLE "cp"."jobs"
        DROP COLUMN IF EXISTS "raw_job_public_id"
    `);
    }
}
