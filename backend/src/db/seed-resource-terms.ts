/**
 * Seeds cp.taxonomies and cp.terms with the unified category set
 * used by both the author editor and the public article filter tabs.
 *
 * Run:  npx ts-node -r tsconfig-paths/register src/db/seed-resource-terms.ts
 */

import { Client } from 'pg';
import { config } from 'dotenv';

config();

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const CATEGORIES = [
  { name: 'Career Advice',     slug: 'career-advice'   },
  { name: 'Jobs & Hiring',     slug: 'jobs-hiring'     },
  { name: 'Tech Industry',     slug: 'tech-industry'   },
  { name: 'Interview Prep',    slug: 'interview-prep'  },
  { name: 'Strategy & Growth', slug: 'strategy-growth' },
  { name: 'Finance',           slug: 'finance'         },
  { name: 'Remote Work',       slug: 'remote-work'     },
  { name: 'MBA & Education',   slug: 'mba-education'   },
  // Interview builder categories
  { name: 'Interviews',        slug: 'interviews'      },
  { name: 'Guides',            slug: 'guides'          },
  // Ranking builder categories
  { name: 'Rankings',          slug: 'rankings'        },
  { name: 'Top Lists',         slug: 'top-lists'       },
];

async function run() {
  await client.connect();
  console.log('🌱  Seeding cp.taxonomies and cp.terms…');

  // 1. Ensure the "category" taxonomy exists
  let taxonomyId: number;
  const existing = await client.query(
    `SELECT id FROM cp.taxonomies WHERE code = 'category' LIMIT 1`,
  );
  if (existing.rowCount && existing.rowCount > 0) {
    taxonomyId = existing.rows[0].id;
    console.log(`   taxonomy exists (id=${taxonomyId})`);
  } else {
    const ins = await client.query(
      `INSERT INTO cp.taxonomies (code, created_on) VALUES ('category', NOW()) RETURNING id`,
    );
    taxonomyId = ins.rows[0].id;
    console.log(`   created taxonomy id=${taxonomyId}`);
  }

  // 2. Upsert each category term
  for (const { name, slug } of CATEGORIES) {
    const res = await client.query(
      `INSERT INTO cp.terms (name, slug, taxonomy_id, created_on)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, taxonomy_id = EXCLUDED.taxonomy_id
       RETURNING id`,
      [name, slug, taxonomyId],
    );
    console.log(`   ✓ "${name}" (${slug}) → id=${res.rows[0].id}`);
  }

  // 3. Ensure the "tag" taxonomy exists (for user-defined tags)
  const existingTag = await client.query(
    `SELECT id FROM cp.taxonomies WHERE code = 'tag' LIMIT 1`,
  );
  if (existingTag.rowCount && existingTag.rowCount > 0) {
    console.log(`   tag taxonomy exists (id=${existingTag.rows[0].id})`);
  } else {
    const ins = await client.query(
      `INSERT INTO cp.taxonomies (code, created_on) VALUES ('tag', NOW()) RETURNING id`,
    );
    console.log(`   created tag taxonomy id=${ins.rows[0].id}`);
  }

  await client.end();
  console.log('✅  Done.');
}

run().catch((e) => { console.error(e); process.exit(1); });
