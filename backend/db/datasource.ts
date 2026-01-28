import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config();

const isProduction = process.env.NODE_ENV === 'production';

console.log('--- Database Connection Debug ---');
console.log('NODE_ENV:', process.env.NODE_ENV);
console.log('DATABASE_URL present:', !!process.env.DATABASE_URL);
if (!process.env.DATABASE_URL) {
    console.log('Fallback Host:', process.env.DB_HOST || 'localhost');
}
console.log('---------------------------------');

export const connectionSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'careerpanda',
    entities: [__dirname + '/../src/**/*.entity{.ts,.js}'],
    migrations: [__dirname + '/migrations/**/*{.ts,.js}'],
    synchronize: !isProduction, // Sync only in development
    logging: !isProduction,    // Detailed logs only in development
    ssl: isProduction ? { rejectUnauthorized: false } : false, // Enable SSL for Railway production
});
