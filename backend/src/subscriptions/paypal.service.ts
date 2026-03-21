import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigKey } from '../config/entities/config-key.entity';
import {
    PaymentGatewayInterface,
    CheckoutSessionResult,
    PaymentVerificationResult,
} from './payment-gateway.interface';

@Injectable()
export class PaypalService implements PaymentGatewayInterface {
    private readonly baseUrl = 'https://api-m.sandbox.paypal.com';

    constructor(
        @InjectRepository(ConfigKey)
        private configKeyRepo: Repository<ConfigKey>,
    ) {
        this.checkConnectivity();
    }

    private async checkConnectivity() {
        try {
            const { clientId, secret } = await this.getKeys();
            console.log('[PaypalService] PayPal keys found. Service is connected.');
        } catch (e) {
            console.warn('[PaypalService] PayPal keys not found or misconfigured. Checkout will fail.');
        }
    }

    private async getKeys() {
        const clientId = await this.configKeyRepo.findOne({ where: { key: 'PAYPAL_CLIENT_ID' } });
        const secret = await this.configKeyRepo.findOne({ where: { key: 'PAYPAL_SECRET' } });
        if (!clientId || !secret) throw new Error('PayPal keys not configured');
        return { clientId: clientId.value, secret: secret.value };
    }

    private async generateAccessToken() {
        const { clientId, secret } = await this.getKeys();
        const auth = Buffer.from(`${clientId}:${secret}`).toString('base64');
        const response = await fetch(`${this.baseUrl}/v1/oauth2/token`, {
            method: 'POST',
            body: 'grant_type=client_credentials',
            headers: {
                Authorization: `Basic ${auth}`,
                'Content-Type': 'application/x-www-form-urlencoded',
            },
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(`PayPal Token Error: ${data.error_description || data.error}`);
        }
        return data.access_token;
    }

    private async createOrder(price: any, planId: number, frontendUrl?: string) {
        const accessToken = await this.generateAccessToken();
        const baseUrl = frontendUrl || 'http://localhost:5173';

        const response = await fetch(`${this.baseUrl}/v2/checkout/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
                intent: 'CAPTURE',
                purchase_units: [
                    {
                        amount: {
                            currency_code: 'USD',
                            value: Number(price).toFixed(2),
                        },
                    },
                ],
                application_context: {
                    brand_name: 'CareerPanda',
                    landing_page: 'LOGIN',
                    user_action: 'PAY_NOW',
                    return_url: `${baseUrl}/payment-callback?planId=${planId}`,
                    cancel_url: `${baseUrl}/billing`
                }
            }),
        });

        const data = await response.json();
        if (!response.ok) {
            console.error('PayPal API Error:', data);
            throw new Error(`PayPal Error: ${data.message || JSON.stringify(data)}`);
        }
        return data;
    }

    private async captureOrder(orderId: string) {
        const accessToken = await this.generateAccessToken();
        const response = await fetch(`${this.baseUrl}/v2/checkout/orders/${orderId}/capture`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${accessToken}`,
            },
        });

        const data = await response.json();
        if (!response.ok) {
            console.error('PayPal Capture Error:', data);
            throw new Error(`PayPal Capture Error: ${data.message || JSON.stringify(data)}`);
        }
        return data;
    }

    getProviderName(): string {
        return 'paypal';
    }

    async createCheckoutSession(
        amount: number,
        currency: string,
        planId: number,
        frontendUrl: string,
        customerEmail?: string,
    ): Promise<CheckoutSessionResult> {
        const order = await this.createOrder(amount, planId, frontendUrl);
        const approvalUrl = order.links?.find(
            (link: any) => link.rel === 'approve',
        )?.href;
        if (!approvalUrl) {
            throw new Error('PayPal Error: No approval URL found in order response');
        }
        return {
            orderId: order.id,
            redirectUrl: approvalUrl,
        };
    }

    async verifyPayment(
        paymentDetails: Record<string, any>,
    ): Promise<PaymentVerificationResult> {
        const captureData = await this.captureOrder(paymentDetails.orderID);
        const capture =
            captureData.purchase_units?.[0]?.payments?.captures?.[0];
        const capturedAmount = capture
            ? parseFloat(capture.amount?.value || '0')
            : 0;
        const invoiceUrl = capture?.invoice_id || null;

        return {
            capturedAmount,
            currency: 'USD',
            status: captureData.status,
            invoiceUrl,
            paymentId: captureData.id,
        };
    }
}
