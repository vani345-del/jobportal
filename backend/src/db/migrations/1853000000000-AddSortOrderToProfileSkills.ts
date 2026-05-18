import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSortOrderToProfileSkills1853000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE cp.profile_skills
      ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE cp.profile_skills
      DROP COLUMN IF EXISTS sort_order
    `);
  }
}
