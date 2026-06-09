import { Controller, All, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { BgJobsService } from './bg-jobs.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ConfigService } from '@nestjs/config';

@Controller('bg-jobs')
@UseGuards(ClerkAuthGuard, RolesGuard)
@Roles('admin', 'super admin')
export class BgJobsController {
  private readonly apiUrl: string;

  constructor(
    private readonly bgJobsService: BgJobsService,
    private readonly config: ConfigService,
  ) {
    this.apiUrl = String(this.config.get('BG_JOBS_API_URL') || '').trim().replace(/\/$/, '');
  }

  @All('*')
  async proxyRequest(@Req() req: Request, @Res() res: Response) {
    try {
      let railwayToken = await this.bgJobsService.getToken();
      
      const targetPathAndQuery = req.url.replace('/api/bg-jobs', '');
      const targetUrl = `${this.apiUrl}${targetPathAndQuery}`;
      
      const headers: Record<string, string> = {
        'Authorization': `Bearer ${railwayToken}`,
        'Content-Type': req.headers['content-type'] || 'application/json',
        'Accept': req.headers['accept'] || 'application/json',
      };

      const fetchOptions: RequestInit = {
        method: req.method,
        headers,
      };

      if (req.method !== 'GET' && req.method !== 'HEAD' && Object.keys(req.body || {}).length > 0) {
        fetchOptions.body = JSON.stringify(req.body);
      }

      let response = await fetch(targetUrl, fetchOptions);

      if (response.status === 401) {
        this.bgJobsService.clearCachedToken();
        railwayToken = await this.bgJobsService.getToken();
        headers['Authorization'] = `Bearer ${railwayToken}`;
        response = await fetch(targetUrl, fetchOptions);
      }
      
      // Copy status
      res.status(response.status);
      
      // Try to parse JSON and send, otherwise send text
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await response.json();
        return res.json(data);
      } else {
        const text = await response.text();
        return res.send(text);
      }
    } catch (error: any) {
      console.error('Proxy error to BG Jobs:', error);
      return res.status(500).json({ error: 'Internal Server Error forwarding request to BG Jobs', message: error.message });
    }
  }
}
