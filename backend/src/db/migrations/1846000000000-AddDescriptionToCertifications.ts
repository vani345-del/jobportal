import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDescriptionToCertifications1846000000000 implements MigrationInterface {
  name = 'AddDescriptionToCertifications1846000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" ADD "description" text`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cp"."certifications" DROP COLUMN "description"`,
    );
  }
}
