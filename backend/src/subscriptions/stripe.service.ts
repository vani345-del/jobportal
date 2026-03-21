import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Stripe from 'stripe';
import { ConfigKey } from '../config/entities/config-key.entity';
import {
    PaymentGatewayInterface,
    CheckoutSessionResult,
    PaymentVerificationResult,
} from './payment-gateway.interface';

@Injectable()
export class StripeService implements PaymentGatewayInterface {
    constructor(
        @InjectRepository(ConfigKey)
        private configKeyRepo: Repository<ConfigKey>,
    ) {
        this.checkConnectivity();
    }

    private async checkConnectivity() {
        try {
            await this.getStripeSecretKey();
            console.log('[StripeService] Stripe secret key found. Service is connected.');
        } catch (e) {
            console.warn('[StripeService] Stripe secret key not found or misconfigured. Checkout will fail.');
        }
    }

    private async getStripeSecretKey(): Promise<string> {
        const config = await this.configKeyRepo.findOne({ where: { key: 'STRIPE_SECRET_KEY' } });
        if (!config || !config.value) {
            throw new Error('Stripe is not configured: STRIPE_SECRET_KEY not found');
        }
        return config.value;
    }

    getProviderName(): string {
        return 'stripe';
    }

    async createCheckoutSession(
        amount: number,
        currency: string,
        planId: number,
        frontendUrl: string,
        customerEmail?: string,
    ): Promise<CheckoutSessionResult> {
        const secretKey = await this.getStripeSecretKey();
        const stripe = new Stripe(secretKey);

        const session = await stripe.checkout.sessions.create({
            mode: 'payment',
            line_items: [
                {
                    price_data: {
                        currency: currency.toLowerCase(),
                        product_data: {
                            name: `CareerPanda Plan #${planId}`,
                        },
                        unit_amount: Math.round(amount * 100), // Convert to cents
                    },
                    quantity: 1,
                },
            ],
            success_url: `${frontendUrl}/payment-callback?session_id={CHECKOUT_SESSION_ID}&planId=${planId}`,
            cancel_url: `${frontendUrl}/billing`,
            customer_email: customerEmail || undefined,
        });

        return {
            orderId: session.id,
            redirectUrl: session.url!,
        };
    }

    async verifyPayment(
        paymentDetails: Record<string, any>,
    ): Promise<PaymentVerificationResult> {
        const secretKey = await this.getStripeSecretKey();
        const stripe = new Stripe(secretKey);

        const session = await stripe.checkout.sessions.retrieve(paymentDetails.sessionId);

        if (session.payment_status !== 'paid') {
            throw new Error(`Stripe payment not completed (status: ${session.payment_status})`);
        }

        return {
            capturedAmount: (session.amount_total ?? 0) / 100,
            currency: session.currency ?? '',
            status: session.payment_status,
            invoiceUrl: null,
            paymentId: session.payment_intent as string,
        };
    }
}
