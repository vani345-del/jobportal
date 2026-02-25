import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMyJobsIndexes1709000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add index on user_id for faster user-specific queries
        await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_jobs_user_id 
      ON cp.jobs(user_id);
    `);

        // Add composite index on status fields for tab filtering
        await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_jobs_status_composite 
      ON cp.jobs(user_id, applied, interviewed, offered, rejected);
    `);

        // Add index on updated_on for sorting
        await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_jobs_updated_on 
      ON cp.jobs(updated_on DESC);
    `);

        // Add partial index for saved jobs
        await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_jobs_saved 
      ON cp.jobs(user_id, saved) 
      WHERE saved = true;
    `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes in reverse order
        await queryRunner.query(`DROP INDEX IF EXISTS cp.idx_jobs_saved;`);
        await queryRunner.query(`DROP INDEX IF EXISTS cp.idx_jobs_updated_on;`);
        await queryRunner.query(`DROP INDEX IF EXISTS cp.idx_jobs_status_composite;`);
        await queryRunner.query(`DROP INDEX IF EXISTS cp.idx_jobs_user_id;`);
    }
}
