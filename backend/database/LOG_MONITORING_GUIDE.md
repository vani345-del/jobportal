# Application Log Monitoring Guide

## Overview

This guide explains how to set up log aggregation and monitoring for subscription timing warnings in the application logs. The monitoring system tracks cover letter limit check logs and alerts when timing anomalies are detected.

**Related Files**:
- Service Implementation: `backend/src/subscriptions/subscriptions.service.ts`
- Database Monitoring: `backend/database/MONITORING_SETUP.md`
- Bugfix Spec: `.kiro/specs/subscription-timing-fix/bugfix.md`

**Requirements**: Validates Requirement 2.3 (Subscription limit checks correctly count cover letters)

## Log Patterns to Monitor

### Pattern 1: Cover Letter Limit Check Logs

**Log Source**: `backend/src/subscriptions/subscriptions.service.ts` - `canPerformAction()` method

**Normal Log Pattern**:
```
[Subscriptions] Cover Letter Limit Check - User: 1234
[Subscriptions]   Subscription Start Date: 2024-01-20T09:10:00.000Z
[Subscriptions]   Subscription ID: 1, Plan: Free
[Subscriptions]   Cover Letters Found: 1/1
[Subscriptions]   Earliest Cover Letter: 2024-01-20T09:15:00.000Z
[Subscriptions]   Latest Cover Letter: 2024-01-20T09:15:00.000Z
```

**Interpretation**:
- ✅ **Healthy**: Cover letter timestamps are AFTER subscription start date
- ✅ **Healthy**: Cover letter count is within plan limits
- ✅ **Healthy**: No timing warnings present

### Pattern 2: Timing Warning Logs (CRITICAL)

**Log Source**: `backend/src/subscriptions/subscriptions.service.ts` - `canPerformAction()` method

**Warning Log Pattern**:
```
[Subscriptions] Cover Letter Limit Check - User: 5678
[Subscriptions]   Subscription Start Date: 2024-01-15T03:40:00.000Z
[Subscriptions]   Subscription ID: 1, Plan: Free
[Subscriptions]   Cover Letters Found: 0/1
[Subscriptions]   No cover letters found after subscription start
[Subscriptions]   WARNING: 3 cover letters created BEFORE subscription start!
[Subscriptions]   This indicates a subscription timing bug. Earliest: 2024-01-15T05:56:00.000Z
```

**Interpretation**:
- ❌ **CRITICAL**: Cover letters exist but are not counted due to timing mismatch
- ❌ **CRITICAL**: Subscription start date is AFTER cover letter creation (temporal paradox)
- ❌ **CRITICAL**: Indicates subscription timing bug has reoccurred
- **Action Required**: Immediate investigation and remediation

### Pattern 3: No Cover Letters After Subscription Start

**Log Pattern**:
```
[Subscriptions] Cover Letter Limit Check - User: 9012
[Subscriptions]   Subscription Start Date: 2024-01-20T10:00:00.000Z
[Subscriptions]   Subscription ID: 1, Plan: Free
[Subscriptions]   Cover Letters Found: 0/1
[Subscriptions]   No cover letters found after subscription start
```

**Interpretation**:
- ✅ **Normal**: User has not created any cover letters yet
- ✅ **Normal**: No timing issues detected
- **Note**: This is expected for new users who haven't used the feature yet

## Log Aggregation Setup

### Option 1: Centralized Logging with ELK Stack (Elasticsearch, Logstash, Kibana)

#### Step 1: Configure Application Logging

**NestJS Logger Configuration** (`backend/src/main.ts`):

```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { WinstonModule } from 'nest-winston';
import * as winston from 'winston';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: WinstonModule.createLogger({
      transports: [
        // Console output for development
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
          ),
        }),
        // File output for production (JSON format for log aggregation)
        new winston.transports.File({
          filename: 'logs/application.log',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
          ),
        }),
      ],
    }),
  });

  await app.listen(3000);
}
bootstrap();
```

#### Step 2: Configure Logstash Pipeline

**Logstash Configuration** (`/etc/logstash/conf.d/subscription-logs.conf`):

```ruby
input {
  file {
    path => "/var/log/careerpanda/application.log"
    start_position => "beginning"
    codec => "json"
    tags => ["careerpanda", "subscriptions"]
  }
}

filter {
  # Parse subscription timing logs
  if [message] =~ /\[Subscriptions\]/ {
    grok {
      match => {
        "message" => "\[Subscriptions\] Cover Letter Limit Check - User: %{NUMBER:user_id}"
      }
      add_tag => ["cover_letter_check"]
    }
    
    grok {
      match => {
        "message" => "\[Subscriptions\]   Subscription Start Date: %{TIMESTAMP_ISO8601:subscription_start}"
      }
    }
    
    grok {
      match => {
        "message" => "\[Subscriptions\]   Cover Letters Found: %{NUMBER:cover_letter_count}/%{NUMBER:cover_letter_limit}"
      }
    }
    
    # Detect timing warnings
    if [message] =~ /WARNING.*cover letters created BEFORE subscription start/ {
      mutate {
        add_tag => ["timing_warning", "critical"]
        add_field => {
          "alert_type" => "subscription_timing_mismatch"
          "severity" => "critical"
        }
      }
    }
  }
}

output {
  # Send to Elasticsearch
  elasticsearch {
    hosts => ["localhost:9200"]
    index => "careerpanda-subscriptions-%{+YYYY.MM.dd}"
  }
  
  # Send critical alerts to separate index
  if "timing_warning" in [tags] {
    elasticsearch {
      hosts => ["localhost:9200"]
      index => "careerpanda-alerts-%{+YYYY.MM.dd}"
    }
  }
}
```

#### Step 3: Create Kibana Dashboard

**Dashboard Components**:

1. **Cover Letter Limit Check Volume**
   - Visualization: Line chart
   - Metric: Count of logs with tag `cover_letter_check`
   - Time range: Last 24 hours
   - Purpose: Track frequency of limit checks

2. **Timing Warning Count**
   - Visualization: Metric
   - Metric: Count of logs with tag `timing_warning`
   - Alert threshold: > 0
   - Purpose: Immediate visibility of timing issues

3. **Affected Users**
   - Visualization: Data table
   - Fields: `user_id`, `subscription_start`, `cover_letter_count`, `timestamp`
   - Filter: `timing_warning` tag
   - Purpose: Identify users affected by timing issues

4. **Cover Letter Usage by Plan**
   - Visualization: Pie chart
   - Metric: Count of limit checks by subscription plan
   - Purpose: Track usage patterns across plans

5. **Timing Warning Timeline**
   - Visualization: Timeline
   - Metric: Timing warnings over time
   - Purpose: Detect patterns or spikes in timing issues

**Kibana Dashboard JSON Export** (import this into Kibana):

```json
{
  "title": "Subscription Timing Monitoring",
  "description": "Monitor subscription timing warnings and cover letter limit checks",
  "panels": [
    {
      "title": "Timing Warnings (Last 24h)",
      "type": "metric",
      "query": "tags:timing_warning",
      "timeRange": "24h"
    },
    {
      "title": "Cover Letter Checks Volume",
      "type": "line",
      "query": "tags:cover_letter_check",
      "timeRange": "7d"
    },
    {
      "title": "Affected Users",
      "type": "table",
      "query": "tags:timing_warning",
      "columns": ["user_id", "subscription_start", "timestamp"]
    }
  ]
}
```

### Option 2: Cloud Logging with AWS CloudWatch

#### Step 1: Configure CloudWatch Logs Agent

**CloudWatch Agent Configuration** (`/opt/aws/amazon-cloudwatch-agent/etc/config.json`):

```json
{
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          {
            "file_path": "/var/log/careerpanda/application.log",
            "log_group_name": "/careerpanda/application",
            "log_stream_name": "{instance_id}/subscriptions",
            "timezone": "UTC"
          }
        ]
      }
    }
  }
}
```

#### Step 2: Create CloudWatch Log Metric Filters

**Metric Filter 1: Timing Warnings**

```bash
aws logs put-metric-filter \
  --log-group-name /careerpanda/application \
  --filter-name SubscriptionTimingWarnings \
  --filter-pattern '[time, level, msg="*WARNING*cover letters created BEFORE subscription start*"]' \
  --metric-transformations \
    metricName=TimingWarnings,\
    metricNamespace=CareerPanda/Subscriptions,\
    metricValue=1,\
    defaultValue=0
```

**Metric Filter 2: Cover Letter Limit Checks**

```bash
aws logs put-metric-filter \
  --log-group-name /careerpanda/application \
  --filter-name CoverLetterLimitChecks \
  --filter-pattern '[time, level, msg="*Cover Letter Limit Check*"]' \
  --metric-transformations \
    metricName=LimitChecks,\
    metricNamespace=CareerPanda/Subscriptions,\
    metricValue=1,\
    defaultValue=0
```

#### Step 3: Create CloudWatch Alarms

**Alarm 1: Timing Warning Alert**

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name subscription-timing-warning \
  --alarm-description "Alert when timing warnings are detected in logs" \
  --metric-name TimingWarnings \
  --namespace CareerPanda/Subscriptions \
  --statistic Sum \
  --period 300 \
  --evaluation-periods 1 \
  --threshold 1 \
  --comparison-operator GreaterThanOrEqualToThreshold \
  --alarm-actions arn:aws:sns:us-east-1:123456789012:careerpanda-alerts
```

**Alarm 2: High Limit Check Volume**

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name high-limit-check-volume \
  --alarm-description "Alert when limit check volume is unusually high" \
  --metric-name LimitChecks \
  --namespace CareerPanda/Subscriptions \
  --statistic Sum \
  --period 3600 \
  --evaluation-periods 1 \
  --threshold 1000 \
  --comparison-operator GreaterThanThreshold \
  --alarm-actions arn:aws:sns:us-east-1:123456789012:careerpanda-alerts
```

#### Step 4: Create CloudWatch Dashboard

```bash
aws cloudwatch put-dashboard \
  --dashboard-name SubscriptionTimingMonitoring \
  --dashboard-body file://dashboard.json
```

**Dashboard JSON** (`dashboard.json`):

```json
{
  "widgets": [
    {
      "type": "metric",
      "properties": {
        "title": "Timing Warnings (Last 24h)",
        "metrics": [
          ["CareerPanda/Subscriptions", "TimingWarnings", { "stat": "Sum" }]
        ],
        "period": 300,
        "region": "us-east-1",
        "yAxis": {
          "left": {
            "min": 0
          }
        }
      }
    },
    {
      "type": "metric",
      "properties": {
        "title": "Cover Letter Limit Checks",
        "metrics": [
          ["CareerPanda/Subscriptions", "LimitChecks", { "stat": "Sum" }]
        ],
        "period": 3600,
        "region": "us-east-1"
      }
    },
    {
      "type": "log",
      "properties": {
        "title": "Recent Timing Warnings",
        "query": "SOURCE '/careerpanda/application' | fields @timestamp, @message | filter @message like /WARNING.*cover letters created BEFORE subscription start/ | sort @timestamp desc | limit 20",
        "region": "us-east-1"
      }
    }
  ]
}
```

### Option 3: Application-Level Monitoring with Custom Service

**Create Monitoring Service** (`backend/src/monitoring/log-monitor.service.ts`):

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import * as readline from 'readline';

interface TimingWarning {
  timestamp: Date;
  userId: number;
  subscriptionStart: string;
  coverLetterCount: number;
  message: string;
}

@Injectable()
export class LogMonitorService {
  private readonly logger = new Logger(LogMonitorService.name);
  private readonly logFilePath = 'logs/application.log';
  private timingWarnings: TimingWarning[] = [];

  @Cron(CronExpression.EVERY_5_MINUTES)
  async scanLogsForTimingWarnings() {
    this.logger.log('Scanning logs for timing warnings...');

    try {
      const warnings = await this.parseLogFile();
      
      if (warnings.length > 0) {
        this.logger.error(
          `Found ${warnings.length} timing warnings in logs`,
          { warnings }
        );
        
        // Send alert
        await this.sendTimingWarningAlert(warnings);
        
        // Store for dashboard
        this.timingWarnings = warnings;
      } else {
        this.logger.log('No timing warnings found');
      }
    } catch (error) {
      this.logger.error('Error scanning logs', error);
    }
  }

  private async parseLogFile(): Promise<TimingWarning[]> {
    const warnings: TimingWarning[] = [];
    
    if (!fs.existsSync(this.logFilePath)) {
      this.logger.warn(`Log file not found: ${this.logFilePath}`);
      return warnings;
    }

    const fileStream = fs.createReadStream(this.logFilePath);
    const rl = readline.createInterface({
      input: fileStream,
      crlfDelay: Infinity
    });

    let currentCheck: Partial<TimingWarning> = {};

    for await (const line of rl) {
      // Parse timing warning pattern
      if (line.includes('[Subscriptions] Cover Letter Limit Check - User:')) {
        const userMatch = line.match(/User: (\d+)/);
        if (userMatch) {
          currentCheck = { userId: parseInt(userMatch[1]) };
        }
      }

      if (line.includes('[Subscriptions]   Subscription Start Date:')) {
        const dateMatch = line.match(/Subscription Start Date: (.+)/);
        if (dateMatch) {
          currentCheck.subscriptionStart = dateMatch[1];
        }
      }

      if (line.includes('[Subscriptions]   WARNING:') && 
          line.includes('cover letters created BEFORE subscription start')) {
        const countMatch = line.match(/WARNING: (\d+) cover letters/);
        if (countMatch && currentCheck.userId) {
          warnings.push({
            timestamp: new Date(),
            userId: currentCheck.userId,
            subscriptionStart: currentCheck.subscriptionStart || 'unknown',
            coverLetterCount: parseInt(countMatch[1]),
            message: line
          });
        }
        currentCheck = {};
      }
    }

    return warnings;
  }

  private async sendTimingWarningAlert(warnings: TimingWarning[]) {
    // Implement alert notification logic
    // Options: Email, Slack, PagerDuty, etc.
    
    const alertMessage = `
🚨 Subscription Timing Warnings Detected

Found ${warnings.length} users with timing issues:

${warnings.map(w => `- User ${w.userId}: ${w.coverLetterCount} cover letters before subscription start`).join('\n')}

Action Required: Investigate and run fix_subscription_timing.sql

Dashboard: https://monitoring.careerpanda.ai/subscriptions
    `.trim();

    this.logger.error(alertMessage);
    
    // Send to Slack, email, etc.
    // await this.slackService.sendAlert(alertMessage);
    // await this.emailService.sendAlert(alertMessage);
  }

  getTimingWarnings(): TimingWarning[] {
    return this.timingWarnings;
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async generateDailyLogReport() {
    this.logger.log('Generating daily log report...');

    // Count cover letter limit checks in last 24 hours
    const limitCheckCount = await this.countLogPattern(
      '[Subscriptions] Cover Letter Limit Check'
    );

    // Count timing warnings in last 24 hours
    const warningCount = await this.countLogPattern(
      'WARNING.*cover letters created BEFORE subscription start'
    );

    const report = `
📊 Daily Subscription Log Report - ${new Date().toISOString().split('T')[0]}

Cover Letter Limit Checks: ${limitCheckCount}
Timing Warnings: ${warningCount}

Status: ${warningCount === 0 ? '✅ Healthy' : '❌ Issues Detected'}

${warningCount > 0 ? 'Action Required: Review timing warnings and investigate affected users' : ''}
    `.trim();

    this.logger.log(report);
    
    // Send daily report
    // await this.emailService.sendDailyReport(report);
  }

  private async countLogPattern(pattern: string): Promise<number> {
    if (!fs.existsSync(this.logFilePath)) {
      return 0;
    }

    const fileStream = fs.createReadStream(this.logFilePath);
    const rl = readline.createInterface({
      input: fileStream,
      crlfDelay: Infinity
    });

    let count = 0;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    for await (const line of rl) {
      if (line.includes(pattern)) {
        // Check if log is from last 24 hours
        const timestampMatch = line.match(/(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})/);
        if (timestampMatch) {
          const logTime = new Date(timestampMatch[1]);
          if (logTime >= yesterday) {
            count++;
          }
        }
      }
    }

    return count;
  }
}
```

**Register Service** (`backend/src/monitoring/monitoring.module.ts`):

```typescript
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { LogMonitorService } from './log-monitor.service';

@Module({
  imports: [ScheduleModule.forRoot()],
  providers: [LogMonitorService],
  exports: [LogMonitorService],
})
export class MonitoringModule {}
```

## Alert Configuration

### Alert Severity Levels

**CRITICAL (P1)**:
- **Trigger**: Timing warning detected in logs
- **Pattern**: `WARNING.*cover letters created BEFORE subscription start`
- **Response Time**: Immediate (< 15 minutes)
- **Notification**: PagerDuty, Slack, Email
- **Action**: Follow Timing Warning Alert Response procedure

**HIGH (P2)**:
- **Trigger**: > 10 timing warnings in 1 hour
- **Pattern**: Multiple timing warnings in short period
- **Response Time**: < 1 hour
- **Notification**: Slack, Email
- **Action**: Investigate for systemic issue

**MEDIUM (P3)**:
- **Trigger**: Unusual spike in limit check volume (> 2x normal)
- **Pattern**: High frequency of limit checks
- **Response Time**: < 4 hours
- **Notification**: Email
- **Action**: Review for potential abuse or viral growth

### Notification Channels

**Slack Integration**:

```typescript
// backend/src/monitoring/slack-notification.service.ts
import { Injectable } from '@nestjs/common';
import { IncomingWebhook } from '@slack/webhook';

@Injectable()
export class SlackNotificationService {
  private webhook: IncomingWebhook;

  constructor() {
    this.webhook = new IncomingWebhook(process.env.SLACK_WEBHOOK_URL);
  }

  async sendTimingWarningAlert(warnings: any[]) {
    await this.webhook.send({
      text: '🚨 Subscription Timing Warning Detected',
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: '🚨 Subscription Timing Warning Detected'
          }
        },
        {
          type: 'section',
          fields: [
            {
              type: 'mrkdwn',
              text: `*Affected Users:*\n${warnings.length}`
            },
            {
              type: 'mrkdwn',
              text: `*Time:*\n${new Date().toISOString()}`
            }
          ]
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*Action Required:*\nInvestigate and run \`fix_subscription_timing.sql\``
          }
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: 'View Dashboard'
              },
              url: 'https://monitoring.careerpanda.ai/subscriptions'
            },
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: 'View Logs'
              },
              url: 'https://logs.careerpanda.ai'
            }
          ]
        }
      ]
    });
  }
}
```

**Email Integration**:

```typescript
// backend/src/monitoring/email-alert.service.ts
import { Injectable } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';

@Injectable()
export class EmailAlertService {
  constructor(private mailerService: MailerService) {}

  async sendTimingWarningAlert(warnings: any[]) {
    await this.mailerService.sendMail({
      to: 'engineering@careerpanda.ai',
      subject: '[ALERT] Subscription Timing Warning Detected',
      html: `
        <h2>🚨 Subscription Timing Warning Detected</h2>
        <p><strong>Affected Users:</strong> ${warnings.length}</p>
        <p><strong>Time:</strong> ${new Date().toISOString()}</p>
        
        <h3>Affected Users:</h3>
        <ul>
          ${warnings.map(w => `
            <li>User ${w.userId}: ${w.coverLetterCount} cover letters before subscription start</li>
          `).join('')}
        </ul>
        
        <h3>Action Required:</h3>
        <p>Investigate and run <code>backend/database/fix_subscription_timing.sql</code></p>
        
        <p><a href="https://monitoring.careerpanda.ai/subscriptions">View Dashboard</a></p>
      `
    });
  }
}
```

## Dashboard Setup

### Grafana Dashboard (Recommended)

**Dashboard Configuration** (`grafana-dashboard.json`):

```json
{
  "dashboard": {
    "title": "Subscription Timing Monitoring",
    "panels": [
      {
        "title": "Timing Warnings (Last 24h)",
        "type": "stat",
        "targets": [
          {
            "expr": "sum(increase(careerpanda_timing_warnings_total[24h]))"
          }
        ],
        "thresholds": [
          { "value": 0, "color": "green" },
          { "value": 1, "color": "red" }
        ]
      },
      {
        "title": "Cover Letter Limit Checks",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(careerpanda_limit_checks_total[5m])"
          }
        ]
      },
      {
        "title": "Recent Timing Warnings",
        "type": "logs",
        "targets": [
          {
            "expr": "{job=\"careerpanda\"} |= \"WARNING\" |= \"cover letters created BEFORE subscription start\""
          }
        ]
      }
    ]
  }
}
```

### Custom Dashboard API

**Create Dashboard Endpoint** (`backend/src/monitoring/monitoring.controller.ts`):

```typescript
import { Controller, Get } from '@nestjs/common';
import { LogMonitorService } from './log-monitor.service';

@Controller('monitoring')
export class MonitoringController {
  constructor(private logMonitorService: LogMonitorService) {}

  @Get('timing-warnings')
  getTimingWarnings() {
    return {
      warnings: this.logMonitorService.getTimingWarnings(),
      count: this.logMonitorService.getTimingWarnings().length,
      status: this.logMonitorService.getTimingWarnings().length === 0 ? 'healthy' : 'critical'
    };
  }

  @Get('dashboard')
  getDashboard() {
    const warnings = this.logMonitorService.getTimingWarnings();
    
    return {
      title: 'Subscription Timing Monitoring',
      metrics: {
        timingWarnings: warnings.length,
        affectedUsers: warnings.map(w => w.userId),
        status: warnings.length === 0 ? 'healthy' : 'critical'
      },
      recentWarnings: warnings.slice(0, 10)
    };
  }
}
```

## Alert Response Procedures

### Procedure 1: Timing Warning Alert Response

**When Alert Triggers**:

1. **Immediate Actions** (< 15 minutes):
   - Check dashboard for affected user count
   - Review recent code deployments
   - Check application logs for error patterns

2. **Investigation** (< 30 minutes):
   - Run database timing mismatch query:
     ```bash
     psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f backend/database/monitor_subscription_timing_mismatch.sql
     ```
   - Verify affected users can create cover letters beyond limits
   - Review recent changes to subscription creation logic

3. **Remediation** (< 1 hour):
   - If code regression: Revert problematic deployment
   - Run migration script:
     ```bash
     psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f backend/database/fix_subscription_timing.sql
     ```
   - Verify fix with validation query

4. **Post-Incident**:
   - Document root cause in incident report
   - Update tests to prevent regression
   - Review code review process

### Procedure 2: High Limit Check Volume Alert Response

**When Alert Triggers**:

1. **Investigation**:
   - Check for viral growth or marketing campaigns
   - Review user activity patterns
   - Check for potential abuse or bot activity

2. **Action**:
   - If legitimate growth: Scale infrastructure
   - If abuse detected: Implement rate limiting
   - If bot activity: Review security measures

## Validation

### Test Log Monitoring Setup

**Test 1: Verify Log Parsing**

```bash
# Add test log entry
echo '[Subscriptions] WARNING: 3 cover letters created BEFORE subscription start!' >> logs/application.log

# Wait for monitoring service to scan (5 minutes)
# Check dashboard for alert
```

**Test 2: Verify Alert Notification**

```bash
# Trigger timing warning in application
# Verify Slack/Email notification received
# Verify dashboard shows warning
```

**Test 3: Verify Dashboard Metrics**

```bash
# Access dashboard endpoint
curl http://localhost:3000/monitoring/dashboard

# Verify metrics are accurate
# Verify recent warnings are displayed
```

## Maintenance

### Regular Reviews

- **Every 5 minutes**: Automated log scan for timing warnings
- **Daily**: Review daily log report
- **Weekly**: Review dashboard metrics and trends
- **Monthly**: Verify alert notification channels are working

### Log Rotation

**Configure Log Rotation** (`/etc/logrotate.d/careerpanda`):

```
/var/log/careerpanda/application.log {
    daily
    rotate 30
    compress
    delaycompress
    notifempty
    create 0644 careerpanda careerpanda
    sharedscripts
    postrotate
        systemctl reload careerpanda
    endscript
}
```

### Performance Considerations

- **Log File Size**: Monitor log file growth, rotate daily
- **Parsing Performance**: Use streaming parsers for large files
- **Alert Throttling**: Prevent alert fatigue with rate limiting
- **Dashboard Caching**: Cache dashboard metrics for 5 minutes

## Related Documentation

- **Database Monitoring**: `backend/database/MONITORING_SETUP.md`
- **Usage Tracking**: `backend/database/USAGE_TRACKING_GUIDE.md`
- **Bugfix Spec**: `.kiro/specs/subscription-timing-fix/bugfix.md`
- **Design Document**: `.kiro/specs/subscription-timing-fix/design.md`
- **Service Implementation**: `backend/src/subscriptions/subscriptions.service.ts`

## Contact

For questions or issues with log monitoring:
- Engineering Team: engineering@careerpanda.ai
- DevOps Team: devops@careerpanda.ai
- On-Call: PagerDuty rotation
