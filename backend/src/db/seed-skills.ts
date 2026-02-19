import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config();

const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function seedSkills() {
  console.log('🌱 Starting skills seeding...');

  try {
    await AppDataSource.initialize();
    console.log('✅ Database connection established');

    const skills = [
      {
        id: 1,
        slug: 'javascript',
        name: 'JavaScript',
        category: 'Programming Language',
        created_on: new Date(),
      },
      {
        id: 2,
        slug: 'python',
        name: 'Python',
        category: 'Programming Language',
        created_on: new Date(),
      },
      {
        id: 3,
        slug: 'react',
        name: 'React',
        category: 'Frontend Framework',
        created_on: new Date(),
      },
      {
        id: 4,
        slug: 'nodejs',
        name: 'Node.js',
        category: 'Backend Runtime',
        created_on: new Date(),
      },
      {
        id: 5,
        slug: 'typescript',
        name: 'TypeScript',
        category: 'Programming Language',
        created_on: new Date(),
      },
      {
        id: 6,
        slug: 'sql',
        name: 'SQL',
        category: 'Database',
        created_on: new Date(),
      },
      {
        id: 7,
        slug: 'docker',
        name: 'Docker',
        category: 'DevOps',
        created_on: new Date(),
      },
      {
        id: 8,
        slug: 'aws',
        name: 'AWS',
        category: 'Cloud Provider',
        created_on: new Date(),
      },
      {
        id: 9,
        slug: 'figma',
        name: 'Figma',
        category: 'Design Tool',
        created_on: new Date(),
      },
      {
        id: 10,
        slug: 'git',
        name: 'Git',
        category: 'Version Control',
        created_on: new Date(),
      },
    ];

    console.log(`\n🛠️  Inserting ${skills.length} skills into 'md.skills'...`);

    for (const skill of skills) {
      // Basic UPSERT logic (On conflict do nothing or update) - Simplest is just insert and catch error if exists
      // Using raw query
      const query = `
                INSERT INTO md.skills (id, slug, name, category, created_on)
                VALUES ($1, $2, $3, $4, $5)
                ON CONFLICT (id) DO NOTHING;
             `;

      await AppDataSource.query(query, [
        skill.id,
        skill.slug,
        skill.name,
        skill.category,
        skill.created_on,
      ]);
      console.log(`  ✅ Inserted/Checked skill: ${skill.name}`);
    }

    console.log('\n🎉 Skills seeding completed successfully!');
  } catch (error) {
    console.error('❌ Error seeding skills:', error);
  } finally {
    await AppDataSource.destroy();
  }
}

seedSkills();
