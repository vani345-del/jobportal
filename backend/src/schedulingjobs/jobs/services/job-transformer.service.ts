import { Injectable } from '@nestjs/common';
import { ApifyJobData } from './apify.service';
import { CreateCompanyDto } from '../dto/create-company.dto';
import { CreateJobDto } from '../dto/create-job.dto';

@Injectable()
export class JobTransformerService {
  /**
   * Transform Apify job data to our database company format
   */
  transformToCompanyDto(apifyJob: ApifyJobData): CreateCompanyDto {
    return {
      api_company_id: apifyJob.company.id,
      company_name: apifyJob.company.name,
      company_size: apifyJob.company.employeeCount,
      industry_id: undefined, // String to ID mapping needed
      about_company: apifyJob.company.description,
      website: apifyJob.company.website,
      logo_url: apifyJob.company.logo,
      company_type: this.determineCompanyType(apifyJob.company),
      featured: false, // Default to false, can be updated later
    };
  }

  /**
   * Transform Apify job data to our database job format
   */
  transformToJobDto(apifyJob: ApifyJobData, companyId: number): CreateJobDto {
    return {
      api_job_id: apifyJob.id,
      job_link: apifyJob.applicationUrl,
      api_company_id: apifyJob.company.id,
      job_title: apifyJob.title,
      job_description: apifyJob.description,
      easy_apply: apifyJob.easyApply || false,
      job_benefits: apifyJob.benefits,
      our_company_id: companyId, // This will be set after company is created/fetched
      job_domain: this.extractJobDomain(apifyJob.title, apifyJob.skills || []),
      job_sub_domain: this.extractJobSubDomain(
        apifyJob.title,
        apifyJob.skills || [],
      ),
      education_qualification: this.extractEducationQualification(
        apifyJob.requirements || '',
      ),
      experience_years: this.extractExperienceYears(
        apifyJob.experienceLevel || '',
        apifyJob.requirements || '',
      ),
      industry_id: undefined, // String to ID mapping needed
      post_date: apifyJob.postedAt ? new Date(apifyJob.postedAt) : new Date(),
      role: apifyJob.title,
      job_level: this.mapExperienceLevel(apifyJob.experienceLevel || ''),
      city: apifyJob.location.city,
      state: apifyJob.location.state,
      country: apifyJob.location.country || 'United States',
      salary_max: apifyJob.salary?.max,
      salary_min: apifyJob.salary?.min,
      salary_type: apifyJob.salary?.period || 'yearly',
      salary_currency: apifyJob.salary?.currency || 'USD',
      requirements: apifyJob.requirements,
      responsibilities: apifyJob.responsibilities,
      skills: apifyJob.skills || [], // Use API skills directly, no extraction from description
      job_work_mode: this.determineWorkMode(
        apifyJob.location.remote || false,
        apifyJob.employmentType || '',
      ),
      work_authorization: apifyJob.workAuthorization,
      status: true,
      technical: this.isTechnicalJob(apifyJob.title, apifyJob.skills || []),
    };
  }

  /**
   * Determine company type based on available data
   */
  private determineCompanyType(company: ApifyJobData['company']): string {
    if (!company.employeeCount) return 'Unknown';

    if (company.employeeCount < 50) return 'Startup';
    if (company.employeeCount < 500) return 'SMB';
    if (company.employeeCount < 5000) return 'Enterprise';
    return 'Corporation';
  }

  /**
   * Extract job domain from title and skills
   */
  private extractJobDomain(title: string, skills: string[]): string {
    const lowerTitle = title.toLowerCase();
    const skillsStr = (skills || []).join(' ').toLowerCase();

    if (
      lowerTitle.includes('software') ||
      lowerTitle.includes('developer') ||
      lowerTitle.includes('engineer')
    ) {
      return 'Engineering';
    }
    if (
      lowerTitle.includes('data') ||
      lowerTitle.includes('analyst') ||
      lowerTitle.includes('scientist')
    ) {
      return 'Data';
    }
    if (lowerTitle.includes('product') || lowerTitle.includes('manager')) {
      return 'Product';
    }
    if (
      lowerTitle.includes('design') ||
      lowerTitle.includes('ux') ||
      lowerTitle.includes('ui')
    ) {
      return 'Design';
    }
    if (lowerTitle.includes('sales') || lowerTitle.includes('business')) {
      return 'Sales';
    }
    if (lowerTitle.includes('marketing')) {
      return 'Marketing';
    }
    if (lowerTitle.includes('hr') || lowerTitle.includes('human')) {
      return 'HR';
    }
    if (lowerTitle.includes('finance') || lowerTitle.includes('accounting')) {
      return 'Finance';
    }

    return 'Other';
  }

  /**
   * Extract job sub-domain from title and skills
   */
  private extractJobSubDomain(
    title: string,
    skills: string[],
  ): string | undefined {
    const lowerTitle = title.toLowerCase();
    const skillsStr = (skills || []).join(' ').toLowerCase();

    // Engineering sub-domains
    if (
      lowerTitle.includes('frontend') ||
      skillsStr.includes('react') ||
      skillsStr.includes('angular')
    ) {
      return 'Frontend';
    }
    if (
      lowerTitle.includes('backend') ||
      skillsStr.includes('node') ||
      skillsStr.includes('python')
    ) {
      return 'Backend';
    }
    if (lowerTitle.includes('full stack') || lowerTitle.includes('fullstack')) {
      return 'Full Stack';
    }
    if (
      lowerTitle.includes('devops') ||
      skillsStr.includes('kubernetes') ||
      skillsStr.includes('docker')
    ) {
      return 'DevOps';
    }
    if (
      lowerTitle.includes('mobile') ||
      skillsStr.includes('ios') ||
      skillsStr.includes('android')
    ) {
      return 'Mobile';
    }

    // Data sub-domains
    if (lowerTitle.includes('machine learning') || lowerTitle.includes('ml')) {
      return 'Machine Learning';
    }
    if (lowerTitle.includes('data engineer')) {
      return 'Data Engineering';
    }
    if (lowerTitle.includes('data analyst')) {
      return 'Data Analysis';
    }

    return undefined;
  }

  /**
   * Extract education qualification from requirements
   */
  private extractEducationQualification(requirements: string): string {
    if (!requirements) return 'Bachelors';

    const lowerReq = requirements.toLowerCase();

    if (lowerReq.includes('phd') || lowerReq.includes('doctorate')) {
      return 'PhD';
    }
    if (
      lowerReq.includes('master') ||
      lowerReq.includes('m.s.') ||
      lowerReq.includes('mba')
    ) {
      return 'Masters';
    }
    if (
      lowerReq.includes('bachelor') ||
      lowerReq.includes('b.s.') ||
      lowerReq.includes('b.a.')
    ) {
      return 'Bachelors';
    }
    if (lowerReq.includes('associate')) {
      return 'Associate';
    }

    return 'Bachelors'; // Default to Bachelors if not specified
  }

  /**
   * Extract years of experience from level and requirements
   */
  private extractExperienceYears(level: string, requirements: string): number {
    // First check explicit level
    if (level) {
      const lowerLevel = level.toLowerCase();
      if (lowerLevel.includes('entry') || lowerLevel.includes('junior'))
        return 0;
      if (lowerLevel.includes('mid') || lowerLevel.includes('intermediate'))
        return 3;
      if (lowerLevel.includes('senior')) return 5;
      if (lowerLevel.includes('lead') || lowerLevel.includes('principal'))
        return 8;
      if (lowerLevel.includes('director') || lowerLevel.includes('executive'))
        return 10;
    }

    // Then check requirements for explicit years
    if (requirements) {
      const yearMatch = requirements.match(/(\d+)[\s\-+]*(?:years?|yrs?)/i);
      if (yearMatch) {
        return parseInt(yearMatch[1]);
      }
    }

    return 0; // Default to entry level
  }

  /**
   * Map experience level to our job level categories
   */
  private mapExperienceLevel(level: string): string {
    if (!level) return 'Entry Level';

    const lowerLevel = level.toLowerCase();

    if (lowerLevel.includes('intern')) return 'Internship';
    if (lowerLevel.includes('entry') || lowerLevel.includes('junior'))
      return 'Entry Level';
    if (lowerLevel.includes('mid') || lowerLevel.includes('intermediate'))
      return 'Mid Level';
    if (lowerLevel.includes('senior')) return 'Senior Level';
    if (lowerLevel.includes('lead') || lowerLevel.includes('principal'))
      return 'Lead';
    if (lowerLevel.includes('manager')) return 'Manager';
    if (lowerLevel.includes('director')) return 'Director';
    if (lowerLevel.includes('executive') || lowerLevel.includes('vp'))
      return 'Executive';

    return 'Entry Level';
  }

  /**
   * Determine work mode from remote flag and employment type
   */
  private determineWorkMode(isRemote: boolean, employmentType: string): string {
    if (isRemote) return 'Remote';

    if (employmentType) {
      const lowerType = employmentType.toLowerCase();
      if (lowerType.includes('remote')) return 'Remote';
      if (lowerType.includes('hybrid')) return 'Hybrid';
      if (lowerType.includes('onsite') || lowerType.includes('office'))
        return 'Onsite';
    }

    return 'Onsite'; // Default to onsite
  }

  /**
   * Determine if job is technical based on title and skills
   */
  private isTechnicalJob(title: string, skills: string[]): boolean {
    const technicalKeywords = [
      'engineer',
      'developer',
      'programmer',
      'architect',
      'devops',
      'data scientist',
      'machine learning',
      'ai',
      'software',
      'technical',
    ];

    const lowerTitle = title.toLowerCase();
    const hasTitleKeyword = technicalKeywords.some((keyword) =>
      lowerTitle.includes(keyword),
    );

    if (hasTitleKeyword) return true;

    // Check skills for technical indicators
    const technicalSkills = [
      'javascript',
      'python',
      'java',
      'c++',
      'react',
      'node',
      'aws',
      'docker',
      'kubernetes',
      'sql',
      'mongodb',
      'tensorflow',
      'pytorch',
    ];

    if (skills && skills.length > 0) {
      const lowerSkills = skills.map((s) => s.toLowerCase());
      return technicalSkills.some((techSkill) =>
        lowerSkills.some((skill) => skill.includes(techSkill)),
      );
    }

    return false;
  }

  /**
   * Extract skills from description by looking for keywords
   */
  private extractSkillsFromDescription(description: string): string[] {
    if (!description) return [];

    const lowerDesc = description.toLowerCase();
    const commonSkills = [
      'javascript',
      'typescript',
      'react',
      'node',
      'angular',
      'vue',
      'python',
      'java',
      'c++',
      'c#',
      '.net',
      'aws',
      'azure',
      'gcp',
      'sql',
      'mongodb',
      'postgresql',
      'docker',
      'kubernetes',
      'terraform',
      'jenkins',
      'git',
      'agile',
      'scrum',
      'rest',
      'graphql',
      'microservices',
      'html',
      'css',
      'sas',
      'r',
      'tableau',
      'power bi',
      'spark',
      'hadoop',
      'excel',
      'communication',
      'leadership',
      'problem solving',
    ];

    const foundSkills = commonSkills.filter((skill) => {
      // Use word boundary to avoid partial matches (e.g., "java" in "javascript")
      // Special case for C++ and .NET as they contain special regex characters
      let pattern: RegExp;
      if (skill === 'c++') {
        pattern = /\bc\+\+/i;
      } else if (skill === '.net') {
        pattern = /\.net\b/i;
      } else if (skill === 'r') {
        pattern = /\br\b/i;
      } else {
        pattern = new RegExp(`\\b${skill}\\b`, 'i');
      }
      return pattern.test(lowerDesc);
    });

    return Array.from(new Set(foundSkills));
  }
}
