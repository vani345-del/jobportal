import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config();

const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'careerpanda',
  synchronize: false,
  logging: true,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

const JOB_ROLES = [
  { slug: 'software-engineer', name: 'Software Engineer', description: 'Develops and maintains software applications' },
  { slug: 'data-scientist', name: 'Data Scientist', description: 'Analyzes complex data to drive decisions' },
  { slug: 'product-manager', name: 'Product Manager', description: 'Defines product vision and roadmap' },
  { slug: 'ux-designer', name: 'UX Designer', description: 'Designs user-centered digital experiences' },
  { slug: 'devops-engineer', name: 'DevOps Engineer', description: 'Manages CI/CD pipelines and infrastructure' },
  { slug: 'marketing-manager', name: 'Marketing Manager', description: 'Plans and executes marketing strategies' },
  { slug: 'financial-analyst', name: 'Financial Analyst', description: 'Evaluates financial data and forecasts' },
  { slug: 'hr-manager', name: 'HR Manager', description: 'Oversees recruitment and employee relations' },
  { slug: 'sales-executive', name: 'Sales Executive', description: 'Drives revenue through client acquisition' },
  { slug: 'project-manager', name: 'Project Manager', description: 'Leads cross-functional project execution' },
];

async function seedJobRoles() {
  console.log('Connecting to database...');
  await AppDataSource.initialize();
  console.log('Connected.');

  const queryRunner = AppDataSource.createQueryRunner();

  try {
    for (const role of JOB_ROLES) {
      // Check if slug already exists to avoid duplicates
      const exists = await queryRunner.query(
        `SELECT id FROM md.job_roles WHERE slug = $1`,
        [role.slug],
      );

      if (exists.length > 0) {
        console.log(`Skipping "${role.name}" — already exists (id: ${exists[0].id})`);
        continue;
      }

      await queryRunner.query(
        `INSERT INTO md.job_roles (slug, name, description, created_on)
         VALUES ($1, $2, $3, NOW())`,
        [role.slug, role.name, role.description],
      );
      console.log(`Inserted: ${role.name}`);
    }

    console.log('Done seeding job_roles.');
  } catch (error) {
    console.error('Error seeding job_roles:', error);
  } finally {
    await AppDataSource.destroy();
  }
}

seedJobRoles();
