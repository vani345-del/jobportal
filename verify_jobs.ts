
import { DataSource } from 'typeorm';
import { Company } from './backend/src/schedulingjobs/jobs/entities/company.entity';
import { RawJob } from './backend/src/schedulingjobs/jobs/entities/raw-job.entity';
import * as dotenv from 'dotenv';
dotenv.config();

const AppDataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 5432,
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_DATABASE || 'careerpanda',
    entities: [Company, RawJob],
    synchronize: false,
});

async function checkData() {
    try {
        await AppDataSource.initialize();
        console.log("Data Source has been initialized!");

        const companyCount = await AppDataSource.getRepository(Company).count();
        console.log(`Total Companies: ${companyCount}`);

        const jobCount = await AppDataSource.getRepository(RawJob).count();
        console.log(`Total Jobs: ${jobCount}`);

        const companiesGlobal = await AppDataSource.getRepository(Company).find({
            relations: ['jobs'],
            take: 5
        });

        console.log("Checking first 5 companies for jobs:");
        companiesGlobal.forEach(c => {
            console.log(`- Company: ${c.company_name} (ID: ${c.id}), Jobs: ${c.jobs ? c.jobs.length : 0}`);
        });

        // Check for orphan jobs
        const orphanJobs = await AppDataSource.getRepository(RawJob).count({
            where: { company: null }
        });
        console.log(`Orphan Jobs (no company): ${orphanJobs}`);


    } catch (err) {
        console.error("Error during Data Source initialization", err);
    } finally {
        await AppDataSource.destroy();
    }
}

checkData();
