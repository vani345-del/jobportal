import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPublicIdToCompanies1774000001000 implements MigrationInterface {
  name = 'AddPublicIdToCompanies1774000001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "api"."companies"
        ADD COLUMN IF NOT EXISTS "public_id" varchar(36)
    `);
    await queryRunner.query(`
      UPDATE "api"."companies"
        SET "public_id" = gen_random_uuid()::varchar
        WHERE "public_id" IS NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "api"."companies"
        ALTER COLUMN "public_id" SET NOT NULL
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_companies_public_id') THEN
          ALTER TABLE "api"."companies" ADD CONSTRAINT "uq_companies_public_id" UNIQUE ("public_id");
        END IF;
      END $$
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "api"."companies"
        DROP COLUMN IF EXISTS "public_id"
    `);
  }
}
