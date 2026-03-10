import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateJobMatchResultsTable1773000000000 implements MigrationInterface {
    name = 'CreateJobMatchResultsTable1773000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS "cp"."job_match_results" (
                "id" bigserial NOT NULL,
                "user_id" bigint NOT NULL,
                "resume_id" bigint,
                "job_id" bigint,
                "job_title" varchar(300),
                "company_name" varchar(300),
                "job_description" text,
                "job_description_source" varchar(20) DEFAULT 'manual',
                "match_score" integer,
                "skill_match_score" integer,
                "experience_match_score" integer,
                "keyword_match_score" integer,
                "ai_analysis" jsonb,
                "status" varchar(20) DEFAULT 'pending',
                "is_viewed" boolean DEFAULT false,
                "is_saved" boolean DEFAULT false,
                "is_applied" boolean DEFAULT false,
                "is_shared" boolean DEFAULT false,
                "created_on" timestamp NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
                "updated_on" timestamp,
                CONSTRAINT "PK_job_match_results" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_job_match_results_user_id" ON "cp"."job_match_results" ("user_id")`,
        );
        await queryRunner.query(
            `CREATE INDEX IF NOT EXISTS "IDX_job_match_results_user_created" ON "cp"."job_match_results" ("user_id", "created_on" DESC)`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS "cp"."job_match_results"`);
    }
}
