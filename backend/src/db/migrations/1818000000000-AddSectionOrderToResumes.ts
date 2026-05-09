import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSectionOrderToResumes1818000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE cp.resumes
            ADD COLUMN IF NOT EXISTS section_order TEXT NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE cp.resumes
            DROP COLUMN IF EXISTS section_order
        `);
    }
}
