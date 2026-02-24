# Database Schema Verification Report

**Date**: 2024
**Task**: Verify and update database schema for hierarchical relationships
**Requirements**: 1.1, 2.1

## Executive Summary

✅ **All required columns for hierarchical relationships are present in the database.**

The database schema already supports the hierarchical dependencies required by the job filter optimization feature:
- Industry → Job Role dependency (via `md.job_roles.industry_id`)
- Industry → Company dependency (via `api.companies.industry_id`)
- Jobs → Company relationship (via `api.raw_jobs.our_company_id`)
- Jobs → Role relationship (via `api.raw_jobs.job_role_id`)

## Detailed Findings

### 1. md.job_roles Table

**Schema**:
```sql
CREATE TABLE md.job_roles (
  id              BIGINT PRIMARY KEY,
  industry_id     INTEGER,                    -- ✅ PRESENT
  slug            VARCHAR NOT NULL,
  name            VARCHAR NOT NULL,
  description     VARCHAR,
  created_on      TIMESTAMP NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
  FOREIGN KEY (industry_id) REFERENCES md.industries(id)
);
```

**Status**: ✅ **VERIFIED**
- `industry_id` column exists (type: INTEGER, nullable: YES)
- Foreign key relationship to `md.industries(id)` is established
- This supports **Requirement 1.1**: Industry → Job Role hierarchical dependency

**Sample Query**:
```sql
SELECT jr.id, jr.name as role_name, jr.industry_id
FROM md.job_roles jr
WHERE jr.industry_id = 1;
```

### 2. api.companies Table

**Schema**:
```sql
CREATE TABLE api.companies (
  id              INTEGER PRIMARY KEY,
  api_company_id  VARCHAR,
  company_size    INTEGER,
  company_name    VARCHAR NOT NULL,
  featured        BOOLEAN DEFAULT false,
  about_company   TEXT,
  website         TEXT,
  career_page     TEXT,
  logo_url        TEXT,
  company_type    VARCHAR,
  created_on      TIMESTAMP NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
  updated_on      TIMESTAMP,
  industry_id     BIGINT                      -- ✅ PRESENT
);
```

**Status**: ✅ **VERIFIED**
- `industry_id` column exists (type: BIGINT, nullable: YES)
- This supports **Requirement 2.1**: Industry → Company hierarchical dependency

**Sample Query**:
```sql
SELECT c.id, c.company_name, c.industry_id
FROM api.companies c
WHERE c.industry_id IN (1, 2, 3);
```

### 3. api.raw_jobs Table

**Schema** (relevant columns):
```sql
CREATE TABLE api.raw_jobs (
  id                  INTEGER PRIMARY KEY,
  job_title           TEXT NOT NULL,
  job_description     TEXT,
  our_company_id      INTEGER NOT NULL,       -- ✅ PRESENT
  role                VARCHAR,                -- ⚠️ STRING FIELD (legacy)
  job_role_id         INTEGER,                -- ✅ PRESENT (new)
  industry_id         INTEGER,                -- ✅ PRESENT
  job_category_id     INTEGER,                -- ⚠️ LEGACY FIELD
  job_level           VARCHAR,
  experience_years    SMALLINT,
  salary_min          NUMERIC,
  salary_max          NUMERIC,
  job_work_mode       TEXT,
  city                VARCHAR,
  state               VARCHAR,
  skills              TEXT[],
  work_authorization  TEXT,
  post_date           TIMESTAMP,
  -- ... other columns ...
  FOREIGN KEY (our_company_id) REFERENCES api.companies(id)
);
```

**Status**: ✅ **VERIFIED with Notes**

**Relationships**:
1. ✅ **Jobs → Company**: `our_company_id` → `api.companies.id` (foreign key exists)
2. ✅ **Jobs → Industry**: `industry_id` column exists (type: INTEGER, nullable: YES)
3. ✅ **Jobs → Role**: `job_role_id` column exists (type: INTEGER, nullable: YES)

**Important Notes**:
- The `role` field (VARCHAR) appears to be a legacy string field
- The `job_role_id` field (INTEGER) is the proper foreign key to `md.job_roles.id`
- The `job_category_id` field may be another legacy field that was used to link to job roles
- Current backend code uses `job_category_id` to join with `md.job_roles` in some queries

**Sample Queries**:
```sql
-- Get jobs with company and industry
SELECT j.id, j.job_title, j.our_company_id, j.industry_id, j.job_role_id
FROM api.raw_jobs j
WHERE j.industry_id = 1;

-- Get jobs with full relationships
SELECT 
  j.id, 
  j.job_title, 
  c.company_name, 
  jr.name as role_name,
  i.name as industry_name
FROM api.raw_jobs j
LEFT JOIN api.companies c ON j.our_company_id = c.id
LEFT JOIN md.job_roles jr ON j.job_role_id = jr.id
LEFT JOIN md.industries i ON j.industry_id = i.id
WHERE j.industry_id IN (1, 2);
```

## Foreign Key Relationships

The following foreign key constraints are established:

1. **api.raw_jobs.our_company_id → api.companies.id**
   - Status: ✅ Verified
   - Ensures referential integrity for job-company relationship

2. **md.job_roles.industry_id → md.industries.id**
   - Status: ✅ Verified
   - Ensures referential integrity for role-industry relationship

## Schema Gaps and Recommendations

### 1. Missing Foreign Key: api.companies.industry_id → md.industries.id

**Status**: ⚠️ **MISSING**

While the `industry_id` column exists in `api.companies`, there is no foreign key constraint to `md.industries.id`.

**Recommendation**: Add foreign key constraint for data integrity
```sql
ALTER TABLE api.companies
ADD CONSTRAINT fk_companies_industry
FOREIGN KEY (industry_id) REFERENCES md.industries(id);
```

**Impact**: Low priority - the column exists and can be used for filtering, but adding the FK would ensure data integrity.

### 2. Missing Foreign Key: api.raw_jobs.job_role_id → md.job_roles.id

**Status**: ⚠️ **MISSING**

While the `job_role_id` column exists in `api.raw_jobs`, there is no foreign key constraint to `md.job_roles.id`.

**Recommendation**: Add foreign key constraint for data integrity
```sql
ALTER TABLE api.raw_jobs
ADD CONSTRAINT fk_raw_jobs_job_role
FOREIGN KEY (job_role_id) REFERENCES md.job_roles(id);
```

**Impact**: Low priority - the column exists and can be used for filtering, but adding the FK would ensure data integrity.

### 3. Missing Foreign Key: api.raw_jobs.industry_id → md.industries.id

**Status**: ⚠️ **MISSING**

While the `industry_id` column exists in `api.raw_jobs`, there is no foreign key constraint to `md.industries.id`.

**Recommendation**: Add foreign key constraint for data integrity
```sql
ALTER TABLE api.raw_jobs
ADD CONSTRAINT fk_raw_jobs_industry
FOREIGN KEY (industry_id) REFERENCES md.industries(id);
```

**Impact**: Low priority - the column exists and can be used for filtering, but adding the FK would ensure data integrity.

### 4. Legacy Field Cleanup

**Status**: ⚠️ **NEEDS INVESTIGATION**

The `api.raw_jobs` table has multiple fields that may be redundant:
- `role` (VARCHAR) - legacy string field
- `job_role_id` (INTEGER) - proper foreign key field
- `job_category_id` (INTEGER) - currently used in backend queries to join with `md.job_roles`

**Current Backend Usage**:
The backend code in `jobs.service.ts` currently uses `job_category_id` to join with `md.job_roles`:
```typescript
// From jobs.service.ts line 897-900
SELECT DISTINCT jr.id, jr.name as role_name 
FROM md.job_roles jr
JOIN api.raw_jobs j ON j.job_category_id = jr.id
WHERE j.industry_id = $1
```

**Recommendation**: 
1. Investigate which field is actively populated: `job_role_id` or `job_category_id`
2. Standardize on `job_role_id` as the proper foreign key field
3. Update backend queries to use `job_role_id` instead of `job_category_id`
4. Consider deprecating `job_category_id` and `role` fields after migration

## Entity Updates Required

### 1. Update RawJob Entity

**File**: `backend/src/schedulingjobs/jobs/entities/raw-job.entity.ts`

**Current Status**: ✅ Entity already has `industry_id` column defined

**Recommendation**: Add relationship for `job_role_id` if not already present
```typescript
@Column({ name: 'job_role_id', type: 'integer', nullable: true })
job_role_id: number;

@ManyToOne(() => JobRole)
@JoinColumn({ name: 'job_role_id' })
jobRole: JobRole;
```

### 2. Create JobRole Entity

**File**: `backend/src/profile/entities/job-role.entity.ts` (NEW)

**Status**: ⚠️ **MISSING**

**Recommendation**: Create entity for `md.job_roles` table
```typescript
import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Industry } from './industry.entity';

@Entity('job_roles', { schema: 'md' })
export class JobRole {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ name: 'industry_id', type: 'integer', nullable: true })
  industry_id: number;

  @ManyToOne(() => Industry)
  @JoinColumn({ name: 'industry_id' })
  industry: Industry;

  @Column({ unique: true })
  slug: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  description: string;

  @CreateDateColumn({ name: 'created_on' })
  created_on: Date;
}
```

### 3. Update Company Entity

**File**: `backend/src/schedulingjobs/jobs/entities/company.entity.ts`

**Current Status**: ✅ Entity already has `industry_id` column and relationship defined

No changes needed.

## Migration Files Needed

### Migration 1: Add Foreign Key Constraints (Optional)

**File**: `backend/src/db/migrations/YYYYMMDDHHMMSS-add-foreign-key-constraints.ts`

```typescript
import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddForeignKeyConstraints1234567890123 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add FK for api.companies.industry_id
    await queryRunner.query(`
      ALTER TABLE api.companies
      ADD CONSTRAINT fk_companies_industry
      FOREIGN KEY (industry_id) REFERENCES md.industries(id)
      ON DELETE SET NULL;
    `);

    // Add FK for api.raw_jobs.job_role_id
    await queryRunner.query(`
      ALTER TABLE api.raw_jobs
      ADD CONSTRAINT fk_raw_jobs_job_role
      FOREIGN KEY (job_role_id) REFERENCES md.job_roles(id)
      ON DELETE SET NULL;
    `);

    // Add FK for api.raw_jobs.industry_id
    await queryRunner.query(`
      ALTER TABLE api.raw_jobs
      ADD CONSTRAINT fk_raw_jobs_industry
      FOREIGN KEY (industry_id) REFERENCES md.industries(id)
      ON DELETE SET NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE api.raw_jobs DROP CONSTRAINT IF EXISTS fk_raw_jobs_industry;`);
    await queryRunner.query(`ALTER TABLE api.raw_jobs DROP CONSTRAINT IF EXISTS fk_raw_jobs_job_role;`);
    await queryRunner.query(`ALTER TABLE api.companies DROP CONSTRAINT IF EXISTS fk_companies_industry;`);
  }
}
```

**Priority**: Low - These constraints are optional for the feature to work, but recommended for data integrity.

## Backend Query Updates Needed

### Update getJobRoles Method

**File**: `backend/src/schedulingjobs/jobs/services/jobs.service.ts`

**Current Implementation** (line 890-907):
```typescript
async getJobRoles(industryId?: number): Promise<Array<{ id: number; role_name: string }>> {
  try {
    let query = `SELECT DISTINCT id, name as role_name FROM md.job_roles`;
    const params: any[] = [];

    if (industryId) {
      query = `
        SELECT DISTINCT jr.id, jr.name as role_name 
        FROM md.job_roles jr
        JOIN api.raw_jobs j ON j.job_category_id = jr.id  -- ⚠️ Uses job_category_id
        WHERE j.industry_id = $1
      `;
      params.push(industryId);
    }

    const result = await this.dataSource.query(`${query} ORDER BY role_name ASC`, params);
    return result;
  } catch (error) {
    this.logger.error('Error fetching job roles:', error);
    throw error;
  }
}
```

**Recommended Update**:
```typescript
async getJobRoles(industryId?: number): Promise<Array<{ id: number; role_name: string }>> {
  try {
    let query = `SELECT DISTINCT id, name as role_name FROM md.job_roles`;
    const params: any[] = [];

    if (industryId) {
      // Use the industry_id column directly from md.job_roles table
      query = `
        SELECT DISTINCT jr.id, jr.name as role_name 
        FROM md.job_roles jr
        WHERE jr.industry_id = $1
      `;
      params.push(industryId);
    }

    const result = await this.dataSource.query(`${query} ORDER BY role_name ASC`, params);
    return result;
  } catch (error) {
    this.logger.error('Error fetching job roles:', error);
    throw error;
  }
}
```

**Rationale**: 
- The `md.job_roles` table already has `industry_id` column with FK to `md.industries`
- No need to join through `api.raw_jobs` table
- Simpler, more efficient query
- Directly uses the hierarchical relationship

## Summary

### ✅ What's Already in Place

1. **md.job_roles.industry_id** - Column exists with FK to md.industries
2. **api.companies.industry_id** - Column exists (FK constraint missing but not critical)
3. **api.raw_jobs.our_company_id** - Column exists with FK to api.companies
4. **api.raw_jobs.industry_id** - Column exists (FK constraint missing but not critical)
5. **api.raw_jobs.job_role_id** - Column exists (FK constraint missing but not critical)

### ⚠️ Recommended Actions (Optional)

1. **Add Foreign Key Constraints** (Low Priority)
   - api.companies.industry_id → md.industries.id
   - api.raw_jobs.job_role_id → md.job_roles.id
   - api.raw_jobs.industry_id → md.industries.id

2. **Create JobRole Entity** (Medium Priority)
   - Create `backend/src/profile/entities/job-role.entity.ts`
   - Enables TypeORM relationships and type safety

3. **Update Backend Queries** (High Priority)
   - Update `getJobRoles()` to use `md.job_roles.industry_id` directly
   - Remove unnecessary join through `api.raw_jobs` table
   - Investigate and standardize on `job_role_id` vs `job_category_id`

4. **Update RawJob Entity** (Medium Priority)
   - Add `job_role_id` relationship to JobRole entity
   - Add proper TypeORM decorators

### 🎯 Impact on Feature Implementation

**No blocking issues found.** The database schema fully supports the hierarchical filter dependencies required by the feature:

- ✅ Industry → Job Role filtering can be implemented immediately
- ✅ Industry → Company filtering can be implemented immediately
- ✅ Jobs → Company relationship is properly established
- ✅ Jobs → Industry relationship exists
- ✅ Jobs → Role relationship exists (via job_role_id)

The feature can proceed to implementation without any schema migrations. The recommended actions above are for code quality and data integrity improvements, but are not blockers.

## Next Steps

1. ✅ **Task 1 Complete**: Schema verification done
2. ➡️ **Proceed to Task 2**: Implement backend filtered master data endpoints
3. Consider implementing recommended query updates during Task 2
4. Consider creating JobRole entity during Task 2 for better type safety
5. Foreign key constraints can be added later as a separate maintenance task
