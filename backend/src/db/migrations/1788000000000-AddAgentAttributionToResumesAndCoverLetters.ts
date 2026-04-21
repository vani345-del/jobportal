import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAgentAttributionToResumesAndCoverLetters1788000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE cp.resumes
      ADD COLUMN IF NOT EXISTS acted_by_agent_id bigint
    `);

    await queryRunner.query(`
      ALTER TABLE cp.cover_letters
      ADD COLUMN IF NOT EXISTS acted_by_agent_id bigint
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_resumes_user_agent_created_on
      ON cp.resumes (user_id, acted_by_agent_id, created_on DESC)
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_cover_letters_user_agent_created_on
      ON cp.cover_letters (user_id, acted_by_agent_id, created_on DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS cp.idx_cover_letters_user_agent_created_on
    `);

    await queryRunner.query(`
      DROP INDEX IF EXISTS cp.idx_resumes_user_agent_created_on
    `);

    await queryRunner.query(`
      ALTER TABLE cp.cover_letters
      DROP COLUMN IF EXISTS acted_by_agent_id
    `);

    await queryRunner.query(`
      ALTER TABLE cp.resumes
      DROP COLUMN IF EXISTS acted_by_agent_id
    `);
  }
}
