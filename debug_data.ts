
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

async function debugData() {
    try {
        await AppDataSource.initialize();
        console.log("DB Connected.");

        // 1. Check if there are ANY jobs with a non-null our_company_id
        const jobsWithCompanyId = await AppDataSource.getRepository(RawJob)
            .createQueryBuilder("job")
            .where("job.our_company_id IS NOT NULL")
            .getCount();

        console.log(`Jobs with our_company_id set: ${jobsWithCompanyId}`);

        if (jobsWithCompanyId === 0) {
            console.log("CRITICAL: No jobs have 'our_company_id' set. The relationship is broken at the data level.");

            // detailed check
            const sampleJob = await AppDataSource.getRepository(RawJob).findOne({ where: {} });
            console.log("Sample Job:", sampleJob);
        } else {
            // 2. Find a specific company that HAS jobs
            const companyWithJobs = await AppDataSource.getRepository(Company)
                .createQueryBuilder("company")
                .innerJoinAndSelect("company.jobs", "job")
                .limit(1)
                .getOne();

            if (companyWithJobs) {
                console.log(`Found company with jobs: ${companyWithJobs.company_name} (ID: ${companyWithJobs.id})`);
                console.log(`Job count: ${companyWithJobs.jobs.length}`);
            } else {
                console.log("Strange: Jobs have our_company_id, but could not find a company with joined jobs via ORM.");
            }
        }

    } catch (err) {
        console.error("Error:", err);
    } finally {
        await AppDataSource.destroy();
    }
}

debugData();
