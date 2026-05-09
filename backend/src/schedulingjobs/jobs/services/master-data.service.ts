import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Company } from '../entities/company.entity';
import { Industry } from '../../../profile/entities/industry.entity';
import { JobRole } from '../../../master-data/entities/job-role.entity';

@Injectable()
export class MasterDataService {
    private readonly logger = new Logger(MasterDataService.name);

    constructor(
        @InjectRepository(Company)
        private readonly companyRepository: Repository<Company>,
        @InjectRepository(Industry)
        private readonly industryRepository: Repository<Industry>,
        @InjectRepository(JobRole)
        private readonly jobRoleRepository: Repository<JobRole>,
    ) { }

    /**
     * Gets job roles, optionally filtered by industry IDs and/or company IDs
     * When companyIds is provided, returns roles from actual jobs (api.raw_jobs) for those companies
     * When only industryIds is provided, returns roles from master data (md.job_roles)
     * @param industryIds - Comma-separated industry IDs or undefined
     * @param companyIds - Comma-separated company IDs or undefined
     * @returns Array of job roles
     */
    async getJobRoles(industryIds?: string, companyIds?: string): Promise<Array<{ id: number; role_name: string }>> {
        try {
            this.logger.log(`getJobRoles called with industryIds: ${industryIds}, companyIds: ${companyIds}`);

            // If company IDs are provided, query from actual jobs
            if (companyIds) {
                const companyIdArray = companyIds.split(',').map(id => {
                    const parsed = parseInt(id.trim(), 10);
                    if (isNaN(parsed)) {
                        throw new Error(`Invalid company ID: ${id}`);
                    }
                    return parsed;
                });

                this.logger.log(`Querying job roles for companies: ${companyIdArray.join(',')}`);

                // First, let's check if there are any jobs for these companies
                const jobCheckQuery = `
                    SELECT COUNT(*) as job_count, 
                           COUNT(CASE WHEN job_role_id IS NOT NULL THEN 1 END) as jobs_with_role
                    FROM api.raw_jobs 
                    WHERE our_company_id IN (${companyIdArray.join(',')})
                `;
                const jobCheck = await this.jobRoleRepository.query(jobCheckQuery);
                this.logger.log(`Job check for companies ${companyIdArray.join(',')}: ${JSON.stringify(jobCheck)}`);

                // Query distinct job roles from raw_jobs for the selected companies
                const query = `
                    SELECT DISTINCT jr.id, jr.name as role_name
                    FROM api.raw_jobs rj
                    INNER JOIN md.job_roles jr ON rj.job_role_id = jr.id
                    WHERE rj.our_company_id IN (${companyIdArray.join(',')})
                    AND rj.job_role_id IS NOT NULL
                    ORDER BY jr.name ASC
                `;

                this.logger.log(`Executing query: ${query}`);
                const results = await this.jobRoleRepository.query(query);
                this.logger.log(`Found ${results.length} job roles for selected companies`);
                if (results.length > 0) {
                    this.logger.log(`Results: ${JSON.stringify(results)}`);
                }

                return results.map((row: any) => ({
                    id: row.id,
                    role_name: row.role_name,
                }));
            }

            // Otherwise, return roles that actually exist on current jobs (optionally filtered by industries).
            this.logger.log('Querying job roles from raw jobs data');

            let query = `
                SELECT DISTINCT jr.id, jr.name as role_name
                FROM api.raw_jobs rj
                INNER JOIN md.job_roles jr ON rj.job_role_id = jr.id
                WHERE rj.status = true
                  AND rj.job_role_id IS NOT NULL
            `;

            if (industryIds) {
                const ids = industryIds.split(',').map(id => {
                    const parsed = parseInt(id.trim(), 10);
                    if (isNaN(parsed)) {
                        throw new Error(`Invalid industry ID: ${id}`);
                    }
                    return parsed;
                });
                this.logger.log(`Filtering by industry IDs: ${ids.join(',')}`);
                query += ` AND rj.industry_id IN (${ids.join(',')})`;
            }

            query += ' ORDER BY jr.name ASC';

            const results = await this.jobRoleRepository.query(query);
            this.logger.log(`Found ${results.length} job roles from raw jobs`);
            if (results.length > 0) {
                this.logger.log(`Sample result: ${JSON.stringify(results[0])}`);
            }

            return results;
        } catch (error) {
            this.logger.error('Error fetching job roles:', error);
            this.logger.error('Error stack:', error.stack);
            throw error;
        }
    }

    /**
     * Gets companies, optionally filtered by industry IDs
     * @param industryIds - Comma-separated industry IDs or undefined
     * @returns Array of companies
     */
    async getCompanies(industryIds?: string): Promise<Array<{ id: number; company_name: string }>> {
        try {
            const schema = this.companyRepository.metadata.schema || 'public';
            const table = this.companyRepository.metadata.tableName;

            let query = `
                SELECT DISTINCT c.id, c.company_name
                FROM ${schema}.${table} c
                INNER JOIN api.raw_jobs rj ON rj.our_company_id = c.id
                WHERE rj.status = true
            `;

            if (industryIds) {
                const ids = industryIds.split(',').map(id => {
                    const parsed = parseInt(id.trim(), 10);
                    if (isNaN(parsed)) {
                        throw new Error(`Invalid industry ID: ${id}`);
                    }
                    return parsed;
                });
                query += ` AND c.industry_id IN (${ids.join(',')})`;
            }

            query += ' ORDER BY c.company_name ASC';
            const results = await this.companyRepository.query(query);

            return results.map((row: any) => ({
                id: row.id,
                company_name: row.company_name,
            }));
        } catch (error) {
            this.logger.error('Error fetching companies:', error);
            throw error;
        }
    }

    /**
     * Gets all industries
     * @returns Array of industries
     */
    async getIndustries(): Promise<Array<{ id: number; industry_name: string }>> {
        try {
            const results = await this.industryRepository
                .createQueryBuilder('i')
                .select(['i.id', 'i.name'])
                .orderBy('i.name', 'ASC')
                .getRawMany();

            return results.map(row => ({
                id: row.i_id,
                industry_name: row.i_name,
            }));
        } catch (error) {
            this.logger.error('Error fetching industries:', error);
            throw error;
        }
    }
}
