import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddTrialFieldsToSubscriptions1787000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add trial fields to md.subscriptions table
    await queryRunner.addColumn(
      'md.subscriptions',
      new TableColumn({
        name: 'is_trial',
        type: 'boolean',
        default: false,
      }),
    );

    await queryRunner.addColumn(
      'md.subscriptions',
      new TableColumn({
        name: 'trial_duration_days',
        type: 'integer',
        default: 0,
      }),
    );

    // Add trial fields to cp.user_subscriptions table
    await queryRunner.addColumn(
      'cp.user_subscriptions',
      new TableColumn({
        name: 'trial_active',
        type: 'boolean',
        default: false,
      }),
    );

    await queryRunner.addColumn(
      'cp.user_subscriptions',
      new TableColumn({
        name: 'trial_end_date',
        type: 'timestamp',
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('cp.user_subscriptions', 'trial_end_date');
    await queryRunner.dropColumn('cp.user_subscriptions', 'trial_active');
    await queryRunner.dropColumn('md.subscriptions', 'trial_duration_days');
    await queryRunner.dropColumn('md.subscriptions', 'is_trial');
  }
}
