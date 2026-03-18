import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPublicIdToRawJobs1774000000000 implements MigrationInterface {
  name = 'AddPublicIdToRawJobs1774000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "api"."raw_jobs"
        ADD COLUMN IF NOT EXISTS "public_id" varchar(36)
    `);
    await queryRunner.query(`
      UPDATE "api"."raw_jobs"
        SET "public_id" = gen_random_uuid()::varchar
        WHERE "public_id" IS NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "api"."raw_jobs"
        ALTER COLUMN "public_id" SET NOT NULL
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_raw_jobs_public_id') THEN
          ALTER TABLE "api"."raw_jobs" ADD CONSTRAINT "uq_raw_jobs_public_id" UNIQUE ("public_id");
        END IF;
      END $$
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "api"."raw_jobs"
        DROP COLUMN IF EXISTS "public_id"
    `);
  }
}
