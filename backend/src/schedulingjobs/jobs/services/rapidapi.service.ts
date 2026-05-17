import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as https from 'https';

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
export class RapidAPIService {
  private readonly logger = new Logger(RapidAPIService.name);
  private rapidapiKey: string | undefined;
  private rapidapiHost: string;

  constructor(private configService: ConfigService) {
    this.rapidapiKey = this.configService.get<string>('RAPIDAPI_KEY');
    this.rapidapiHost = this.configService.get<string>(
      'RAPIDAPI_HOST',
      'jsearch.p.rapidapi.com',
    );

    if (!this.rapidapiKey) {
      this.logger.warn(
        'RAPIDAPI_KEY not configured. RapidAPI service will not work.',
      );
    } else {
      this.logger.log('RapidAPI service initialized');
    }
  }

  async fetchJobs(params: {
    searchQueries?: string[];
    locations?: string[];
    maxResults?: number;
  }): Promise<ApifyJobData[]> {
    if (!this.rapidapiKey) {
      this.logger.error('RapidAPI key not configured');
      return [];
    }

    const allJobs: ApifyJobData[] = [];
    const queries = params.searchQueries || [
      'software engineer',
      'data scientist',
      'product manager',
    ];
    const locations = params.locations || ['United States'];
    const pageSize = 10;
    const maxPages = 1; // Fetch only 1 page to speed up testing

    try {
      this.logger.log(
        `Starting job fetch with ${queries.length} queries and ${locations.length} locations`,
      );

      // Fetch jobs for each query and location combination
      for (const query of queries) {
        for (const location of locations) {
          this.logger.log(
            `Fetching jobs for query: "${query}" in location: "${location}"`,
          );

          try {
            const jobs = await this.fetchJobsForQueryAndLocation(
              query,
              location,
              pageSize,
              maxPages,
            );
            this.logger.log(
              `Got ${jobs.length} jobs for "${query}" in "${location}"`,
            );
            allJobs.push(...jobs);
          } catch (error) {
            this.logger.error(
              `Error fetching jobs for query="${query}", location="${location}": ${error.message}`,
              error.stack,
            );
            // Continue with next location/query on error
          }
        }
      }

      this.logger.log(`Fetched total ${allJobs.length} jobs from RapidAPI`);
      return allJobs;
    } catch (error) {
      this.logger.error('Error fetching jobs from RapidAPI:', error);
      throw error;
    }
  }

  private async fetchJobsForQueryAndLocation(
    query: string,
    location: string,
    pageSize: number,
    maxPages: number,
  ): Promise<ApifyJobData[]> {
    const jobs: ApifyJobData[] = [];

    for (let page = 1; page <= maxPages; page++) {
      try {
        const jobData = await this.makeRapidAPIRequest(
          query,
          location,
          page,
          pageSize,
        );

        if (jobData && jobData.data && Array.isArray(jobData.data)) {
          const transformedJobs = this.transformRapidAPIData(
            jobData.data,
            query,
            location,
          );
          jobs.push(...transformedJobs);

          // Stop if we get no more results
          if (jobData.data.length < pageSize) {
            break;
          }
        }
      } catch (error) {
        this.logger.error(
          `Error fetching page ${page} for query="${query}", location="${location}":`,
          error,
        );
        break; // Stop pagination on error
      }
    }

    return jobs;
  }

  private makeRapidAPIRequest(
    query: string,
    location: string,
    page: number,
    pageSize: number,
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const options = {
        method: 'GET',
        hostname: this.rapidapiHost,
        port: null,
        path: `/search?query=${encodeURIComponent(query)}&location=${encodeURIComponent(location)}&page=${page}&num_pages=1&country=us&date_posted=all`,
        headers: {
          'x-rapidapi-key': this.rapidapiKey,
          'x-rapidapi-host': this.rapidapiHost,
        },
      };

      let timeoutId: NodeJS.Timeout;

      const req = https.request(options, (res) => {
        const chunks: Buffer[] = [];

        res.on('data', (chunk: Buffer) => {
          chunks.push(chunk);
        });

        res.on('end', () => {
          clearTimeout(timeoutId);
          try {
            const body = Buffer.concat(chunks).toString();
            const data = JSON.parse(body);
            resolve(data);
          } catch (error) {
            reject(new Error(`Failed to parse RapidAPI response: ${error}`));
          }
        });
      });

      req.on('error', (error) => {
        clearTimeout(timeoutId);
        reject(new Error(`RapidAPI request failed: ${error.message}`));
      });

      timeoutId = setTimeout(() => {
        req.destroy();
        reject(
          new Error(
            `Request timeout for query="${query}", location="${location}"`,
          ),
        );
      }, 30000); // 30 second timeout

      req.end();
    });
  }

  private transformRapidAPIData(
    items: any[],
    query: string,
    location: string,
  ): ApifyJobData[] {
    return items
      .map((item) => {
        try {
          return {
            id: item.job_id || `rapid-${Date.now()}-${Math.random()}`,
            title: item.job_title || 'Untitled Position',
            company: {
              id:
                item.employer_name?.toLowerCase().replace(/\s+/g, '-') ||
                `company-${Date.now()}`,
              name: item.employer_name || 'Unknown Company',
              logo: item.employer_logo,
              website: item.employer_website,
              description: item.job_description?.substring(0, 500),
              employeeCount: undefined,
              industry: undefined,
            },
            location: {
              city: this.extractCity(item.job_city),
              state: this.extractState(item.job_state),
              country: item.job_country || 'United States',
              remote:
                item.job_is_remote === true ||
                item.job_employment_type?.includes('Remote'),
            },
            description: item.job_description || '',
            requirements: undefined,
            responsibilities: undefined,
            benefits: undefined,
            salary: {
              min: item.job_min_salary,
              max: item.job_max_salary,
              currency: item.job_salary_currency || 'USD',
              period: 'yearly',
            },
            employmentType: item.job_employment_type || 'Full-time',
            experienceLevel: undefined,
            skills: item.job_required_skills || [], // Use RapidAPI skills only, don't extract from description
            postedAt:
              item.job_posted_at_datetime_utc || new Date().toISOString(),
            applicationUrl: item.job_apply_link || item.job_google_link,
            easyApply: false,
            workAuthorization: undefined,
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

  private extractCity(city: string): string | undefined {
    return city || undefined;
  }

  private extractState(state: string): string | undefined {
    return state || undefined;
  }
}
