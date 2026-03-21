import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import Razorpay from 'razorpay';
import { ConfigKey } from '../config/entities/config-key.entity';
import {
    PaymentGatewayInterface,
    CheckoutSessionResult,
    PaymentVerificationResult,
} from './payment-gateway.interface';

@Injectable()
export class RazorpayService implements PaymentGatewayInterface {
    constructor(
        @InjectRepository(ConfigKey)
        private configKeyRepo: Repository<ConfigKey>,
    ) {
        this.checkConnectivity();
    }

    private async checkConnectivity() {
        try {
            await this.getKeys();
            console.log('[RazorpayService] Razorpay keys found. Service is connected.');
        } catch (e) {
            console.warn('[RazorpayService] Razorpay keys not found or misconfigured. Checkout will fail.');
        }
    }

    private async getKeys(): Promise<{ keyId: string; keySecret: string }> {
        const keyId = await this.configKeyRepo.findOne({ where: { key: 'RAZORPAY_KEY_ID' } });
        const keySecret = await this.configKeyRepo.findOne({ where: { key: 'RAZORPAY_KEY_SECRET' } });
        if (!keyId || !keyId.value) {
            throw new Error('Razorpay is not configured: RAZORPAY_KEY_ID not found');
        }
        if (!keySecret || !keySecret.value) {
            throw new Error('Razorpay is not configured: RAZORPAY_KEY_SECRET not found');
        }
        return { keyId: keyId.value, keySecret: keySecret.value };
    }

    private async createRazorpayInstance(): Promise<{ instance: Razorpay; keyId: string; keySecret: string }> {
        const { keyId, keySecret } = await this.getKeys();
        const instance = new Razorpay({ key_id: keyId, key_secret: keySecret });
        return { instance, keyId, keySecret };
    }

    getProviderName(): string {
        return 'razorpay';
    }

    async createCheckoutSession(
        amount: number,
        currency: string,
        planId: number,
        frontendUrl: string,
        customerEmail?: string,
    ): Promise<CheckoutSessionResult> {
        const { instance, keyId } = await this.createRazorpayInstance();

        const order = await instance.orders.create({
            amount: Math.round(amount * 100), // Convert to paise
            currency: currency.toUpperCase(),
            receipt: `plan_${planId}_${Date.now()}`,
        });

        // Razorpay uses a client-side checkout modal, so we return a special
        // redirectUrl that the frontend can use to open the Razorpay widget.
        // The frontend will need to handle this differently from Stripe/PayPal redirects.
        const redirectUrl = `razorpay://checkout?order_id=${order.id}&key_id=${keyId}&amount=${order.amount}&currency=${order.currency}&planId=${planId}&callback_url=${encodeURIComponent(frontendUrl + '/payment-callback')}`;

        return {
            orderId: order.id,
            redirectUrl,
        };
    }

    async verifyPayment(
        paymentDetails: Record<string, any>,
    ): Promise<PaymentVerificationResult> {
        const { keySecret } = await this.getKeys();

        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = paymentDetails;

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            throw new Error('Razorpay verification failed: missing required payment details');
        }

        // Verify signature using HMAC SHA256
        const expectedSignature = crypto
            .createHmac('sha256', keySecret)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        if (expectedSignature !== razorpay_signature) {
            throw new Error('Razorpay payment verification failed: invalid signature');
        }

        // Fetch payment details from Razorpay to get the captured amount
        const { instance } = await this.createRazorpayInstance();
        const payment = await instance.payments.fetch(razorpay_payment_id);

        return {
            capturedAmount: (payment.amount as number) / 100, // Convert from paise
            currency: payment.currency as string,
            status: payment.status as string,
            invoiceUrl: null,
            paymentId: razorpay_payment_id,
        };
    }
}
