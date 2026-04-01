import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddResumeOriginAndBackfillExistingResumes1781000000000 implements MigrationInterface {
    name = 'AddResumeOriginAndBackfillExistingResumes1781000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."resumes"
            ADD COLUMN IF NOT EXISTS "resume_origin" varchar(50) NOT NULL DEFAULT 'user_builder'
        `);

        // 1. Classify obvious uploaded resumes.
        await queryRunner.query(`
            UPDATE "cp"."resumes"
            SET "resume_origin" = 'user_upload'
            WHERE COALESCE("is_version", false) = false
              AND COALESCE("is_manual", false) = true
        `);

        // 2. Classify obvious AI-generated resumes.
        await queryRunner.query(`
            UPDATE "cp"."resumes"
            SET "resume_origin" = 'ai_generated'
            WHERE COALESCE("is_version", false) = false
              AND COALESCE("is_manual", false) = false
              AND "job_id" IS NOT NULL
        `);

        // 3. Detect legacy system-created signup placeholders.
        // These were created automatically during signup, usually as empty "My Resume" rows.
        await queryRunner.query(`
            UPDATE "cp"."resumes" r
            SET
                "resume_origin" = 'system_placeholder',
                "is_default" = false
            FROM "cp"."users" u
            WHERE r."user_id" = u."id"
              AND COALESCE(r."is_version", false) = false
              AND COALESCE(r."is_manual", false) = false
              AND r."job_id" IS NULL
              AND COALESCE(r."headline", '') = 'My Resume'
              AND COALESCE(r."version", 1) = 1
              AND COALESCE(r."completeness_percent", 0) = 0
              AND COALESCE(BTRIM(r."about"), '') = ''
              AND COALESCE(BTRIM(r."first_name"), '') = ''
              AND COALESCE(BTRIM(r."last_name"), '') = ''
              AND COALESCE(BTRIM(r."email"), '') = ''
              AND COALESCE(BTRIM(r."mobile_no"), '') = ''
              AND COALESCE(BTRIM(r."linkedin_url"), '') = ''
              AND COALESCE(BTRIM(r."github_url"), '') = ''
              AND COALESCE(BTRIM(r."website_url"), '') = ''
              AND COALESCE(BTRIM(r."city"), '') = ''
              AND COALESCE(BTRIM(r."state"), '') = ''
              AND COALESCE(BTRIM(r."country"), '') = ''
              AND ABS(EXTRACT(EPOCH FROM (r."created_on" - u."created_at"))) <= 3600
              AND NOT EXISTS (SELECT 1 FROM "cp"."experiences" e WHERE e."resume_id" = r."id")
              AND NOT EXISTS (SELECT 1 FROM "cp"."educations" e WHERE e."resume_id" = r."id")
              AND NOT EXISTS (SELECT 1 FROM "cp"."projects" p WHERE p."resume_id" = r."id")
              AND NOT EXISTS (SELECT 1 FROM "cp"."certifications" c WHERE c."resume_id" = r."id")
              AND NOT EXISTS (SELECT 1 FROM "cp"."publications" p WHERE p."resume_id" = r."id")
              AND NOT EXISTS (SELECT 1 FROM "cp"."profile_skills" ps WHERE ps."resume_id" = r."id")
        `);

        // 4. Propagate origin to version rows from their parent resume when available.
        await queryRunner.query(`
            UPDATE "cp"."resumes" child
            SET "resume_origin" = parent."resume_origin"
            FROM "cp"."resumes" parent
            WHERE COALESCE(child."is_version", false) = true
              AND child."parent_resume_id" = parent."id"
        `);

        // 5. Fallback classification for any remaining version rows without a parent match.
        await queryRunner.query(`
            UPDATE "cp"."resumes"
            SET "resume_origin" = CASE
                WHEN COALESCE("is_manual", false) = true THEN 'user_upload'
                WHEN "job_id" IS NOT NULL THEN 'ai_generated'
                ELSE 'user_builder'
            END
            WHERE COALESCE("is_version", false) = true
              AND COALESCE("resume_origin", '') NOT IN ('system_placeholder', 'user_builder', 'user_upload', 'ai_generated')
        `);

        // 6. Safety cleanup: system placeholders must never remain default.
        await queryRunner.query(`
            UPDATE "cp"."resumes"
            SET "is_default" = false
            WHERE "resume_origin" = 'system_placeholder'
              AND COALESCE("is_default", false) = true
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."resumes"
            DROP COLUMN IF EXISTS "resume_origin"
        `);
    }
}
