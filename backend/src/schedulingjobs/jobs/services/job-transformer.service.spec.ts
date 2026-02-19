import { JobTransformerService } from './job-transformer.service';
import { ApifyJobData } from './apify.service';

describe('JobTransformerService', () => {
    let service: JobTransformerService;

    beforeEach(() => {
        service = new JobTransformerService();
    });

    const mockApifyJob: ApifyJobData = {
        id: 'test-job-id',
        title: 'Senior Software Engineer',
        company: {
            id: 'test-company-id',
            name: 'Tech Corp',
            logo: 'https://logo.url',
            website: 'https://techcorp.com',
            description: 'A great tech company',
            employeeCount: 500,
            industry: 'Technology',
        },
        location: {
            city: 'San Francisco',
            state: 'CA',
            country: 'USA',
            remote: true,
        },
        description: 'Job description goes here',
        requirements: 'Must have 5 years of experience and a Bachelors degree.',
        responsibilities: 'Build great things',
        benefits: 'Great health insurance',
        salary: {
            min: 100000,
            max: 150000,
            currency: 'USD',
            period: 'yearly',
        },
        employmentType: 'Full-time',
        experienceLevel: 'Senior',
        skills: ['Node.js', 'TypeScript', 'React'],
        postedAt: new Date().toISOString(),
        applicationUrl: 'https://apply.here',
        easyApply: true,
        workAuthorization: 'US Citizen',
    };

    it('should transform Apify data to Company DTO', () => {
        const companyDto = service.transformToCompanyDto(mockApifyJob);
        expect(companyDto.company_name).toBe('Tech Corp');
        expect(companyDto.api_company_id).toBe('test-company-id');
        expect(companyDto.company_size).toBe(500);
        expect(companyDto.company_type).toBe('Enterprise');
    });

    it('should transform Apify data to Job DTO', () => {
        const jobDto = service.transformToJobDto(mockApifyJob, 123);
        expect(jobDto.job_title).toBe('Senior Software Engineer');
        expect(jobDto.api_job_id).toBe('test-job-id');
        expect(jobDto.our_company_id).toBe(123);
        expect(jobDto.job_level).toBe('Senior Level');
        expect(jobDto.experience_years).toBe(5);
        expect(jobDto.education_qualification).toBe('Bachelors');
        expect(jobDto.job_work_mode).toBe('Remote');
        expect(jobDto.technical).toBe(true);
    });

    it('should correctly extract experience years from requirements', () => {
        const jobWithReq: ApifyJobData = { ...mockApifyJob, experienceLevel: '', requirements: '7+ years of experience' };
        const jobDto = service.transformToJobDto(jobWithReq, 1);
        expect(jobDto.experience_years).toBe(7);
    });
});
