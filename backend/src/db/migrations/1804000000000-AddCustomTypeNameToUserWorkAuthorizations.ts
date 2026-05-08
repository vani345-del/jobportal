import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCustomTypeNameToUserWorkAuthorizations1804000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE cp.user_work_authorizations
            ADD COLUMN IF NOT EXISTS custom_type_name VARCHAR(255) NULL;
        `);

        await queryRunner.query(`
            COMMENT ON COLUMN cp.user_work_authorizations.custom_type_name IS 'Custom visa/authorization type name when user selects "Other"';
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE cp.user_work_authorizations
            DROP COLUMN IF EXISTS custom_type_name;
        `);
    }
}
