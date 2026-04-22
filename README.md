# Career Panda

A comprehensive career development platform helping job seekers create professional resumes, cover letters, and manage their job search process.

## Features

- **Resume Builder**: AI-powered resume creation with multiple templates
- **Cover Letter Generator**: Personalized cover letters for job applications
- **Job Matching**: Smart job recommendations based on user profiles
- **ATS Optimization**: Resume scanning and optimization for Applicant Tracking Systems
- **Subscription Management**: Tiered plans with usage limits and billing

## Subscription Timing Fix (2024-04)

Fixed critical bug where subscription start_date used JavaScript timezone conversion while cover letters used database UTC timestamps, causing subscription limit checks to fail. All timestamps now use database CURRENT_TIMESTAMP for perfect synchronization.

**Impact**: Free plan users can now be properly limited to 1 cover letter, and subscription usage tracking shows accurate counts.

**Technical Details**: See `.kiro/specs/subscription-timing-fix/design.md`

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm or yarn

### Installation

1. Clone the repository
```bash
git clone https://github.com/career-panda/career-panda.git
cd career-panda
```

2. Install dependencies
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

3. Set up environment variables
```bash
# Backend
cp backend/.env.example backend/.env
# Edit .env with your database credentials and API keys

# Frontend
cp frontend/.env.example frontend/.env
# Edit .env with your backend URL and other settings
```

4. Set up database
```bash
cd backend
npm run migration:run
npm run seed
```

5. Start development servers
```bash
# Backend (runs on port 3000)
cd backend
npm run start:dev

# Frontend (runs on port 3001)
cd frontend
npm start
```

## Architecture

### Backend (NestJS)

- **Authentication**: Clerk integration for user management
- **Database**: PostgreSQL with TypeORM
- **Subscriptions**: Stripe integration for billing
- **Email**: SendGrid for notifications
- **File Storage**: AWS S3 for resume/cover letter storage

### Frontend (React)

- **UI Framework**: React with TypeScript
- **Styling**: Tailwind CSS
- **State Management**: React Query + Context API
- **Routing**: React Router
- **Forms**: React Hook Form with Zod validation

## Database Schema

Key entities:
- `users`: User profiles and authentication
- `subscriptions`: Subscription plans and configurations
- `user_subscriptions`: User subscription assignments
- `resumes`: User resume data and templates
- `cover_letters`: Generated cover letters
- `jobs`: Job applications and tracking

## API Documentation

The API follows RESTful conventions with the following main endpoints:

- `POST /auth/login` - User authentication
- `GET /users/profile` - Get user profile
- `POST /resumes` - Create new resume
- `POST /cover-letters` - Generate cover letter
- `GET /subscriptions` - Get available plans
- `POST /subscriptions/upgrade` - Upgrade subscription

## Testing

### Backend Tests

```bash
cd backend
npm run test          # Unit tests
npm run test:e2e      # End-to-end tests
npm run test:cov      # Coverage report
```

### Frontend Tests

```bash
cd frontend
npm test              # Jest tests
npm run test:e2e      # Cypress tests
```

## Deployment

### Database Migrations

Before deploying new code, run any pending migrations:

```bash
cd backend
npm run migration:run
```

### Subscription Timing Fix Migration

If deploying the subscription timing fix, run the migration to correct existing users:

```bash
# Create backup first
pg_dump -h <host> -U <user> -d <database> > backup_before_timing_fix.sql

# Run migration
psql -h <host> -U <user> -d <database> -f backend/database/fix_subscription_timing.sql

# Verify success (should return 0 rows)
psql -h <host> -U <user> -d <database> -c "
SELECT COUNT(DISTINCT us.user_id)
FROM cp.user_subscriptions us
INNER JOIN cp.cover_letters cl ON cl.\"userId\" = us.user_id
WHERE us.start_date > cl.\"createdOn\" AND us.status = 'active';
"
```

### Environment Setup

1. **Production Environment Variables**
   - Database connection strings
   - Stripe API keys
   - SendGrid API key
   - AWS S3 credentials
   - Clerk authentication keys

2. **Monitoring Setup**
   - Configure database monitoring queries
   - Set up log aggregation (ELK, Splunk, CloudWatch)
   - Configure alerts for subscription timing issues

3. **SSL Certificates**
   - Configure HTTPS for both frontend and backend
   - Set up domain routing and load balancing

## Monitoring

### Subscription Timing Monitoring

Monitor for subscription timing issues:

```bash
# Check for timing mismatches (should return 0 rows)
psql -f backend/database/monitor_subscription_timing_mismatch.sql

# Check usage tracking by plan
psql -f backend/database/monitor_subscription_usage_tracking.sql

# Monitor application logs
grep "WARNING.*cover letters created BEFORE" /var/log/application.log
```

See `backend/database/MONITORING_SETUP.md` for complete monitoring configuration.

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Code Style

- **Backend**: ESLint + Prettier configuration
- **Frontend**: ESLint + Prettier configuration
- **Database**: Use TypeORM migrations for schema changes
- **Testing**: Write tests for new features and bug fixes

### Pull Request Guidelines

- Include tests for new functionality
- Update documentation for API changes
- Run linting and tests before submitting
- Include migration scripts for database changes
- Add monitoring for critical features

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support and questions:
- **Documentation**: Check the `/docs` folder for detailed guides
- **Issues**: Create a GitHub issue for bug reports
- **Email**: support@careerpanda.ai
- **Slack**: #engineering channel for internal team

## Changelog

### 2024-04-22 - Subscription Timing Fix
- Fixed subscription timestamp synchronization bug
- Added comprehensive monitoring and alerting
- Updated limit enforcement for free plan users
- Added property-based testing for subscription operations

### 2024-04-15 - Email System Enhancement
- Integrated SendGrid for email notifications
- Added email templates for subscription events
- Implemented email preferences management

### 2024-04-01 - ATS Optimization
- Added resume ATS scoring functionality
- Implemented keyword optimization suggestions
- Enhanced resume templates for ATS compatibility

See [CHANGELOG.md](CHANGELOG.md) for complete version history.