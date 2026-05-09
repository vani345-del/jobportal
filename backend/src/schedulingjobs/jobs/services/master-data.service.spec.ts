import { Test, TestingModule } from '@nestjs/testing';
import { MasterDataService } from './master-data.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Company } from '../entities/company.entity';
import { Industry } from '../../../profile/entities/industry.entity';
import { JobRole } from '../../../master-data/entities/job-role.entity';

describe('MasterDataService', () => {
    let service: MasterDataService;
    let mockCompanyRepository: any;
    let mockIndustryRepository: any;
    let mockJobRoleRepository: any;
    let mockCompanyQb: any;
    let mockIndustryQb: any;
    let mockJobRoleQb: any;

    beforeEach(async () => {
        // Create mock query builders
        mockJobRoleQb = {
            select: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            orderBy: jest.fn().mockReturnThis(),
            getRawMany: jest.fn(),
        };

        mockCompanyQb = {
            select: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            orderBy: jest.fn().mockReturnThis(),
            getRawMany: jest.fn(),
        };

        mockIndustryQb = {
            select: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            orderBy: jest.fn().mockReturnThis(),
            getRawMany: jest.fn(),
        };

        mockCompanyRepository = {
            createQueryBuilder: jest.fn(() => mockCompanyQb),
        };

        mockIndustryRepository = {
            createQueryBuilder: jest.fn(() => mockIndustryQb),
        };

        mockJobRoleRepository = {
            createQueryBuilder: jest.fn(() => mockJobRoleQb),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                MasterDataService,
                {
                    provide: getRepositoryToken(Company),
                    useValue: mockCompanyRepository,
                },
                {
                    provide: getRepositoryToken(Industry),
                    useValue: mockIndustryRepository,
                },
                {
                    provide: getRepositoryToken(JobRole),
                    useValue: mockJobRoleRepository,
                },
            ],
        }).compile();

        service = module.get<MasterDataService>(MasterDataService);
    });

    describe('getJobRoles', () => {
        it('should fetch all job roles when industryIds is undefined', async () => {
            const mockJobRoles = [
                { jr_id: 1, jr_name: 'Software Engineer' },
                { jr_id: 2, jr_name: 'Data Scientist' },
            ];

            mockJobRoleQb.getRawMany.mockResolvedValue(mockJobRoles);

            const result = await service.getJobRoles();

            expect(result).toEqual([
                { id: 1, role_name: 'Software Engineer' },
                { id: 2, role_name: 'Data Scientist' },
            ]);
            expect(mockJobRoleQb.where).not.toHaveBeenCalled();
            expect(mockJobRoleQb.orderBy).toHaveBeenCalledWith('jr.name', 'ASC');
        });

        it('should fetch filtered job roles when industryIds is provided', async () => {
            const mockJobRoles = [
                { jr_id: 1, jr_name: 'Software Engineer' },
            ];

            mockJobRoleQb.getRawMany.mockResolvedValue(mockJobRoles);

            const result = await service.getJobRoles('1,2');

            expect(result).toEqual([
                { id: 1, role_name: 'Software Engineer' },
            ]);
            expect(mockJobRoleQb.where).toHaveBeenCalledWith('jr.industry_id IN (:...ids)', { ids: [1, 2] });
            expect(mockJobRoleQb.orderBy).toHaveBeenCalledWith('jr.name', 'ASC');
        });

        it('should handle single industry ID', async () => {
            const mockJobRoles = [
                { jr_id: 1, jr_name: 'Software Engineer' },
            ];

            mockJobRoleQb.getRawMany.mockResolvedValue(mockJobRoles);

            const result = await service.getJobRoles('5');

            expect(result).toEqual([
                { id: 1, role_name: 'Software Engineer' },
            ]);
            expect(mockJobRoleQb.where).toHaveBeenCalledWith('jr.industry_id IN (:...ids)', { ids: [5] });
        });

        it('should throw error for invalid industry ID', async () => {
            await expect(service.getJobRoles('invalid')).rejects.toThrow('Invalid industry ID: invalid');
        });

        it('should handle database errors', async () => {
            mockJobRoleQb.getRawMany.mockRejectedValue(new Error('Database error'));

            await expect(service.getJobRoles()).rejects.toThrow('Database error');
        });
    });

    describe('getCompanies', () => {
        it('should fetch all companies when industryIds is undefined', async () => {
            const mockCompanies = [
                { c_id: 1, c_company_name: 'Tech Corp' },
                { c_id: 2, c_company_name: 'Data Inc' },
            ];

            mockCompanyQb.getRawMany.mockResolvedValue(mockCompanies);

            const result = await service.getCompanies();

            expect(result).toEqual([
                { id: 1, company_name: 'Tech Corp' },
                { id: 2, company_name: 'Data Inc' },
            ]);
            expect(mockCompanyQb.where).not.toHaveBeenCalled();
            expect(mockCompanyQb.orderBy).toHaveBeenCalledWith('c.company_name', 'ASC');
        });

        it('should fetch filtered companies when industryIds is provided', async () => {
            const mockCompanies = [
                { c_id: 1, c_company_name: 'Tech Corp' },
            ];

            mockCompanyQb.getRawMany.mockResolvedValue(mockCompanies);

            const result = await service.getCompanies('1,2,3');

            expect(result).toEqual([
                { id: 1, company_name: 'Tech Corp' },
            ]);
            expect(mockCompanyQb.where).toHaveBeenCalledWith('c.industry_id IN (:...ids)', { ids: [1, 2, 3] });
            expect(mockCompanyQb.orderBy).toHaveBeenCalledWith('c.company_name', 'ASC');
        });

        it('should handle whitespace in industry IDs', async () => {
            const mockCompanies = [
                { c_id: 1, c_company_name: 'Tech Corp' },
            ];

            mockCompanyQb.getRawMany.mockResolvedValue(mockCompanies);

            const result = await service.getCompanies(' 1 , 2 , 3 ');

            expect(result).toEqual([
                { id: 1, company_name: 'Tech Corp' },
            ]);
            expect(mockCompanyQb.where).toHaveBeenCalledWith('c.industry_id IN (:...ids)', { ids: [1, 2, 3] });
        });

        it('should throw error for invalid industry ID', async () => {
            await expect(service.getCompanies('1,invalid,3')).rejects.toThrow('Invalid industry ID: invalid');
        });

        it('should handle database errors', async () => {
            mockCompanyQb.getRawMany.mockRejectedValue(new Error('Database error'));

            await expect(service.getCompanies()).rejects.toThrow('Database error');
        });
    });

    describe('getIndustries', () => {
        it('should fetch all industries', async () => {
            const mockIndustries = [
                { i_id: 1, i_name: 'Technology' },
                { i_id: 2, i_name: 'Healthcare' },
            ];

            mockIndustryQb.getRawMany.mockResolvedValue(mockIndustries);

            const result = await service.getIndustries();

            expect(result).toEqual([
                { id: 1, industry_name: 'Technology' },
                { id: 2, industry_name: 'Healthcare' },
            ]);
            expect(mockIndustryQb.orderBy).toHaveBeenCalledWith('i.name', 'ASC');
        });

        it('should handle empty result', async () => {
            mockIndustryQb.getRawMany.mockResolvedValue([]);

            const result = await service.getIndustries();

            expect(result).toEqual([]);
        });

        it('should handle database errors', async () => {
            mockIndustryQb.getRawMany.mockRejectedValue(new Error('Database error'));

            await expect(service.getIndustries()).rejects.toThrow('Database error');
        });
    });
});
