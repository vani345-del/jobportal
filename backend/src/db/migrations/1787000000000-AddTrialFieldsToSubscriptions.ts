import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddTrialFieldsToSubscriptions1787000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add trial fields to subscriptions table
    await queryRunner.addColumn(
      new TableColumn({
        name: 'is_trial',
        type: 'boolean',
        default: false,
        schema: 'md',
      }),
      'subscriptions'
    );

    await queryRunner.addColumn(
      new TableColumn({
        name: 'trial_duration_days',
        type: 'integer',
        default: 0,
        schema: 'md',
      }),
      'subscriptions'
    );

    // Add trial fields to user_subscriptions table
    await queryRunner.addColumn(
      new TableColumn({
        name: 'trial_active',
        type: 'boolean',
        default: false,
        schema: 'cp',
      }),
      'user_subscriptions'
    );

    await queryRunner.addColumn(
      new TableColumn({
        name: 'trial_end_date',
        type: 'timestamp',
        isNullable: true,
        schema: 'cp',
      }),
      'user_subscriptions'
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('user_subscriptions', 'trial_end_date', true);
    await queryRunner.dropColumn('user_subscriptions', 'trial_active', true);
    await queryRunner.dropColumn('subscriptions', 'trial_duration_days', true);
    await queryRunner.dropColumn('subscriptions', 'is_trial', true);
  }
}
