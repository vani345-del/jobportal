import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddIsActiveToUsers1800000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Check if the column already exists
    const table = await queryRunner.getTable('cp.users');
    const hasIsActive = table?.columns.find(
      (column) => column.name === 'is_active',
    );

    if (!hasIsActive) {
      console.log('[Migration] Adding is_active column to cp.users table');
      await queryRunner.addColumn(
        'cp.users',
        new TableColumn({
          name: 'is_active',
          type: 'boolean',
          default: true,
          isNullable: false,
        }),
      );
      console.log('[Migration] Successfully added is_active column');
    } else {
      console.log(
        '[Migration] is_active column already exists in cp.users table',
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('cp.users');
    const hasIsActive = table?.columns.find(
      (column) => column.name === 'is_active',
    );

    if (hasIsActive) {
      console.log('[Migration] Dropping is_active column from cp.users table');
      await queryRunner.dropColumn('cp.users', 'is_active');
      console.log('[Migration] Successfully dropped is_active column');
    }
  }
}
