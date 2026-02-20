import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class NoopSchedulerService {
    private readonly logger = new Logger(NoopSchedulerService.name);

    async onModuleInit() {
        this.logger.log('Scheduler is DISABLED (No-op mode)');
    }

    async scheduleJobFetch(source: string = 'manual'): Promise<void> {
        this.logger.warn(`scheduleJobFetch called but scheduler is disabled (source: ${source})`);
    }

    async getQueueStatus(): Promise<any> {
        return {
            waiting: 0,
            active: 0,
            completed: 0,
            failed: 0,
            delayed: 0,
            isPaused: true,
            disabled: true,
        };
    }

    async getJobHistory(): Promise<any[]> {
        return [];
    }

    async pauseQueue(): Promise<void> { }
    async resumeQueue(): Promise<void> { }
    async clearQueue(): Promise<void> { }
}
