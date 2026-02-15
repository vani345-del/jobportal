import { MigrationInterface, QueryRunner } from "typeorm";

export class FixTechnologiesColumn1770958974142 implements MigrationInterface {
    name = 'FixTechnologiesColumn1770958974142'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Check if column exists before adding to avoid error
        const table = await queryRunner.getTable("cp.projects");
        const column = table?.findColumnByName("technologies");
        if (!column) {
            await queryRunner.query(`ALTER TABLE "cp"."projects" ADD "technologies" character varying`);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "cp"."projects" DROP COLUMN "technologies"`);
    }

}
