import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFontNameToResumes1805000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE cp.resumes
            ADD COLUMN IF NOT EXISTS font_name VARCHAR(100) NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE cp.resumes
            DROP COLUMN IF EXISTS font_name
        `);
    }
}
