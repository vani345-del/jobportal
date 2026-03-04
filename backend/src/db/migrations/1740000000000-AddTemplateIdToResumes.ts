import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddTemplateIdToResumes1740000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Check if column exists before adding
        const table = await queryRunner.getTable('cp.resumes');
        const templateIdColumn = table?.findColumnByName('template_id');

        if (!templateIdColumn) {
            await queryRunner.addColumn(
                'cp.resumes',
                new TableColumn({
                    name: 'template_id',
                    type: 'bigint',
                    isNullable: true,
                }),
            );
        }

        // Check if is_manual column exists before adding
        const isManualColumn = table?.findColumnByName('is_manual');

        if (!isManualColumn) {
            await queryRunner.addColumn(
                'cp.resumes',
                new TableColumn({
                    name: 'is_manual',
                    type: 'boolean',
                    isNullable: true,
                    default: true,
                }),
            );
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const table = await queryRunner.getTable('cp.resumes');

        const templateIdColumn = table?.findColumnByName('template_id');
        if (templateIdColumn) {
            await queryRunner.dropColumn('cp.resumes', 'template_id');
        }

        const isManualColumn = table?.findColumnByName('is_manual');
        if (isManualColumn) {
            await queryRunner.dropColumn('cp.resumes', 'is_manual');
        }
    }
}
