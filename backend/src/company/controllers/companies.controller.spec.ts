// Feature: uuid-public-ids-company-filters, Property 14 (route ordering)

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest');
import { CompaniesController } from './companies.controller';
import { CompaniesService } from '../services/companies.service';

const mockCompaniesService = {
    suggestCompanyNames: jest.fn().mockResolvedValue(['Acme Corp']),
    suggestLocations: jest.fn().mockResolvedValue(['New York, US']),
    suggestJobTitles: jest.fn().mockResolvedValue(['Software Engineer']),
    getJobFunctions: jest.fn().mockResolvedValue(['Engineering']),
    getIndustries: jest.fn().mockResolvedValue([{ id: 1, industry_name: 'Tech' }]),
    getCompanyByPublicId: jest.fn().mockResolvedValue(42),
    getCompanyDetails: jest.fn().mockResolvedValue({ company: { id: 42 }, jobCount: 5 }),
    getAllCompanies: jest.fn().mockResolvedValue({ data: [], page: 1, limit: 12, total: 0, pages: 0 }),
    getFeaturedCompanies: jest.fn().mockResolvedValue([]),
    searchJobRoles: jest.fn().mockResolvedValue([]),
    searchCompanies: jest.fn().mockResolvedValue({ data: [], total: 0 }),
    getCompaniesByIndustry: jest.fn().mockResolvedValue({ industry: '', data: [], total: 0 }),
    getCompanyStatistics: jest.fn().mockResolvedValue({}),
    createReview: jest.fn().mockResolvedValue({}),
    getReviews: jest.fn().mockResolvedValue([]),
    getCompanySalaries: jest.fn().mockResolvedValue([]),
    createSalary: jest.fn().mockResolvedValue({}),
    createBenefitsSubmission: jest.fn().mockResolvedValue({}),
    getBenefitsSubmissions: jest.fn().mockResolvedValue([]),
};

describe('CompaniesController - route ordering', () => {
    let app: INestApplication;

    beforeEach(async () => {
        jest.clearAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            controllers: [CompaniesController],
            providers: [
                { provide: CompaniesService, useValue: mockCompaniesService },
            ],
        }).compile();

        app = module.createNestApplication();
        await app.init();
    });

    afterEach(async () => {
        await app.close();
    });

    describe('GET /companies/suggest/names', () => {
        it('routes to suggestCompanyNames, NOT getCompanyByPublicId', async () => {
            const response = await request(app.getHttpServer())
                .get('/companies/suggest/names')
                .query({ q: 'test' });

            expect(response.status).toBe(200);
            expect(mockCompaniesService.suggestCompanyNames).toHaveBeenCalledTimes(1);
            expect(mockCompaniesService.getCompanyByPublicId).not.toHaveBeenCalled();
        });

        it('calls suggestCompanyNames with q="test"', async () => {
            await request(app.getHttpServer())
                .get('/companies/suggest/names')
                .query({ q: 'test' });

            expect(mockCompaniesService.suggestCompanyNames).toHaveBeenCalledWith('test');
        });

        it('returns success response with data from suggestCompanyNames', async () => {
            const response = await request(app.getHttpServer())
                .get('/companies/suggest/names')
                .query({ q: 'test' });

            expect(response.body).toEqual({ success: true, data: ['Acme Corp'] });
        });
    });

    describe('GET /companies/suggest/locations', () => {
        it('routes to suggestLocations, NOT getCompanyByPublicId', async () => {
            await request(app.getHttpServer())
                .get('/companies/suggest/locations')
                .query({ q: 'new' });

            expect(mockCompaniesService.suggestLocations).toHaveBeenCalledTimes(1);
            expect(mockCompaniesService.getCompanyByPublicId).not.toHaveBeenCalled();
        });
    });

    describe('GET /companies/suggest/job-titles', () => {
        it('routes to suggestJobTitles, NOT getCompanyByPublicId', async () => {
            await request(app.getHttpServer())
                .get('/companies/suggest/job-titles')
                .query({ q: 'eng' });

            expect(mockCompaniesService.suggestJobTitles).toHaveBeenCalledTimes(1);
            expect(mockCompaniesService.getCompanyByPublicId).not.toHaveBeenCalled();
        });
    });

    describe('GET /companies/filter-options/job-functions', () => {
        it('routes to getJobFunctions, NOT getCompanyByPublicId', async () => {
            await request(app.getHttpServer())
                .get('/companies/filter-options/job-functions');

            expect(mockCompaniesService.getJobFunctions).toHaveBeenCalledTimes(1);
            expect(mockCompaniesService.getCompanyByPublicId).not.toHaveBeenCalled();
        });
    });

    describe('GET /companies/filter-options/industries', () => {
        it('routes to getFilterIndustries (getIndustries), NOT getCompanyByPublicId', async () => {
            await request(app.getHttpServer())
                .get('/companies/filter-options/industries');

            expect(mockCompaniesService.getIndustries).toHaveBeenCalledTimes(1);
            expect(mockCompaniesService.getCompanyByPublicId).not.toHaveBeenCalled();
        });
    });

    describe('GET /companies/:publicId', () => {
        it('routes to getCompanyByPublicId for a UUID-like path segment', async () => {
            const publicId = 'some-uuid-1234';
            await request(app.getHttpServer())
                .get(`/companies/${publicId}`);

            expect(mockCompaniesService.getCompanyByPublicId).toHaveBeenCalledWith(publicId);
            expect(mockCompaniesService.suggestCompanyNames).not.toHaveBeenCalled();
        });
    });
});
