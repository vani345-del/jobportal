import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAboutToUsers1777000000000 implements MigrationInterface {
    name = 'AddAboutToUsers1777000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."users"
            ADD COLUMN IF NOT EXISTS "about" text NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "cp"."users"
            DROP COLUMN IF EXISTS "about"
        `);
    }
}
