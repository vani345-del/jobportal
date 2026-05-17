import { Body, Controller, Headers, HttpCode, Post, Req } from '@nestjs/common';
import { Request } from 'express';
import { SendGridWebhookService } from './sendgrid-webhook.service';

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

@Controller('webhooks/sendgrid')
export class SendGridWebhookController {
  constructor(
    private readonly sendGridWebhookService: SendGridWebhookService,
  ) {}

  @Post()
  @HttpCode(200)
  async receiveWebhook(
    @Body() payload: unknown,
    @Headers('x-twilio-email-event-webhook-signature')
    signatureHeader: string | undefined,
    @Headers('x-twilio-email-event-webhook-timestamp')
    timestampHeader: string | undefined,
    @Req() request: RawBodyRequest,
  ): Promise<{ received: true }> {
    const rawBody = request.rawBody
      ? request.rawBody.toString('utf8')
      : JSON.stringify(payload || []);

    await this.sendGridWebhookService.assertSignature(
      signatureHeader,
      timestampHeader,
      rawBody,
    );

    this.sendGridWebhookService.processEventsAsync(payload);
    return { received: true };
  }
}
