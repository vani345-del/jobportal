import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmailNotificationInfrastructure1789000000000
  implements MigrationInterface
{
  name = 'AddEmailNotificationInfrastructure1789000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS md.templates_type (
        id SMALLINT PRIMARY KEY,
        name VARCHAR(50) NOT NULL,
        description TEXT NULL,
        status BOOLEAN NOT NULL DEFAULT TRUE,
        created_on TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
        updated_on TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      INSERT INTO md.templates_type (id, name, description, status)
      VALUES
        (1, 'resume', 'Resume templates', TRUE),
        (2, 'cover_letter', 'Cover letter templates', TRUE),
        (3, 'email', 'Transactional email templates', TRUE)
      ON CONFLICT (id)
      DO UPDATE SET
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        status = EXCLUDED.status,
        updated_on = NOW()
    `);

    await queryRunner.query(`
      ALTER TABLE md.templates
      ADD COLUMN IF NOT EXISTS email_subject VARCHAR(255)
    `);

    await queryRunner.query(`
      ALTER TABLE md.templates
      ADD COLUMN IF NOT EXISTS template_role VARCHAR(30)
    `);

    await queryRunner.query(`
      ALTER TABLE md.templates
      ADD COLUMN IF NOT EXISTS status BOOLEAN DEFAULT TRUE
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_templates_custom_tag_lower
      ON md.templates (LOWER(custom_tag))
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_templates_type_role
      ON md.templates (template_type_id, template_role)
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS cp.email_logs (
        id BIGSERIAL PRIMARY KEY,
        idempotency_key VARCHAR(200) NOT NULL UNIQUE,
        template_id BIGINT NULL,
        template_custom_tag VARCHAR(120) NOT NULL,
        template_role VARCHAR(30) NULL,
        target_user_id BIGINT NULL,
        recipient_email VARCHAR(255) NOT NULL,
        event_name VARCHAR(120) NULL,
        entity_id VARCHAR(120) NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'pending',
        attempts INT NOT NULL DEFAULT 0,
        provider_message_id VARCHAR(255) NULL,
        provider_event VARCHAR(80) NULL,
        subject VARCHAR(255) NULL,
        rendered_html TEXT NULL,
        variables_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        error_message TEXT NULL,
        error_payload JSONB NULL,
        sent_on TIMESTAMPTZ NULL,
        created_on TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_on TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_email_logs_status
      ON cp.email_logs (status)
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_email_logs_recipient_status
      ON cp.email_logs (recipient_email, status)
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_email_logs_provider_message_id
      ON cp.email_logs (provider_message_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS cp.idx_email_logs_provider_message_id`);
    await queryRunner.query(`DROP INDEX IF EXISTS cp.idx_email_logs_recipient_status`);
    await queryRunner.query(`DROP INDEX IF EXISTS cp.idx_email_logs_status`);
    await queryRunner.query(`DROP TABLE IF EXISTS cp.email_logs`);

    await queryRunner.query(`DROP INDEX IF EXISTS md.idx_templates_type_role`);
    await queryRunner.query(`DROP INDEX IF EXISTS md.idx_templates_custom_tag_lower`);

    await queryRunner.query(`
      ALTER TABLE md.templates
      DROP COLUMN IF EXISTS status
    `);

    await queryRunner.query(`
      ALTER TABLE md.templates
      DROP COLUMN IF EXISTS template_role
    `);

    await queryRunner.query(`
      ALTER TABLE md.templates
      DROP COLUMN IF EXISTS email_subject
    `);

    await queryRunner.query(`DELETE FROM md.templates_type WHERE id = 3`);
  }
}
