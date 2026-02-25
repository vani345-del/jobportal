import { Client } from 'pg';
import { config } from 'dotenv';

config();

const client = new Client({
    connectionString: "postgresql://postgres:fbeViCgWXSXlxosMKYopIqdwmOHVJVIP@turntable.proxy.rlwy.net:47103/career-panda",
    ssl: { rejectUnauthorized: false }
});

async function seed() {
    try {
        await client.connect();
        console.log('🌱 Starting database reset and seeding...');

        // 1. Delete existing data in correct order
        console.log('🗑️ Clearing existing data...');
        await client.query('TRUNCATE api.raw_jobs CASCADE');
        await client.query('TRUNCATE api.companies CASCADE');
        await client.query('TRUNCATE md.job_roles CASCADE');
        await client.query('TRUNCATE md.industries CASCADE');
        await client.query('TRUNCATE md.skills CASCADE');
        console.log('✅ Tables cleared');

        // 2. Seed Industries
        console.log('🏗️ Seeding Industries...');
        const industries = [
            [1, 'technology', 'Technology'],
            [2, 'finance', 'Finance'],
            [3, 'healthcare', 'Healthcare'],
            [4, 'education', 'Education'],
            [5, 'manufacturing', 'Manufacturing']
        ];
        for (const [id, slug, name] of industries) {
            await client.query('INSERT INTO md.industries (id, slug, name) VALUES ($1, $2, $3)', [id, slug, name]);
        }

        // 3. Seed Skills
        console.log('🏗️ Seeding Skills...');
        const skills = [
            [1, 'javascript', 'JavaScript', 'Technical'],
            [2, 'python', 'Python', 'Technical'],
            [3, 'react', 'React', 'Technical'],
            [4, 'nodejs', 'Node.js', 'Technical'],
            [5, 'sql', 'SQL', 'Technical'],
            [6, 'project-management', 'Project Management', 'Soft Skill'],
            [7, 'data-analysis', 'Data Analysis', 'Technical'],
            [8, 'marketing', 'Marketing', 'Business'],
            [9, 'sales', 'Sales', 'Business'],
            [10, 'design', 'UI/UX Design', 'Creative']
        ];
        for (const [id, slug, name, category] of skills) {
            await client.query('INSERT INTO md.skills (id, slug, name, category) VALUES ($1, $2, $3, $4)', [id, slug, name, category]);
        }

        // 4. Seed Job Roles
        console.log('🏗️ Seeding Job Roles...');
        const jobRoles = [
            [1, 'software-engineer', 'Software Engineer', 'Develops and maintains software applications', 1],
            [2, 'data-scientist', 'Data Scientist', 'Analyzes and interprets complex data', 1],
            [3, 'product-manager', 'Product Manager', 'Leads product strategy and development', 1],
            [4, 'financial-analyst', 'Financial Analyst', 'Provides financial insights and planning', 2],
            [5, 'investment-banker', 'Investment Banker', 'Manages investment portfolios and transactions', 2],
            [6, 'nurse', 'Registered Nurse', 'Provides patient care and support', 3],
            [7, 'doctor', 'Medical Doctor', 'Diagnoses and treats patients', 3],
            [8, 'teacher', 'Teacher', 'Educates students in various subjects', 4],
            [9, 'professor', 'Professor', 'Conducts research and teaches at university level', 4],
            [10, 'mechanical-engineer', 'Mechanical Engineer', 'Designs and builds mechanical systems', 5]
        ];
        for (const [id, slug, name, description, indId] of jobRoles) {
            await client.query('INSERT INTO md.job_roles (id, slug, name, description, industry_id) VALUES ($1, $2, $3, $4, $5)', [id, slug, name, description, indId]);
        }

        // 5. Seed Companies
        console.log('🏗️ Seeding Companies...');
        const companies = [
            [1, 'openai', 1000, 'OpenAI', true, 1, 'Leading AI research laboratory', 'https://openai.com', 'https://openai.com/careers', 'https://logo.clearbit.com/openai.com', 'Private'],
            [2, 'apple', 150000, 'Apple Inc.', true, 1, 'Think Different', 'https://apple.com', 'https://apple.com/careers', 'https://logo.clearbit.com/apple.com', 'Public'],
            [3, 'goldman-sachs', 45000, 'Goldman Sachs', false, 2, 'Global investment banking firm', 'https://gs.com', 'https://gs.com/careers', 'https://logo.clearbit.com/goldman-sachs.com', 'Public'],
            [4, 'mayo-clinic', 73000, 'Mayo Clinic', false, 3, 'Nonprofit academic medical center', 'https://mayoclinic.org', 'https://jobs.mayoclinic.org', 'https://logo.clearbit.com/mayoclinic.org', 'Nonprofit'],
            [5, 'playon-sports', 500, 'PlayOn Sports', true, 1, 'High school sports media company', 'https://playonsports.com', 'https://playonsports.com/careers', 'https://logo.clearbit.com/playonsports.com', 'Private']
        ];
        for (const [id, apiId, size, name, featured, indId, about, site, career, logo, type] of companies) {
            await client.query('INSERT INTO api.companies (id, api_company_id, company_size, company_name, featured, industry_id, about_company, website, career_page, logo_url, company_type) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
                [id, apiId, size, name, featured, indId, about, site, career, logo, type]);
        }

        // 6. Seed Raw Jobs
        console.log('🏗️ Seeding Raw Jobs...');
        const rawJobs = [
            // id, api_job_id, job_link, api_company_id, job_title, job_description, easy_apply, job_apply_grad, job_benefits, our_company_id, job_domain, job_sub_domain, education_qualification, experience_years, industry_id, post_date, last_date, role, job_level, city, state, country, salary_max, salary_min, salary_type, security_clearance, shift_schedule, sponsorship, requirements, responsibilities, skills, travel_requirement, job_work_mode, status, technical, job_role_id, salary_currency, work_authorization
            [1, 'job-1', 'https://openai.com/jobs/1', 'openai', 'Full Stack Engineer', 'Join our team to build next-gen AI tools.', true, 'High', 'Dental, Medical, Vision, 401k', 1, 'Engineering', 'Full Stack', 'Bachelors', 5, 1, new Date(), new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'Software Engineer', 'Senior Level', 'San Francisco', 'CA', 'USA', 250000, 180000, 'Yearly', 'None', 'Full-time', 'H1B Supported', 'Python, React, SQL', 'Build features, optimize API', ['JavaScript', 'Python', 'React', 'SQL'], 'No', 'Hybrid', true, true, 1, 'USD', 'US Citizen, Green Card, H1B'],
            [2, 'job-2', 'https://openai.com/jobs/2', 'openai', 'Data Scientist', 'Help us understand AI behavior.', false, 'Medium', 'Dental, Medical, 401k', 1, 'Data Science', 'ML', 'Masters', 3, 1, new Date(), new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'Data Scientist', 'Mid Level', 'Remote', 'Remote', 'USA', 220000, 160000, 'Yearly', 'None', 'Full-time', 'No', 'Python, SQL, Math', 'Research, Data mining', ['Python', 'SQL', 'Data Analysis'], 'No', 'Remote', true, true, 2, 'USD', 'US Citizen'],
            [3, 'job-3', 'https://apple.com/jobs/3', 'apple', 'iOS Developer', 'Build the future of communication.', true, 'Instant', 'All benefits', 2, 'Engineering', 'Mobile', 'Bachelors', 15, 1, new Date(), new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'Software Engineer', 'Senior Level', 'Cupertino', 'CA', 'USA', 300000, 200000, 'Yearly', 'None', 'Full-time', 'Maybe', 'Swift, iOS', 'Apple ecosystem developemnt', ['JavaScript', 'Design'], 'Occasional', 'In-office', true, true, 1, 'USD', 'US Citizen'],
            [4, 'job-4', 'https://gs.com/jobs/4', 'goldman-sachs', 'Financial Analyst', 'Market risk analysis.', false, 'Manual', 'Standard', 3, 'Finance', 'Risk', 'CFA', 2, 2, new Date(), new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'Financial Analyst', 'Entry Level', 'New York', 'NY', 'USA', 150000, 100000, 'Yearly', 'None', 'Full-time', 'No', 'Excel, SQL', 'Financial modeling', ['SQL', 'Data Analysis'], 'No', 'In-office', true, false, 4, 'USD', 'US Citizen'],
            [5, 'job-5', 'https://playonsports.com/jobs/5', 'playon-sports', 'Video Streaming Engineer', 'Scale high school sports streaming.', true, 'High', 'Unlimited PTO', 5, 'Engineering', 'Streaming', 'Bachelors', 4, 1, new Date(), new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'Software Engineer', 'Mid Level', 'Atlanta', 'GA', 'USA', 180000, 130000, 'Yearly', 'None', 'Full-time', 'H1B Supported', 'Node, AWS', 'Streaming optimization', ['Node.js', 'JavaScript'], 'No', 'Hybrid', true, true, 1, 'USD', 'H1B'],
            [6, 'job-6', 'https://mayoclinic.org/jobs/6', 'mayo-clinic', 'Head Nurse', 'Manage surgery patient care.', false, 'Medium', 'Comprehensive', 4, 'Healthcare', 'Nursing', 'Nursing Degree', 10, 3, new Date(), new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'Registered Nurse', 'Lead', 'Rochester', 'MN', 'USA', 120000, 90000, 'Yearly', 'None', 'Evening Shift', 'No', 'Patient care expert', 'Team management', ['Project Management'], 'No', 'In-office', true, false, 6, 'USD', 'US Citizen']
        ];

        for (const row of rawJobs) {
            await client.query(`
                INSERT INTO api.raw_jobs (
                    id, api_job_id, job_link, api_company_id, job_title, job_description, easy_apply, job_apply_grad, job_benefits, 
                    our_company_id, job_domain, job_sub_domain, education_qualification, experience_years, industry_id, 
                    post_date, last_date, role, job_level, city, state, country, salary_max, salary_min, salary_type, 
                    security_clearance, shift_schedule, sponsorship, requirements, responsibilities, skills, 
                    travel_requirement, job_work_mode, status, technical, job_role_id, salary_currency, work_authorization
                ) VALUES (
                    $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37, $38
                )`, row);
        }

        console.log('✅ Seeding completed successfully!');

    } catch (err) {
        console.error('❌ Error seeding database:', err);
    } finally {
        await client.end();
    }
}

seed();
