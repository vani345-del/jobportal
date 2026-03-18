import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStatusToResumes1776000000000 implements MigrationInterface {
    name = 'AddStatusToResumes1776000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."resumes"
            ADD COLUMN IF NOT EXISTS "status" varchar(20) NOT NULL DEFAULT 'draft'
        `);

        // Mark existing resumes that have a pdf_path as completed
        await queryRunner.query(`
            UPDATE "cp"."resumes"
            SET "status" = 'completed'
            WHERE "pdf_path" IS NOT NULL AND "pdf_path" != ''
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."resumes"
            DROP COLUMN IF EXISTS "status"
        `);
    }
}
