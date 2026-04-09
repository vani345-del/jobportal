import { MigrationInterface, QueryRunner } from 'typeorm';

type TimestampTarget = {
    table: string;
    column: string;
};

const TARGET_COLUMNS: TimestampTarget[] = [
    { table: 'consultant_applications', column: 'created_at' },
    { table: 'consultant_applications', column: 'updated_at' },
    { table: 'consultant_profiles', column: 'created_on' },
    { table: 'consultant_profiles', column: 'updated_on' },
    { table: 'consultant_service', column: 'created_on' },
    { table: 'consultant_service', column: 'updated_on' },
    { table: 'consultation_feedback', column: 'created_on' },
    { table: 'consultation_feedback', column: 'updated_on' },
    { table: 'consultation_feedback', column: 'responded_on' },
    { table: 'refund_requests', column: 'created_on' },
    { table: 'refund_requests', column: 'updated_on' },
    { table: 'user_consultations', column: 'created_on' },
    { table: 'user_consultations', column: 'updated_on' },
];

export class StandardizeConsultationTimestampsToUtc1782000000000 implements MigrationInterface {
    name = 'StandardizeConsultationTimestampsToUtc1782000000000';

    private readonly schema = 'cp';

    private isAuditColumn(column: string): boolean {
        return (
            column === 'created_at' ||
            column === 'updated_at' ||
            column === 'created_on' ||
            column === 'updated_on'
        );
    }

    private async getDataType(
        queryRunner: QueryRunner,
        table: string,
        column: string,
    ): Promise<string | null> {
        const rows = await queryRunner.query(
            `
                SELECT data_type
                FROM information_schema.columns
                WHERE table_schema = $1
                  AND table_name = $2
                  AND column_name = $3
                LIMIT 1
            `,
            [this.schema, table, column],
        );

        return rows[0]?.data_type ?? null;
    }

    private async convertToTimestamptz(queryRunner: QueryRunner, target: TimestampTarget): Promise<void> {
        const { table, column } = target;
        await queryRunner.query(`
            ALTER TABLE "${this.schema}"."${table}"
            ALTER COLUMN "${column}" TYPE TIMESTAMPTZ
            USING CASE
                WHEN "${column}" IS NULL THEN NULL
                ELSE "${column}" AT TIME ZONE 'UTC'
            END
        `);

        if (this.isAuditColumn(column)) {
            await queryRunner.query(`
                ALTER TABLE "${this.schema}"."${table}"
                ALTER COLUMN "${column}" SET DEFAULT CURRENT_TIMESTAMP
            `);
        }
    }

    private async convertToTimestampWithoutTz(queryRunner: QueryRunner, target: TimestampTarget): Promise<void> {
        const { table, column } = target;
        await queryRunner.query(`
            ALTER TABLE "${this.schema}"."${table}"
            ALTER COLUMN "${column}" TYPE TIMESTAMP WITHOUT TIME ZONE
            USING CASE
                WHEN "${column}" IS NULL THEN NULL
                ELSE "${column}" AT TIME ZONE 'UTC'
            END
        `);

        if (this.isAuditColumn(column)) {
            await queryRunner.query(`
                ALTER TABLE "${this.schema}"."${table}"
                ALTER COLUMN "${column}" SET DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
            `);
        }
    }

    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const target of TARGET_COLUMNS) {
            const dataType = await this.getDataType(queryRunner, target.table, target.column);
            if (dataType === 'timestamp without time zone') {
                await this.convertToTimestamptz(queryRunner, target);
            }
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        for (const target of TARGET_COLUMNS) {
            const dataType = await this.getDataType(queryRunner, target.table, target.column);
            if (dataType === 'timestamp with time zone') {
                await this.convertToTimestampWithoutTz(queryRunner, target);
            }
        }
    }
}