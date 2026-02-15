"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectionSource = void 0;
const typeorm_1 = require("typeorm");
const dotenv_1 = require("dotenv");
(0, dotenv_1.config)();
const isProduction = process.env.NODE_ENV === 'production';
console.log('--- Database Connection Debug ---');
console.log('NODE_ENV:', process.env.NODE_ENV);
console.log('DATABASE_URL present:', !!process.env.DATABASE_URL);
if (process.env.DATABASE_URL) {
    const dbName = process.env.DATABASE_URL.split('/').pop();
    console.log('Connecting to DATABASE:', dbName);
}
else {
    console.log('Fallback Host:', process.env.DB_HOST || 'localhost');
    console.log('Fallback Database:', process.env.DB_NAME || 'careerpanda');
}
console.log('Using SCHEMA: cp');
console.log('---------------------------------');
exports.connectionSource = new typeorm_1.DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'careerpanda',
    entities: [__dirname + '/../src/**/*.entity{.ts,.js}'],
    migrations: [__dirname + '/migrations/**/*{.ts,.js}'],
    synchronize: false,
    logging: !isProduction,
    ssl: isProduction ? { rejectUnauthorized: false } : false,
});
//# sourceMappingURL=datasource.js.map