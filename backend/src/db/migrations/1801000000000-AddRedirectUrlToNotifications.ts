import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddRedirectUrlToNotifications1801000000000 implements MigrationInterface {
    name = 'AddRedirectUrlToNotifications1801000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add redirect_url column to cp.notifications table
        await queryRunner.addColumn(
            'cp.notifications',
            new TableColumn({
                name: 'redirect_url',
                type: 'varchar',
                isNullable: true,
            }),
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Remove redirect_url column from cp.notifications table
        await queryRunner.dropColumn('cp.notifications', 'redirect_url');
    }
}
