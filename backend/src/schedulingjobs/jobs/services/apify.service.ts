import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApifyClient } from 'apify-client';

export interface ApifyJobData {
  id: string;
  title: string;
  company: {
    id: string;
    name: string;
    logo?: string;
    website?: string;
    description?: string;
    employeeCount?: number;
    industry?: string;
  };
  location: {
    city?: string;
    state?: string;
    country?: string;
    remote?: boolean;
  };
  description: string;
  requirements?: string;
  responsibilities?: string;
  benefits?: string;
  salary?: {
    min?: number;
    max?: number;
    currency?: string;
    period?: string;
  };
  employmentType?: string;
  experienceLevel?: string;
  skills?: string[];
  postedAt?: string;
  applicationUrl?: string;
  easyApply?: boolean;
  workAuthorization?: string;
}

@Injectable()
export class ApifyService {
  private readonly logger = new Logger(ApifyService.name);
  private client: ApifyClient;
  private actorId: string;

  constructor(private configService: ConfigService) {
    const token = this.configService.get<string>('APIFY_TOKEN');
    this.actorId = this.configService.get<string>(
      'APIFY_ACTOR_ID',
      'misceres/linkedin-jobs-scraper',
    );

    if (token) {
      this.client = new ApifyClient({
        token,
      });
      this.logger.log('Apify client initialized');
    } else {
      this.logger.warn(
        'APIFY_TOKEN not configured. Apify service will not work.',
      );
    }
  }

  async fetchJobs(params: {
    searchQueries?: string[];
    locations?: string[];
    maxResults?: number;
  }): Promise<ApifyJobData[]> {
    if (!this.client) {
      this.logger.error('Apify client not configured');
      return [];
    }

    try {
      // Generate search URLs for curious_coder/linkedin-jobs-scraper
      const queries = params.searchQueries || [
        'software engineer',
        'data scientist',
        'product manager',
      ];
      const jobLocations = params.locations || ['United States', 'Remote'];

      const searchUrls = queries.flatMap((query) =>
        jobLocations.map(
          (loc) =>
            `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(query)}&location=${encodeURIComponent(loc)}`,
        ),
      );

      const input = {
        urls: searchUrls,
        count: params.maxResults || 100,
        proxyConfiguration: {
          useApifyProxy: true,
        },
      };

      this.logger.log(
        `Starting Apify actor ${this.actorId} with input:`,
        input,
      );

      // Start the actor
      const run = await this.client.actor(this.actorId).call(input);

      // Wait for the run to finish
      await this.client.run(run.id).waitForFinish();

      // Get the dataset
      const { items } = await this.client
        .dataset(run.defaultDatasetId)
        .listItems();

      this.logger.log(`Fetched ${items.length} jobs from Apify`);

      // Transform the data to our format
      return this.transformApifyData(items);
    } catch (error) {
      this.logger.error('Error fetching jobs from Apify:', error);
      throw error;
    }
  }

  private transformApifyData(items: any[]): ApifyJobData[] {
    return items
      .map((item) => {
        try {
          return {
            id: item.jobId || item.id || this.generateJobId(item),
            title:
              item.positionName ||
              item.title ||
              item.jobTitle ||
              'Untitled Position',
            company: {
              id:
                item.companyId ||
                item.company?.id ||
                this.generateCompanyId(item),
              name: item.companyName || item.company?.name || 'Unknown Company',
              logo: item.companyLogo || item.company?.logo,
              website: item.companyWebsite || item.company?.website,
              description: item.companyDescription || item.company?.description,
              employeeCount: this.parseEmployeeCount(
                item.companySize || item.company?.size,
              ),
              industry: item.companyIndustry || item.company?.industry,
            },
            location: {
              city:
                item.location?.city || this.parseLocation(item.location)?.city,
              state:
                item.location?.state ||
                this.parseLocation(item.location)?.state,
              country:
                item.location?.country ||
                this.parseLocation(item.location)?.country ||
                'United States',
              remote: item.remote || item.workType?.includes('Remote'),
            },
            description:
              item.descriptionText ||
              item.description ||
              item.jobDescription ||
              '',
            requirements: item.requirements || item.qualifications,
            responsibilities: item.responsibilities || item.duties,
            benefits: item.benefits || item.perks,
            salary: this.parseSalary(item.salary || item.compensation),
            employmentType: item.employmentType || item.jobType || 'Full-time',
            experienceLevel: item.experienceLevel || item.seniorityLevel,
            skills: this.parseSkills(item.skills || item.requiredSkills),
            postedAt:
              item.postedAt || item.datePosted || new Date().toISOString(),
            applicationUrl: item.applicationUrl || item.link || item.url,
            easyApply: item.easyApply || false,
            workAuthorization: item.workAuthorization || item.visaSponsorship,
          };
        } catch (error) {
          this.logger.error(
            `Error transforming job item: ${error.message}`,
            item,
          );
          return null;
        }
      })
      .filter((item) => item !== null);
  }

  private generateJobId(item: any): string {
    // Generate a unique ID based on company name and job title
    const str = `${item.companyName || ''}-${item.title || ''}-${Date.now()}`;
    return Buffer.from(str).toString('base64').substring(0, 20);
  }

  private generateCompanyId(item: any): string {
    // Generate a unique ID based on company name
    const str = `${item.companyName || item.company?.name || 'unknown'}-${Date.now()}`;
    return Buffer.from(str).toString('base64').substring(0, 20);
  }

  private parseEmployeeCount(size: string): number | undefined {
    if (!size) return undefined;

    // Parse strings like "1-10", "10-50", "1000+"
    const match = size.match(/\d+/);
    return match ? parseInt(match[0]) : undefined;
  }

  private parseLocation(location: string | any): {
    city?: string;
    state?: string;
    country?: string;
  } {
    if (!location) return {};

    if (typeof location === 'object') {
      return {
        city: location.city,
        state: location.state,
        country: location.country,
      };
    }

    // Parse string location like "San Francisco, CA, USA"
    const parts = location.split(',').map((p) => p.trim());
    return {
      city: parts[0],
      state: parts[1],
      country: parts[2] || 'United States',
    };
  }

  private parseSalary(salary: any): {
    min?: number;
    max?: number;
    currency?: string;
    period?: string;
  } {
    if (!salary) return {};

    if (typeof salary === 'object') {
      return {
        min: salary.min || salary.minValue,
        max: salary.max || salary.maxValue,
        currency: salary.currency || 'USD',
        period: salary.period || salary.type || 'yearly',
      };
    }

    // Parse string salary like "$100,000 - $150,000"
    const match = salary.match(/\$?([\d,]+)\s*-?\s*\$?([\d,]+)?/);
    if (match) {
      const min = parseInt(match[1].replace(/,/g, ''));
      const max = match[2] ? parseInt(match[2].replace(/,/g, '')) : min;
      return {
        min,
        max,
        currency: 'USD',
        period: 'yearly',
      };
    }

    return {};
  }

  private parseSkills(skills: any): string[] {
    if (!skills) return [];

    if (Array.isArray(skills)) {
      return skills.map((s) => (typeof s === 'string' ? s : s.name || s.skill));
    }

    if (typeof skills === 'string') {
      // Split by comma or semicolon
      return skills
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter((s) => s);
    }

    return [];
  }
}
