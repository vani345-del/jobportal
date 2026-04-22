-- Create careerpage_jobs table for storing job postings
CREATE TABLE IF NOT EXISTS cp.careerpage_jobs (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    department VARCHAR(100) NOT NULL,
    location VARCHAR(100) NOT NULL,
    employment_type VARCHAR(50) NOT NULL,
    requirements TEXT,
    responsibilities TEXT,
    salary_range VARCHAR(100),
    tags JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    application_email VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create index on is_active for faster queries
CREATE INDEX IF NOT EXISTS idx_careerpage_jobs_is_active ON cp.careerpage_jobs(is_active);

-- Create index on created_at for sorting
CREATE INDEX IF NOT EXISTS idx_careerpage_jobs_created_at ON cp.careerpage_jobs(created_at DESC);

-- Add some sample data (optional - remove in production)
INSERT INTO cp.careerpage_jobs (title, description, department, location, employment_type, requirements, responsibilities, salary_range, tags, is_active, application_email)
VALUES 
(
    'Senior Software Engineer',
    'We are looking for an experienced Senior Software Engineer to join our growing team. You will be responsible for designing, developing, and maintaining scalable web applications.',
    'Engineering',
    'Remote',
    'Full-time',
    '• 5+ years of experience in software development
• Strong proficiency in TypeScript, Node.js, and React
• Experience with PostgreSQL and cloud platforms (AWS/GCP)
• Excellent problem-solving and communication skills',
    '• Design and develop high-quality, scalable software solutions
• Collaborate with cross-functional teams to define and implement new features
• Mentor junior developers and conduct code reviews
• Participate in architectural decisions and technical planning',
    '$120,000 - $160,000',
    '["Full-time", "Remote", "Competitive salary"]',
    TRUE,
    'careers@careerpanda.com'
),
(
    'Product Designer',
    'Join our design team to create beautiful and intuitive user experiences. We are looking for a creative Product Designer who is passionate about user-centered design.',
    'Design',
    'San Francisco',
    'Full-time',
    '• 3+ years of experience in product design
• Proficiency in Figma, Sketch, or similar design tools
• Strong portfolio demonstrating UX/UI design skills
• Understanding of design systems and accessibility standards',
    '• Create wireframes, prototypes, and high-fidelity designs
• Conduct user research and usability testing
• Collaborate with product managers and engineers
• Maintain and evolve our design system',
    '$90,000 - $130,000',
    '["Full-time", "San Francisco", "Competitive salary"]',
    TRUE,
    'careers@careerpanda.com'
);

COMMENT ON TABLE cp.careerpage_jobs IS 'Stores job postings for the CareerPanda careers page';
