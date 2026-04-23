<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## SendGrid email setup (production)

### 1. Create and configure SendGrid

1. Create a SendGrid account at https://sendgrid.com.
2. Verify the sending domain (`careerpanda.ai`) in SendGrid sender authentication.
3. Create an API key with at least `Mail Send` permission.
4. In the database (`md.config_keys`), set:
  - `SENDGRID_API_KEY` = your SendGrid API key
  - `SENDGRID_SENDER_EMAIL` = `hello@careerpanda.ai`
  - `SENDGRID_WEBHOOK_SIGNING_KEY` = SendGrid Event Webhook public key

### 2. Configure webhook events

1. In SendGrid Dashboard: `Settings` -> `Mail Settings` -> `Event Webhook`.
2. Enable signed webhook verification.
3. Set webhook URL to:

```text
https://<your-railway-domain>/webhooks/sendgrid
```

4. Enable events:
  - `processed`, `delivered`, `bounce`, `dropped`
  - `opened`, `clicked`, `spam_report`, `unsubscribe`

### 3. Railway + Redis setup

1. In Railway, add a Redis service to the project.
2. Ensure backend service has these environment variables from Railway Redis:
  - `REDIS_HOST`
  - `REDIS_PORT`
  - `REDIS_PASSWORD`
3. Keep `EMAIL_QUEUE_ENABLED=true` to use background queue delivery.

### 4. Validate in staging

1. Run DB migrations in staging.
2. Set `EMAIL_EVENTS_GLOBAL_ENABLED=true` in `md.config_keys`.
3. Trigger flows like registration, referral request, and consultation booking.
4. Verify:
  - backend logs include `sendgrid_message_id`
  - webhook events appear in backend logs
  - SendGrid Activity Feed shows email history with custom args

### 5. Troubleshooting

1. `401/403` from SendGrid:
  - verify `SENDGRID_API_KEY` value in `md.config_keys`
  - confirm API key has `Mail Send` permission
2. Webhook `401 Unauthorized`:
  - verify `SENDGRID_WEBHOOK_SIGNING_KEY`
  - confirm webhook signing is enabled in SendGrid
3. Queue not processing:
  - ensure Redis env vars are present
  - ensure `EMAIL_QUEUE_ENABLED=true`
4. Missing template delivery:
  - ensure `md.templates` row exists with `custom_tag`, `template_role`, `template_type_id=3`, and `status=true`

### 6. Activity Feed as source of truth

Email delivery tracking is intentionally handled through SendGrid Activity Feed and webhook logs.
The application does not persist an `email_logs` database table.

## Campaigns Module

The Campaigns module enables administrators to create, schedule, and send bulk email campaigns to targeted user segments with robust error handling, rate limiting, and delivery tracking.

### Module Structure

```
backend/src/campaigns/
├── campaigns.module.ts           # Module definition
├── campaigns.controller.ts       # REST API controller
├── campaigns-webhook.controller.ts # SendGrid webhook handler
├── campaigns-health.controller.ts  # Health check endpoint
├── services/
│   ├── campaign.service.ts           # CRUD and status management
│   ├── campaign-audience.service.ts  # Audience targeting and estimation
│   ├── campaign-scheduler.service.ts # Scheduled campaign execution
│   ├── campaign-processor.service.ts # Batch processing and delivery
│   ├── campaign-metrics.service.ts   # Metrics calculation
│   └── campaign-template.service.ts  # Email template rendering
├── processors/
│   └── campaign-webhook.processor.ts # Async webhook event processing
├── entities/
│   ├── campaign.entity.ts            # Campaign data model
│   ├── campaign-recipient.entity.ts  # Recipient tracking
│   ├── campaign-failed-delivery.entity.ts # Failure logging
│   └── campaign-audit-log.entity.ts  # Audit trail
├── dto/                              # Request/response DTOs
├── interfaces/                       # TypeScript interfaces
├── utils/
│   ├── circuit-breaker.ts            # Circuit breaker pattern
│   ├── rate-limiter.ts               # Token bucket rate limiter
│   └── sanitizer.ts                  # Input sanitization
└── constants/
    └── campaign.constants.ts         # Configuration constants
```

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `EMAIL_QUEUE_ENABLED` | `true` | Enable/disable BullMQ queue processing |
| `REDIS_HOST` | - | Redis host for queue (from Railway) |
| `REDIS_PORT` | - | Redis port for queue (from Railway) |
| `REDIS_PASSWORD` | - | Redis password for queue (from Railway) |

### Database Configuration Keys

Configuration stored in `md.config_keys` table:

| Key | Default | Description |
|-----|---------|-------------|
| `CAMPAIGN_BATCH_SIZE` | `100` | Recipients per batch |
| `CAMPAIGN_RATE_LIMIT` | `50` | Emails per second (50% safety margin) |
| `CAMPAIGN_CIRCUIT_BREAKER_THRESHOLD` | `20` | Failure % to trigger circuit breaker |
| `CAMPAIGN_SENDER_EMAIL` | `marketing@careerpanda.ai` | Sender email address |
| `CAMPAIGN_SENDER_NAME` | `CareerPanda Team` | Sender display name |

### API Endpoints

All campaign endpoints require admin or super admin role.

#### Campaign CRUD
- `GET /admin/campaigns` - List campaigns with pagination, filtering, search
- `POST /admin/campaigns` - Create new campaign
- `GET /admin/campaigns/:id` - Get campaign details
- `PATCH /admin/campaigns/:id` - Update draft/scheduled campaign

#### Campaign Actions
- `POST /admin/campaigns/:id/launch` - Launch immediately
- `POST /admin/campaigns/:id/schedule` - Schedule for future
- `POST /admin/campaigns/:id/pause` - Pause running campaign
- `POST /admin/campaigns/:id/resume` - Resume paused campaign
- `POST /admin/campaigns/:id/cancel` - Cancel campaign

#### Metrics and Logs
- `GET /admin/campaigns/:id/failed-deliveries` - Failed delivery logs
- `GET /admin/campaigns/:id/failed-deliveries/export` - Export as CSV
- `GET /admin/campaigns/:id/audit-log` - Audit trail

#### Audience
- `GET /admin/campaigns/audience-estimate` - Estimate reach
- `GET /admin/campaigns/locations` - Available locations

#### Preview
- `POST /admin/campaigns/preview` - Preview email template
- `GET /admin/campaigns/:id/preview` - Preview specific campaign

#### Webhook
- `POST /webhooks/sendgrid/campaign` - SendGrid event webhook

#### Health Check
- `GET /health/campaigns` - Campaign system health status

See `docs/campaigns-api.md` for detailed API documentation.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
