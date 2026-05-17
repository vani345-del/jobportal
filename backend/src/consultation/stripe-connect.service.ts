import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Stripe from 'stripe';
import { User } from '../users/entities/user.entity';
import { ConfigKey } from '../config/entities/config-key.entity';

export interface StripeConnectStatus {
  stripe_account_id: string | null;
  stripe_account_status: 'not_connected' | 'pending' | 'verified';
  bank_account?: {
    last4: string;
    bank_name: string;
    currency: string;
  } | null;
  onboarding_url?: string | null;
}

@Injectable()
export class StripeConnectService {
  private readonly logger = new Logger(StripeConnectService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(ConfigKey)
    private readonly configKeyRepo: Repository<ConfigKey>,
  ) {}

  private async getStripeClient(): Promise<Stripe> {
    const config = await this.configKeyRepo.findOne({
      where: { key: 'STRIPE_SECRET_KEY' },
    });
    const key = String(config?.value || '').trim();
    if (!key) {
      throw new BadRequestException(
        'Stripe secret key is not configured. Set STRIPE_SECRET_KEY in md.config_keys.',
      );
    }
    return new Stripe(key);
  }

  /**
   * Creates a Stripe Connect Express account for a consultant and persists
   * the account ID on the user record. Returns the Stripe account ID.
   */
  async createExpressAccount(userId: number): Promise<string> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new BadRequestException('User not found');

    // If already has an account, just return it
    if (user.stripe_account_id) {
      return user.stripe_account_id;
    }

    const stripe = await this.getStripeClient();

    const account = await stripe.accounts.create({
      type: 'express',
      email: user.email,
      tos_acceptance: {
        service_agreement: 'recipient',
      },
      capabilities: {
        transfers: { requested: true },
      },
      metadata: { user_id: String(userId) },
    });

    user.stripe_account_id = account.id;
    user.stripe_account_status = 'pending';
    await this.userRepo.save(user);

    this.logger.log(
      `Created Stripe Express account ${account.id} for user ${userId}`,
    );

    return account.id;
  }

  /**
   * Generates a Stripe Account Link for the Express onboarding flow.
   */
  async generateOnboardingLink(
    stripeAccountId: string,
    returnUrl: string,
    refreshUrl: string,
  ): Promise<string> {
    const stripe = await this.getStripeClient();

    const link = await stripe.accountLinks.create({
      account: stripeAccountId,
      return_url: returnUrl,
      refresh_url: refreshUrl,
      type: 'account_onboarding',
    });

    return link.url;
  }

  /**
   * Syncs account verification status from Stripe and persists.
   */
  async syncAccountStatus(userId: number): Promise<StripeConnectStatus> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new BadRequestException('User not found');

    if (!user.stripe_account_id) {
      return {
        stripe_account_id: null,
        stripe_account_status: 'not_connected',
        bank_account: null,
      };
    }

    try {
      const stripe = await this.getStripeClient();
      const account = await stripe.accounts.retrieve(user.stripe_account_id);

      const isVerified = Boolean(
        account.charges_enabled && account.payouts_enabled,
      );
      const newStatus: 'pending' | 'verified' = isVerified
        ? 'verified'
        : 'pending';

      if (user.stripe_account_status !== newStatus) {
        user.stripe_account_status = newStatus;
        await this.userRepo.save(user);
        this.logger.log(
          `Updated stripe_account_status to "${newStatus}" for user ${userId}`,
        );
      }

      // Fetch external (bank) accounts if verified
      let bankAccount: StripeConnectStatus['bank_account'] = null;
      if (isVerified && account.external_accounts?.data?.length) {
        const ext = account.external_accounts.data[0] as Stripe.BankAccount;
        bankAccount = {
          last4: ext.last4 || '****',
          bank_name: ext.bank_name || 'Bank Account',
          currency: (ext.currency || 'usd').toUpperCase(),
        };
      }

      return {
        stripe_account_id: user.stripe_account_id,
        stripe_account_status: newStatus,
        bank_account: bankAccount,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown';
      this.logger.warn(
        `Failed to retrieve Stripe account for user ${userId}: ${reason}`,
      );
      return {
        stripe_account_id: user.stripe_account_id,
        stripe_account_status: (user.stripe_account_status as any) || 'pending',
        bank_account: null,
      };
    }
  }

  /**
   * Transfers funds to a consultant's connected Stripe account.
   * Returns the Stripe transfer ID.
   */
  async transferToConnectedAccount(
    stripeAccountId: string,
    amountCents: number,
    currency: string,
    idempotencyKey: string,
  ): Promise<string> {
    const stripe = await this.getStripeClient();

    const transfer = await stripe.transfers.create(
      {
        amount: amountCents,
        currency: currency.toLowerCase(),
        destination: stripeAccountId,
        metadata: { idempotency_key: idempotencyKey },
      },
      { idempotencyKey },
    );

    return transfer.id;
  }

  /**
   * Handles Stripe Connect webhook events (account.updated).
   * Syncs verification status in DB.
   */
  async handleWebhookEvent(
    rawBody: Buffer,
    signature: string,
    webhookSecret: string,
  ): Promise<void> {
    const stripe = await this.getStripeClient();

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } catch (err) {
      throw new BadRequestException(
        `Webhook signature verification failed: ${(err as Error).message}`,
      );
    }

    if (event.type === 'account.updated') {
      const account = event.data.object;
      const userId = account.metadata?.user_id
        ? Number(account.metadata.user_id)
        : null;

      if (userId && Number.isFinite(userId) && userId > 0) {
        const user = await this.userRepo.findOne({ where: { id: userId } });
        if (user && user.stripe_account_id === account.id) {
          const isVerified = Boolean(
            account.charges_enabled && account.payouts_enabled,
          );
          const newStatus: 'pending' | 'verified' = isVerified
            ? 'verified'
            : 'pending';
          if (user.stripe_account_status !== newStatus) {
            user.stripe_account_status = newStatus;
            await this.userRepo.save(user);
            this.logger.log(
              `Webhook: updated stripe_account_status to "${newStatus}" for user ${userId}`,
            );
          }
        }
      }
    }
  }
}
