import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddVersionColumnsToResumes1775000000000 implements MigrationInterface {
    name = 'AddVersionColumnsToResumes1775000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."resumes"
            ADD COLUMN IF NOT EXISTS "is_version" boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS "parent_resume_id" bigint NULL,
            ADD COLUMN IF NOT EXISTS "version_name" varchar(150) NULL,
            ADD COLUMN IF NOT EXISTS "version_description" text NULL
        `);

        await queryRunner.query(`
            ALTER TABLE "cp"."resumes"
            ADD CONSTRAINT "fk_resumes_parent_resume_id"
            FOREIGN KEY ("parent_resume_id")
            REFERENCES "cp"."resumes"("id")
            ON DELETE SET NULL
            NOT VALID
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS "idx_resumes_parent_resume_id"
            ON "cp"."resumes" ("parent_resume_id")
            WHERE "is_version" = true
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "cp"."idx_resumes_parent_resume_id"`);
        await queryRunner.query(`ALTER TABLE "cp"."resumes" DROP CONSTRAINT IF EXISTS "fk_resumes_parent_resume_id"`);
        await queryRunner.query(`
            ALTER TABLE "cp"."resumes"
            DROP COLUMN IF EXISTS "version_description",
            DROP COLUMN IF EXISTS "version_name",
            DROP COLUMN IF EXISTS "parent_resume_id",
            DROP COLUMN IF EXISTS "is_version"
        `);
    }
}
