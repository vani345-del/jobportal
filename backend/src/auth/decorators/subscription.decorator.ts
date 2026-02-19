import { SetMetadata } from '@nestjs/common';

export const RequireSubscription = (...subscriptions: string[]) =>
  SetMetadata('subscriptions', subscriptions);
