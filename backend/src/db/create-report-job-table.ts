import * as dotenv from 'dotenv';
dotenv.config();

import { DataSource } from 'typeorm';

const AppDataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'careerpanda',
    schema: 'cp',
});

async function run() {
    try {
        await AppDataSource.initialize();
        console.log('Database connected.');

        const queryRunner = AppDataSource.createQueryRunner();
        
        console.log('Creating table cp.report_job...');
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS cp.report_job (
                id BIGSERIAL PRIMARY KEY,
                user_id BIGINT NOT NULL,
                job_id BIGINT NOT NULL,
                report_reason TEXT,
                reported_on TIMESTAMP DEFAULT NOW(),
                reviewed_on TIMESTAMP,
                reviewed_by BIGINT
            );
        `);
        
        console.log('Table cp.report_job created or already exists.');
        await queryRunner.release();

    } catch (error) {
        console.error('Error creating table:', error);
    } finally {
        await AppDataSource.destroy();
    }
}

run();
