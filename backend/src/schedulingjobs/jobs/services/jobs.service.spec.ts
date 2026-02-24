import { Test, TestingModule } from '@nestjs/testing';
import { JobsService } from './jobs.service';
import { BadRequestException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RawJob } from '../entities/raw-job.entity';
import { Company } from '../entities/company.entity';
import { DataSource } from 'typeorm';
import { ApifyService } from './apify.service';
import { JobTransformerService } from './job-transformer.service';

describe('JobsService - Sort Column Validation', () => {
    let service: JobsService;
    let mockDataSource: any;

    beforeEach(async () => {
        // Mock QueryBuilder for TypeORM
        const mockQueryBuilder = {
            leftJoinAndSelect: jest.fn().mockReturnThis(),
            andWhere: jest.fn().mockReturnThis(),
            orderBy: jest.fn().mockReturnThis(),
            skip: jest.fn().mockReturnThis(),
            take: jest.fn().mockReturnThis(),
            getManyAndCount: jest.fn().mockResolvedValue([
                [
                    {
                        id: 1,
                        job_title: 'Test Job',
                        api_job_id: 'test-1',
                        job_link: 'https://test.com',
                        job_description: 'Test description',
                        experience_years: 3,
                        post_date: new Date(),
                        city: 'Test City',
                        state: 'TS',
                        country: 'Test Country',
                        salary_min: 80000,
                        salary_max: 120000,
                        salary_currency: 'USD',
                        skills: ['JavaScript'],
                        job_work_mode: 'Remote',
                        job_level: 'Mid Level',
                        role: 'Software Engineer',
                        industry_id: 1,
                        job_category_id: 1,
                        technical: true,
                        status: true,
                        updated_on: new Date(),
                        created_on: new Date(),
                        company: {
                            id: 1,
                            company_name: 'Test Company',
                            logo_url: 'https://logo.com',
                            company_size: 100,
                            industry_name: 'Tech',
                            website: 'https://company.com',
                            about_company: 'Test company description',
                        },
                    },
                ],
                10, // total count
            ]),
        };

        // Mock dependencies
        mockDataSource = {
            query: jest.fn(),
            createQueryRunner: jest.fn().mockReturnValue({
                connect: jest.fn(),
                startTransaction: jest.fn(),
                query: jest.fn(),
                commitTransaction: jest.fn(),
                rollbackTransaction: jest.fn(),
                release: jest.fn(),
            }),
        };

        const mockJobRepository = {
            find: jest.fn(),
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
            createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
        };

        const mockCompanyRepository = {
            find: jest.fn(),
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
        };

        const mockApifyService = {
            fetchJobs: jest.fn(),
        };

        const mockJobTransformerService = {
            transformToCompanyDto: jest.fn(),
            transformToJobDto: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                JobsService,
                {
                    provide: getRepositoryToken(Company),
                    useValue: mockCompanyRepository,
                },
                {
                    provide: getRepositoryToken(RawJob),
                    useValue: mockJobRepository,
                },
                {
                    provide: DataSource,
                    useValue: mockDataSource,
                },
                {
                    provide: ApifyService,
                    useValue: mockApifyService,
                },
                {
                    provide: JobTransformerService,
                    useValue: mockJobTransformerService,
                },
            ],
        }).compile();

        service = module.get<JobsService>(JobsService);
    });

    describe('validateSortColumn', () => {
        it('should accept valid sort column: post_date', () => {
            expect(() => service.validateSortColumn('post_date')).not.toThrow();
            expect(service.validateSortColumn('post_date')).toBe('post_date');
        });

        it('should accept valid sort column: salary_max', () => {
            expect(() => service.validateSortColumn('salary_max')).not.toThrow();
            expect(service.validateSortColumn('salary_max')).toBe('salary_max');
        });

        it('should accept valid sort column: experience_years', () => {
            expect(() => service.validateSortColumn('experience_years')).not.toThrow();
            expect(service.validateSortColumn('experience_years')).toBe('experience_years');
        });

        it('should accept valid sort column: job_title', () => {
            expect(() => service.validateSortColumn('job_title')).not.toThrow();
            expect(service.validateSortColumn('job_title')).toBe('job_title');
        });

        it('should reject invalid sort column', () => {
            expect(() => service.validateSortColumn('invalid_column')).toThrow(BadRequestException);
        });

        it('should reject SQL injection attempt', () => {
            expect(() => service.validateSortColumn('post_date; DROP TABLE users;')).toThrow(BadRequestException);
        });

        it('should reject empty string', () => {
            expect(() => service.validateSortColumn('')).toThrow(BadRequestException);
        });

        it('should provide helpful error message with allowed columns', () => {
            try {
                service.validateSortColumn('invalid_column');
                fail('Should have thrown BadRequestException');
            } catch (error) {
                expect(error).toBeInstanceOf(BadRequestException);
                expect(error.message).toContain('Invalid sort column: invalid_column');
                expect(error.message).toContain('post_date');
                expect(error.message).toContain('salary_max');
                expect(error.message).toContain('experience_years');
                expect(error.message).toContain('job_title');
            }
        });
    });

    describe('searchJobs - sort column validation integration', () => {
        it('should validate sort column before executing query', async () => {
            const result = await service.searchJobs(
                {
                    sortColumn: 'post_date',
                    sortOrder: 'DESC',
                    pageNo: 1,
                    pageSize: 20,
                },
                123,
            );

            expect(result.success).toBe(true);
            expect(result.jobs).toBeDefined();
            expect(result.pagination.total).toBe(10);
        });

        it('should throw BadRequestException for invalid sort column', async () => {
            await expect(
                service.searchJobs(
                    {
                        sortColumn: 'invalid_column',
                        sortOrder: 'DESC',
                        pageNo: 1,
                        pageSize: 20,
                    },
                    123,
                ),
            ).rejects.toThrow(BadRequestException);
        });

        it('should apply default sort when sortColumn is not specified', async () => {
            const result = await service.searchJobs(
                {
                    pageNo: 1,
                    pageSize: 20,
                },
                123,
            );

            expect(result.success).toBe(true);
            expect(result.jobs).toBeDefined();
            expect(result.pagination.total).toBe(10);
        });

        it('should validate all allowed sort columns', async () => {
            const allowedColumns = ['post_date', 'salary_max', 'experience_years', 'job_title'];

            for (const column of allowedColumns) {
                const result = await service.searchJobs(
                    {
                        sortColumn: column,
                        sortOrder: 'ASC',
                        pageNo: 1,
                        pageSize: 20,
                    },
                    123,
                );

                expect(result.success).toBe(true);
                expect(result.jobs).toBeDefined();
            }
        });
    });

    describe('applyFilters - OR within categories, AND across categories', () => {
        let mockQueryBuilder: any;

        beforeEach(() => {
            // Create a mock query builder
            mockQueryBuilder = {
                andWhere: jest.fn().mockReturnThis(),
            };
        });

        it('should apply jobMode filter with IN clause (OR logic)', () => {
            const params = {
                jobMode: ['Remote', 'Hybrid'],
            };

            // Access the private method through service instance
            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'job.job_work_mode IN (:...jobModes)',
                { jobModes: ['Remote', 'Hybrid'] }
            );
        });

        it('should apply locations filter with ILIKE clauses (OR logic)', () => {
            const params = {
                locations: ['New York', 'San Francisco'],
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                '((job.city ILIKE :loc0 OR job.state ILIKE :loc0) OR (job.city ILIKE :loc1 OR job.state ILIKE :loc1))',
                { loc0: '%New York%', loc1: '%San Francisco%' }
            );
        });

        it('should apply workAuth filter with IN clause (OR logic)', () => {
            const params = {
                workAuth: ['H1B', 'US Citizen'],
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'job.work_authorization IN (:...workAuth)',
                { workAuth: ['H1B', 'US Citizen'] }
            );
        });

        it('should apply skills filter with array overlap operator (OR logic)', () => {
            const params = {
                skills: [1, 2, 3],
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'job.skills && :skills',
                { skills: ['1', '2', '3'] }
            );
        });

        it('should apply industries filter with IN clause checking both job and company (OR logic)', () => {
            const params = {
                industries: [1, 2],
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                '(job.industry_id IN (:...industries) OR company.industry_id IN (:...industries))',
                { industries: [1, 2] }
            );
        });

        it('should apply companies filter with IN clause (OR logic)', () => {
            const params = {
                companies: [10, 20, 30],
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'job.our_company_id IN (:...companies)',
                { companies: [10, 20, 30] }
            );
        });

        it('should apply jobRoles filter with IN clause (OR logic)', () => {
            const params = {
                jobRoles: [5, 6],
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'job.role IN (:...jobRoles)',
                { jobRoles: ['5', '6'] }
            );
        });

        it('should apply jobLevels filter with IN clause (OR logic)', () => {
            const params = {
                jobLevels: ['Entry Level', 'Mid Level'],
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'job.job_level IN (:...jobLevels)',
                { jobLevels: ['Entry Level', 'Mid Level'] }
            );
        });

        it('should apply investmentStage filter with IN clause (OR logic)', () => {
            const params = {
                investmentStage: ['Seed', 'Series A'],
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'company.company_type IN (:...investmentStage)',
                { investmentStage: ['Seed', 'Series A'] }
            );
        });

        it('should apply multiple filters with AND logic across categories', () => {
            const params = {
                jobMode: ['Remote'],
                industries: [1],
                jobLevels: ['Senior Level'],
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            // Should call andWhere 3 times (once per category)
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledTimes(3);
        });

        it('should not apply filters for empty arrays', () => {
            const params = {
                jobMode: [],
                locations: [],
                skills: [],
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            // Should not call andWhere for empty arrays
            expect(mockQueryBuilder.andWhere).not.toHaveBeenCalled();
        });

        it('should not apply filters for null values', () => {
            const params = {
                salaryMin: null,
                salaryMax: null,
                experienceMin: null,
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            // Should not call andWhere for null values
            expect(mockQueryBuilder.andWhere).not.toHaveBeenCalled();
        });

        it('should apply salary range filters', () => {
            const params = {
                salaryMin: 80000,
                salaryMax: 150000,
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'job.salary_max >= :salaryMin',
                { salaryMin: 80000 }
            );
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'job.salary_min <= :salaryMax',
                { salaryMax: 150000 }
            );
        });

        it('should apply experience range filters', () => {
            const params = {
                experienceMin: 2,
                experienceMax: 5,
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'job.experience_years >= :expMin',
                { expMin: 2 }
            );
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'job.experience_years <= :expMax',
                { expMax: 5 }
            );
        });

        it('should apply company size range filters', () => {
            const params = {
                companySizeMin: 50,
                companySizeMax: 500,
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'company.company_size >= :sizeMin',
                { sizeMin: 50 }
            );
            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'company.company_size <= :sizeMax',
                { sizeMax: 500 }
            );
        });

        it('should apply postedWithinDays filter', () => {
            const params = {
                postedWithinDays: 7,
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                'job.post_date >= :cutoffDate',
                expect.objectContaining({ cutoffDate: expect.any(Date) })
            );
        });

        it('should apply searchString filter', () => {
            const params = {
                searchString: 'software engineer',
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
                '(job.job_title ILIKE :search OR job.job_description ILIKE :search)',
                { search: '%software engineer%' }
            );
        });

        it('should not apply searchString filter for empty string', () => {
            const params = {
                searchString: '   ',
            };

            (service as any).applyFilters(mockQueryBuilder, params);

            expect(mockQueryBuilder.andWhere).not.toHaveBeenCalled();
        });
    });

    describe('Master Data Endpoints', () => {
        describe('getSkills', () => {
            it('should fetch all skills from md.skills table', async () => {
                const mockSkills = [
                    { id: 1, skill_name: 'JavaScript' },
                    { id: 2, skill_name: 'Python' },
                    { id: 3, skill_name: 'React' },
                ];

                mockDataSource.query.mockResolvedValue(mockSkills);

                const result = await service.getSkills();

                expect(result).toEqual(mockSkills);
                expect(mockDataSource.query).toHaveBeenCalledWith(
                    'SELECT id, name as skill_name FROM md.skills ORDER BY name ASC',
                );
            });

            it('should return empty array when no skills exist', async () => {
                mockDataSource.query.mockResolvedValue([]);

                const result = await service.getSkills();

                expect(result).toEqual([]);
            });

            it('should throw error when database query fails', async () => {
                mockDataSource.query.mockRejectedValue(new Error('Database error'));

                await expect(service.getSkills()).rejects.toThrow('Database error');
            });
        });

        describe('getIndustries', () => {
            it('should fetch all industries from md.industries table', async () => {
                const mockIndustries = [
                    { id: 1, industry_name: 'Technology' },
                    { id: 2, industry_name: 'Healthcare' },
                    { id: 3, industry_name: 'Finance & Banking' },
                ];

                mockDataSource.query.mockResolvedValue(mockIndustries);

                const result = await service.getIndustries();

                expect(result).toEqual(mockIndustries);
                expect(mockDataSource.query).toHaveBeenCalledWith(
                    'SELECT id, name as industry_name FROM md.industries ORDER BY name ASC',
                );
            });

            it('should return empty array when no industries exist', async () => {
                mockDataSource.query.mockResolvedValue([]);

                const result = await service.getIndustries();

                expect(result).toEqual([]);
            });

            it('should throw error when database query fails', async () => {
                mockDataSource.query.mockRejectedValue(new Error('Database error'));

                await expect(service.getIndustries()).rejects.toThrow('Database error');
            });
        });

        describe('getJobRoles', () => {
            it('should fetch all job roles from md.job_roles table', async () => {
                const mockJobRoles = [
                    { id: 1, role_name: 'Software Engineer' },
                    { id: 2, role_name: 'Data Scientist' },
                    { id: 3, role_name: 'Product Manager' },
                ];

                mockDataSource.query.mockResolvedValue(mockJobRoles);

                const result = await service.getJobRoles();

                expect(result).toEqual(mockJobRoles);
                expect(mockDataSource.query).toHaveBeenCalledWith(
                    'SELECT id, name as role_name FROM md.job_roles ORDER BY name ASC',
                );
            });

            it('should return empty array when no job roles exist', async () => {
                mockDataSource.query.mockResolvedValue([]);

                const result = await service.getJobRoles();

                expect(result).toEqual([]);
            });

            it('should throw error when database query fails', async () => {
                mockDataSource.query.mockRejectedValue(new Error('Database error'));

                await expect(service.getJobRoles()).rejects.toThrow('Database error');
            });
        });
    });
});
