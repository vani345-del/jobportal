import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveUnusedUserColumns1771300000000 implements MigrationInterface {
  name = 'RemoveUnusedUserColumns1771300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Drop degree column from cp.users
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN IF EXISTS "degree"`
    );

    // Drop field_of_study column from cp.users
    await queryRunner.query(
      `ALTER TABLE "cp"."users" DROP COLUMN IF EXISTS "field_of_study"`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Rollback: Add columns back if needed
    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD COLUMN "degree" character varying`
    );

    await queryRunner.query(
      `ALTER TABLE "cp"."users" ADD COLUMN "field_of_study" character varying`
    );
  }
}
