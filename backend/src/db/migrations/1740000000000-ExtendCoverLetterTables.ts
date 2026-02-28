import { MigrationInterface, QueryRunner } from 'typeorm';

export class ExtendCoverLetterTables1740000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Extend md.cover_letter_templates table
        await queryRunner.query(`
      ALTER TABLE md.cover_letter_templates 
      ADD COLUMN IF NOT EXISTS placeholders JSONB;
    `);

        await queryRunner.query(`
      ALTER TABLE md.cover_letter_templates 
      ADD COLUMN IF NOT EXISTS preview_image_url TEXT;
    `);

        await queryRunner.query(`
      ALTER TABLE md.cover_letter_templates 
      ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
    `);

        // Add index on is_active column
        await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_cover_letter_templates_active 
      ON md.cover_letter_templates(is_active);
    `);

        // Extend cp.cover_letters table
        await queryRunner.query(`
      ALTER TABLE cp.cover_letters 
      ADD COLUMN IF NOT EXISTS resume_id BIGINT;
    `);

        await queryRunner.query(`
      ALTER TABLE cp.cover_letters 
      ADD COLUMN IF NOT EXISTS company_name VARCHAR(200);
    `);

        await queryRunner.query(`
      ALTER TABLE cp.cover_letters 
      ADD COLUMN IF NOT EXISTS job_description TEXT;
    `);

        // Add foreign key constraint for resume_id
        await queryRunner.query(`
      ALTER TABLE cp.cover_letters 
      ADD CONSTRAINT fk_cover_letters_resume 
      FOREIGN KEY (resume_id) REFERENCES cp.resumes(id) ON DELETE CASCADE;
    `);

        // Add indexes for cp.cover_letters
        await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_cover_letters_user_id 
      ON cp.cover_letters(user_id);
    `);

        await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_cover_letters_created_on 
      ON cp.cover_letters(created_on DESC);
    `);

        await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_cover_letters_user_created 
      ON cp.cover_letters(user_id, created_on DESC);
    `);

        await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_cover_letters_resume_id 
      ON cp.cover_letters(resume_id);
    `);

        // Extend cp.resumes table
        await queryRunner.query(`
      ALTER TABLE cp.resumes 
      ADD COLUMN IF NOT EXISTS parsed_text TEXT;
    `);

        await queryRunner.query(`
      ALTER TABLE cp.resumes 
      ADD COLUMN IF NOT EXISTS file_name VARCHAR(255);
    `);

        await queryRunner.query(`
      ALTER TABLE cp.resumes 
      ADD COLUMN IF NOT EXISTS parsing_failed BOOLEAN DEFAULT false;
    `);

        // Add index for cp.resumes
        await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_resumes_user_manual 
      ON cp.resumes(user_id, is_manual);
    `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes for cp.resumes
        await queryRunner.query(`DROP INDEX IF EXISTS cp.idx_resumes_user_manual;`);

        // Drop columns from cp.resumes
        await queryRunner.query(`ALTER TABLE cp.resumes DROP COLUMN IF EXISTS parsing_failed;`);
        await queryRunner.query(`ALTER TABLE cp.resumes DROP COLUMN IF EXISTS file_name;`);
        await queryRunner.query(`ALTER TABLE cp.resumes DROP COLUMN IF EXISTS parsed_text;`);

        // Drop indexes for cp.cover_letters
        await queryRunner.query(`DROP INDEX IF EXISTS cp.idx_cover_letters_resume_id;`);
        await queryRunner.query(`DROP INDEX IF EXISTS cp.idx_cover_letters_user_created;`);
        await queryRunner.query(`DROP INDEX IF EXISTS cp.idx_cover_letters_created_on;`);
        await queryRunner.query(`DROP INDEX IF EXISTS cp.idx_cover_letters_user_id;`);

        // Drop foreign key constraint
        await queryRunner.query(`ALTER TABLE cp.cover_letters DROP CONSTRAINT IF EXISTS fk_cover_letters_resume;`);

        // Drop columns from cp.cover_letters
        await queryRunner.query(`ALTER TABLE cp.cover_letters DROP COLUMN IF EXISTS job_description;`);
        await queryRunner.query(`ALTER TABLE cp.cover_letters DROP COLUMN IF EXISTS company_name;`);
        await queryRunner.query(`ALTER TABLE cp.cover_letters DROP COLUMN IF EXISTS resume_id;`);

        // Drop index for md.cover_letter_templates
        await queryRunner.query(`DROP INDEX IF EXISTS md.idx_cover_letter_templates_active;`);

        // Drop columns from md.cover_letter_templates
        await queryRunner.query(`ALTER TABLE md.cover_letter_templates DROP COLUMN IF EXISTS is_active;`);
        await queryRunner.query(`ALTER TABLE md.cover_letter_templates DROP COLUMN IF EXISTS preview_image_url;`);
        await queryRunner.query(`ALTER TABLE md.cover_letter_templates DROP COLUMN IF EXISTS placeholders;`);
    }
}
