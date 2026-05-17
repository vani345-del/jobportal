import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCategoryToProfileSkill1772509908481 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cp"."profile_skills" ADD COLUMN IF NOT EXISTS "resume_category" character varying`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cp"."profile_skills" DROP COLUMN "resume_category"`,
    );
  }
}
