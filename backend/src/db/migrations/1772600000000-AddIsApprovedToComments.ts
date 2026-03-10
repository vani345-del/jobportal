import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIsApprovedToComments1772600000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE cp.comments
      ADD COLUMN IF NOT EXISTS is_approved boolean NOT NULL DEFAULT true;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE cp.comments
      DROP COLUMN IF EXISTS is_approved;
    `);
  }
}
