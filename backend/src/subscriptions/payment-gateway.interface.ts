export interface CheckoutSessionResult {
    orderId: string; // Stripe session ID or PayPal order ID
    redirectUrl: string; // URL to redirect the user to
}

export interface PaymentVerificationResult {
    capturedAmount: number;
    currency: string;
    status: string; // e.g. "paid", "COMPLETED"
    invoiceUrl: string | null;
    paymentId: string; // provider-specific payment/capture ID
}

export interface PaymentGatewayInterface {
    createCheckoutSession(
        amount: number,
        currency: string,
        planId: number,
        frontendUrl: string,
        customerEmail?: string,
    ): Promise<CheckoutSessionResult>;

    verifyPayment(
        paymentDetails: Record<string, any>,
    ): Promise<PaymentVerificationResult>;

    getProviderName(): string;
}
