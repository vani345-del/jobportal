import { MigrationInterface, QueryRunner } from 'typeorm';

export class PatchEventColumnsForAdminManagement1785000000000
  implements MigrationInterface
{
  name = 'PatchEventColumnsForAdminManagement1785000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."events"
      ADD COLUMN IF NOT EXISTS "timezone" varchar(120)
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."events"
      ADD COLUMN IF NOT EXISTS "total_registered" integer DEFAULT 0
    `);

    await queryRunner.query(`
      UPDATE "cp"."events"
      SET "total_registered" = 0
      WHERE "total_registered" IS NULL
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."events"
      ALTER COLUMN "total_registered" SET DEFAULT 0
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."events"
      ADD COLUMN IF NOT EXISTS "media_assets" text[] DEFAULT '{}'::text[]
    `);

    await queryRunner.query(`
      UPDATE "cp"."events"
      SET "media_assets" = '{}'::text[]
      WHERE "media_assets" IS NULL
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "cp"."events"
      ADD COLUMN IF NOT EXISTS "category_ids" bigint[] DEFAULT '{}'::bigint[]
    `);

    await queryRunner.query(`
      UPDATE "cp"."events"
      SET "category_ids" = '{}'::bigint[]
      WHERE "category_ids" IS NULL
    `);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "md"."service_categories"
      ADD COLUMN IF NOT EXISTS "category_type" varchar(50)
    `);

    await queryRunner.query(`
      UPDATE "md"."service_categories"
      SET "category_type" = 'events'
      WHERE LOWER(COALESCE("category_type", '')) = 'event'
    `);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // Intentionally left as a no-op to avoid destructive column drops on shared environments.
  }
}
