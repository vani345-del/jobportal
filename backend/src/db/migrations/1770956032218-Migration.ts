import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1770956032218 implements MigrationInterface {
    name = 'Migration1770956032218'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Safe check for technologies column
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
