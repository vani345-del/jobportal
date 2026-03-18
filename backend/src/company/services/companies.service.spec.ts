import { Test, TestingModule } from '@nestjs/testing';
import { CompaniesService } from './companies.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Company } from '../../schedulingjobs/jobs/entities/company.entity';
import { CompanyReview } from '../../schedulingjobs/jobs/entities/company-review.entity';
import { BenefitsSubmission } from '../entities/benefits-submission.entity';
import { CompanySalary } from '../entities/company-salary.entity';
import { DataSource } from 'typeorm';
import * as fc from 'fast-check';

describe('CompaniesService - PublicId and Typeahead property tests', () => {
    let service: CompaniesService;
    let mockDataSource: any;

    beforeEach(async () => {
        mockDataSource = {
            query: jest.fn(),
            createQueryRunner: jest.fn().mockReturnValue({
                connect: jest.fn(),
                startTransaction: jest.fn(),
                query: jest.fn().mockResolvedValue([]),
                commitTransaction: jest.fn(),
                rollbackTransaction: jest.fn(),
                release: jest.fn(),
            }),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                CompaniesService,
                { provide: getRepositoryToken(Company), useValue: { find: jest.fn(), findOne: jest.fn(), save: jest.fn(), create: jest.fn(), count: jest.fn().mockResolvedValue(0), createQueryBuilder: jest.fn().mockReturnValue({ select: jest.fn().mockReturnThis(), addSelect: jest.fn().mockReturnThis(), leftJoin: jest.fn().mockReturnThis(), where: jest.fn().mockReturnThis(), groupBy: jest.fn().mockReturnThis(), orderBy: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(), having: jest.fn().mockReturnThis(), getRawOne: jest.fn().mockResolvedValue({ total_jobs: 0 }), getRawMany: jest.fn().mockResolvedValue([]), manager: { getRepository: jest.fn() } }) } },
                { provide: getRepositoryToken(CompanyReview), useValue: { find: jest.fn(), findOne: jest.fn(), save: jest.fn(), create: jest.fn(), merge: jest.fn() } },
                { provide: getRepositoryToken(BenefitsSubmission), useValue: { find: jest.fn(), findOne: jest.fn(), save: jest.fn(), create: jest.fn() } },
                { provide: getRepositoryToken(CompanySalary), useValue: { find: jest.fn(), findOne: jest.fn(), save: jest.fn(), create: jest.fn() } },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<CompaniesService>(CompaniesService);
    });

    // Feature: uuid-public-ids-company-filters, Property 7: Typeahead min-length gate
    describe('Property 7: Typeahead min-length gate', () => {
        it('suggestCompanyNames returns [] for any q with length < 2', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.oneof(fc.constant(''), fc.string({ maxLength: 1 })),
                    async (q) => {
                        const result = await service.suggestCompanyNames(q);
                        return Array.isArray(result) && result.length === 0;
                    },
                ),
                { numRuns: 100 },
            );
        });

        it('suggestLocations returns [] for any q with length < 2', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.oneof(fc.constant(''), fc.string({ maxLength: 1 })),
                    async (q) => {
                        const result = await service.suggestLocations(q);
                        return Array.isArray(result) && result.length === 0;
                    },
                ),
                { numRuns: 100 },
            );
        });

        it('suggestJobTitles returns [] for any q with length < 2', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.oneof(fc.constant(''), fc.string({ maxLength: 1 })),
                    async (q) => {
                        const result = await service.suggestJobTitles(q);
                        return Array.isArray(result) && result.length === 0;
                    },
                ),
                { numRuns: 100 },
            );
        });

        it('all three suggest methods return [] for empty string', async () => {
            const [names, locations, titles] = await Promise.all([
                service.suggestCompanyNames(''),
                service.suggestLocations(''),
                service.suggestJobTitles(''),
            ]);
            expect(names).toEqual([]);
            expect(locations).toEqual([]);
            expect(titles).toEqual([]);
        });

        it('all three suggest methods return [] for single character', async () => {
            const [names, locations, titles] = await Promise.all([
                service.suggestCompanyNames('a'),
                service.suggestLocations('b'),
                service.suggestJobTitles('c'),
            ]);
            expect(names).toEqual([]);
            expect(locations).toEqual([]);
            expect(titles).toEqual([]);
        });
    });

    // Feature: uuid-public-ids-company-filters, Property 8: Typeahead results match query
    describe('Property 8: Typeahead results match query', () => {
        it('suggestCompanyNames: every returned string contains q (case-insensitive)', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.string({ minLength: 2, maxLength: 20 }).filter(s => s.trim().length >= 2),
                    async (q) => {
                        // Mock DB to return results that contain q
                        const mockResults = [
                            { company_name: `Acme ${q} Corp` },
                            { company_name: `${q.toUpperCase()} Inc` },
                        ];
                        mockDataSource.query.mockResolvedValueOnce(mockResults);
                        const result = await service.suggestCompanyNames(q);
                        return result.every((item: { id: number; company_name: string }) =>
                            item.company_name.toLowerCase().includes(q.toLowerCase()),
                        );
                    },
                ),
                { numRuns: 100 },
            );
        });

        it('suggestLocations: every returned string contains q (case-insensitive)', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.string({ minLength: 2, maxLength: 20 }).filter(s => s.trim().length >= 2),
                    async (q) => {
                        const mockResults = [
                            { location: `${q}, US` },
                            { location: `New ${q.toUpperCase()}` },
                        ];
                        mockDataSource.query.mockResolvedValueOnce(mockResults);
                        const result = await service.suggestLocations(q);
                        return result.every((loc: string) =>
                            loc.toLowerCase().includes(q.toLowerCase()),
                        );
                    },
                ),
                { numRuns: 100 },
            );
        });

        it('suggestJobTitles: every returned string contains q (case-insensitive)', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.string({ minLength: 2, maxLength: 20 }).filter(s => s.trim().length >= 2),
                    async (q) => {
                        const mockResults = [
                            { job_title: `Senior ${q} Engineer` },
                            { job_title: `${q.toUpperCase()} Manager` },
                        ];
                        mockDataSource.query.mockResolvedValueOnce(mockResults);
                        const result = await service.suggestJobTitles(q);
                        return result.every((title: string) =>
                            title.toLowerCase().includes(q.toLowerCase()),
                        );
                    },
                ),
                { numRuns: 100 },
            );
        });

        it('suggestCompanyNames returns empty array when DB returns no results', async () => {
            mockDataSource.query.mockResolvedValue([]);
            const result = await service.suggestCompanyNames('acme');
            expect(result).toEqual([]);
        });
    });

    // Feature: uuid-public-ids-company-filters, Property 12: InternalId fetch still works after mixin
    describe('Property 12: InternalId fetch still works after mixin', () => {
        it('getCompanyDetails returns the correct entity for any valid integer internalId', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.integer({ min: 1, max: 9999 }),
                    async (internalId) => {
                        // Mock the SP call to return a row matching the internalId
                        const mockRow = {
                            id: internalId,
                            company_id: internalId,
                            company_name: `Company ${internalId}`,
                            logo_url: '',
                            industry: 'Tech',
                            company_type: 'Private',
                            about_company: '',
                            website: '',
                            career_page: '',
                            company_size: 100,
                            featured: false,
                            job_count: 5,
                            created_on: new Date(),
                            total_count: 1,
                        };

                        const mockQueryRunner = {
                            connect: jest.fn(),
                            startTransaction: jest.fn(),
                            query: jest.fn()
                                .mockResolvedValueOnce(undefined) // CALL
                                .mockResolvedValueOnce([mockRow]), // FETCH
                            commitTransaction: jest.fn(),
                            rollbackTransaction: jest.fn(),
                            release: jest.fn(),
                        };
                        mockDataSource.createQueryRunner.mockReturnValue(mockQueryRunner);

                        // Mock the public_id lookup
                        mockDataSource.query.mockResolvedValue([{ id: internalId, public_id: 'some-uuid' }]);

                        const result = await service.getCompanyDetails(internalId);
                        return result.company.id === internalId;
                    },
                ),
                { numRuns: 100 },
            );
        });

        it('getCompanyDetails uses integer id for lookup, not publicId', async () => {
            const internalId = 42;
            const mockRow = {
                id: internalId,
                company_name: 'Test Corp',
                logo_url: '',
                industry: '',
                company_type: '',
                about_company: '',
                website: '',
                career_page: '',
                company_size: 50,
                featured: false,
                job_count: 0,
                created_on: new Date(),
                total_count: 1,
            };

            const mockQueryRunner = {
                connect: jest.fn(),
                startTransaction: jest.fn(),
                query: jest.fn()
                    .mockResolvedValueOnce(undefined)
                    .mockResolvedValueOnce([mockRow]),
                commitTransaction: jest.fn(),
                rollbackTransaction: jest.fn(),
                release: jest.fn(),
            };
            mockDataSource.createQueryRunner.mockReturnValue(mockQueryRunner);
            mockDataSource.query.mockResolvedValue([]);

            const result = await service.getCompanyDetails(internalId);
            expect(result.company.id).toBe(internalId);
            expect(result.company.company_name).toBe('Test Corp');
        });
    });
});
