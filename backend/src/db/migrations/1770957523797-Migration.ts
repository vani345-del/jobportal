import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1770957523797 implements MigrationInterface {
    name = 'Migration1770957523797'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Safe check for technologies column (redundant but safe)
        const table = await queryRunner.getTable("cp.projects");
        const column = table?.findColumnByName("technologies");
        if (!column) {
            await queryRunner.query(`ALTER TABLE "cp"."projects" ADD "technologies" character varying`);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // No-op or revert if added
        const table = await queryRunner.getTable("cp.projects");
        const column = table?.findColumnByName("technologies");
        if (column) {
            // We don't want to drop it if it was added by another migration, but strictly speaking down() should revert up().
            // Since up() conditionally adds it, down() might be tricky.
            // Given the mess, let's just leave down() empty or minimal.
        }
    }

}
