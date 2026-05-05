import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddPdfUrlToProjectsAndCertifications1802000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add pdf_url column to projects table
        await queryRunner.addColumn(
            'cp.projects',
            new TableColumn({
                name: 'pdf_url',
                type: 'text',
                isNullable: true,
            }),
        );

        // Add pdf_url column to certifications table
        await queryRunner.addColumn(
            'cp.certifications',
            new TableColumn({
                name: 'pdf_url',
                type: 'text',
                isNullable: true,
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Remove pdf_url column from certifications table
        await queryRunner.dropColumn('cp.certifications', 'pdf_url');

        // Remove pdf_url column from projects table
        await queryRunner.dropColumn('cp.projects', 'pdf_url');
    }
}
