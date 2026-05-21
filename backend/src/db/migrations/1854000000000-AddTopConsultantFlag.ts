import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTopConsultantFlag1854000000000 implements MigrationInterface {
  name = 'AddTopConsultantFlag1854000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "cp"."consultant_profiles"
      ADD COLUMN IF NOT EXISTS "is_top_consultant" boolean NOT NULL DEFAULT false
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."consultant_profiles"
      ADD COLUMN IF NOT EXISTS "top_consultant_sort_order" integer
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "cp"."consultant_profiles"
      DROP COLUMN IF EXISTS "top_consultant_sort_order"
    `);

    await queryRunner.query(`
      ALTER TABLE "cp"."consultant_profiles"
      DROP COLUMN IF EXISTS "is_top_consultant"
    `);
  }
}
