// Feature: uuid-public-ids-company-filters, Property 13: Migration idempotency
// Feature: uuid-public-ids-company-filters, Property 14: No NULL publicIds after migration

import { AddPublicIdToRawJobs1774000000000 } from './1774000000000-AddPublicIdToRawJobs';
import { AddPublicIdToCompanies1774000001000 } from './1774000001000-AddPublicIdToCompanies';

function makeMockQueryRunner() {
    return {
        query: jest.fn().mockResolvedValue(undefined),
    } as any;
}

// Feature: uuid-public-ids-company-filters, Property 13: Migration idempotency
describe('Property 13: Migration idempotency', () => {
    describe('AddPublicIdToRawJobs1774000000000', () => {
        it('up() can be called twice without throwing', async () => {
            const migration = new AddPublicIdToRawJobs1774000000000();
            const runner = makeMockQueryRunner();
            await expect(migration.up(runner)).resolves.not.toThrow();
            await expect(migration.up(runner)).resolves.not.toThrow();
        });

        it('down() can be called twice without throwing', async () => {
            const migration = new AddPublicIdToRawJobs1774000000000();
            const runner = makeMockQueryRunner();
            await expect(migration.down(runner)).resolves.not.toThrow();
            await expect(migration.down(runner)).resolves.not.toThrow();
        });

        it('up() SQL contains ADD COLUMN IF NOT EXISTS for public_id', async () => {
            const migration = new AddPublicIdToRawJobs1774000000000();
            const runner = makeMockQueryRunner();
            await migration.up(runner);
            const calls: string[] = runner.query.mock.calls.map((c: any[]) => c[0] as string);
            const addColumnCall = calls.find(
                (sql) =>
                    /ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS/i.test(sql) &&
                    /public_id/i.test(sql),
            );
            expect(addColumnCall).toBeDefined();
        });

        it('up() SQL contains IF NOT EXISTS guard for unique constraint', async () => {
            const migration = new AddPublicIdToRawJobs1774000000000();
            const runner = makeMockQueryRunner();
            await migration.up(runner);
            const calls: string[] = runner.query.mock.calls.map((c: any[]) => c[0] as string);
            const constraintCall = calls.find(
                (sql) => /IF\s+NOT\s+EXISTS/i.test(sql) && /uq_raw_jobs_public_id/i.test(sql),
            );
            expect(constraintCall).toBeDefined();
        });

        it('down() SQL contains DROP COLUMN IF EXISTS for public_id', async () => {
            const migration = new AddPublicIdToRawJobs1774000000000();
            const runner = makeMockQueryRunner();
            await migration.down(runner);
            const calls: string[] = runner.query.mock.calls.map((c: any[]) => c[0] as string);
            const dropCall = calls.find(
                (sql) =>
                    /DROP\s+COLUMN\s+IF\s+EXISTS/i.test(sql) &&
                    /public_id/i.test(sql),
            );
            expect(dropCall).toBeDefined();
        });
    });

    describe('AddPublicIdToCompanies1774000001000', () => {
        it('up() can be called twice without throwing', async () => {
            const migration = new AddPublicIdToCompanies1774000001000();
            const runner = makeMockQueryRunner();
            await expect(migration.up(runner)).resolves.not.toThrow();
            await expect(migration.up(runner)).resolves.not.toThrow();
        });

        it('down() can be called twice without throwing', async () => {
            const migration = new AddPublicIdToCompanies1774000001000();
            const runner = makeMockQueryRunner();
            await expect(migration.down(runner)).resolves.not.toThrow();
            await expect(migration.down(runner)).resolves.not.toThrow();
        });

        it('up() SQL contains ADD COLUMN IF NOT EXISTS for public_id', async () => {
            const migration = new AddPublicIdToCompanies1774000001000();
            const runner = makeMockQueryRunner();
            await migration.up(runner);
            const calls: string[] = runner.query.mock.calls.map((c: any[]) => c[0] as string);
            const addColumnCall = calls.find(
                (sql) =>
                    /ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS/i.test(sql) &&
                    /public_id/i.test(sql),
            );
            expect(addColumnCall).toBeDefined();
        });

        it('up() SQL contains IF NOT EXISTS guard for unique constraint', async () => {
            const migration = new AddPublicIdToCompanies1774000001000();
            const runner = makeMockQueryRunner();
            await migration.up(runner);
            const calls: string[] = runner.query.mock.calls.map((c: any[]) => c[0] as string);
            const constraintCall = calls.find(
                (sql) => /IF\s+NOT\s+EXISTS/i.test(sql) && /uq_companies_public_id/i.test(sql),
            );
            expect(constraintCall).toBeDefined();
        });

        it('down() SQL contains DROP COLUMN IF EXISTS for public_id', async () => {
            const migration = new AddPublicIdToCompanies1774000001000();
            const runner = makeMockQueryRunner();
            await migration.down(runner);
            const calls: string[] = runner.query.mock.calls.map((c: any[]) => c[0] as string);
            const dropCall = calls.find(
                (sql) =>
                    /DROP\s+COLUMN\s+IF\s+EXISTS/i.test(sql) &&
                    /public_id/i.test(sql),
            );
            expect(dropCall).toBeDefined();
        });
    });
});

// Feature: uuid-public-ids-company-filters, Property 14: No NULL publicIds after migration
describe('Property 14: No NULL publicIds after migration', () => {
    describe('AddPublicIdToRawJobs1774000000000', () => {
        it('up() calls UPDATE ... SET public_id = gen_random_uuid()::varchar WHERE public_id IS NULL', async () => {
            const migration = new AddPublicIdToRawJobs1774000000000();
            const runner = makeMockQueryRunner();
            await migration.up(runner);
            const calls: string[] = runner.query.mock.calls.map((c: any[]) => c[0] as string);
            const updateCall = calls.find(
                (sql) =>
                    /UPDATE/i.test(sql) &&
                    /gen_random_uuid\(\)::varchar/i.test(sql) &&
                    /IS\s+NULL/i.test(sql),
            );
            expect(updateCall).toBeDefined();
        });

        it('up() ensures no NULLs remain: UPDATE targets raw_jobs table', async () => {
            const migration = new AddPublicIdToRawJobs1774000000000();
            const runner = makeMockQueryRunner();
            await migration.up(runner);
            const calls: string[] = runner.query.mock.calls.map((c: any[]) => c[0] as string);
            const updateCall = calls.find(
                (sql) =>
                    /UPDATE/i.test(sql) &&
                    /raw_jobs/i.test(sql) &&
                    /IS\s+NULL/i.test(sql),
            );
            expect(updateCall).toBeDefined();
        });
    });

    describe('AddPublicIdToCompanies1774000001000', () => {
        it('up() calls UPDATE ... SET public_id = gen_random_uuid()::varchar WHERE public_id IS NULL', async () => {
            const migration = new AddPublicIdToCompanies1774000001000();
            const runner = makeMockQueryRunner();
            await migration.up(runner);
            const calls: string[] = runner.query.mock.calls.map((c: any[]) => c[0] as string);
            const updateCall = calls.find(
                (sql) =>
                    /UPDATE/i.test(sql) &&
                    /gen_random_uuid\(\)::varchar/i.test(sql) &&
                    /IS\s+NULL/i.test(sql),
            );
            expect(updateCall).toBeDefined();
        });

        it('up() ensures no NULLs remain: UPDATE targets companies table', async () => {
            const migration = new AddPublicIdToCompanies1774000001000();
            const runner = makeMockQueryRunner();
            await migration.up(runner);
            const calls: string[] = runner.query.mock.calls.map((c: any[]) => c[0] as string);
            const updateCall = calls.find(
                (sql) =>
                    /UPDATE/i.test(sql) &&
                    /companies/i.test(sql) &&
                    /IS\s+NULL/i.test(sql),
            );
            expect(updateCall).toBeDefined();
        });
    });
});
