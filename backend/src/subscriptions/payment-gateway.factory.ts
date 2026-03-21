import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigKey } from '../config/entities/config-key.entity';
import { PaymentGatewayInterface } from './payment-gateway.interface';
import { StripeService } from './stripe.service';
import { PaypalService } from './paypal.service';
import { RazorpayService } from './razorpay.service';

@Injectable()
export class PaymentGatewayFactory {
    private providers: Map<string, PaymentGatewayInterface>;

    constructor(
        @InjectRepository(ConfigKey)
        private configKeyRepo: Repository<ConfigKey>,
        private stripeService: StripeService,
        private paypalService: PaypalService,
        private razorpayService: RazorpayService,
    ) {
        this.providers = new Map<string, PaymentGatewayInterface>([
            ['stripe', stripeService],
            ['paypal', paypalService],
            ['razorpay', razorpayService],
        ]);
    }

    async getActiveProvider(): Promise<PaymentGatewayInterface> {
        const config = await this.configKeyRepo.findOne({
            where: { key: 'ACTIVE_PAYMENT_PROVIDER' },
        });

        if (config?.value) {
            return this.getProviderByName(config.value);
        }

        // Fallback: some environments store config keys in public.config_keys.
        const publicConfigRows: Array<{ value: string | null }> = await this.configKeyRepo.query(
            `
            SELECT value
            FROM public.config_keys
            WHERE key = $1
            LIMIT 1
            `,
            ['ACTIVE_PAYMENT_PROVIDER'],
        );

        const publicValue = publicConfigRows?.[0]?.value;
        if (publicValue) {
            return this.getProviderByName(publicValue);
        }

        if (!config || !config.value) {
            throw new Error('No active payment provider configured in config_keys');
        }
        return this.getProviderByName(config.value);
    }

    getProviderByName(name: string): PaymentGatewayInterface {
        const provider = this.providers.get(name.toLowerCase());
        if (!provider) {
            const supported = Array.from(this.providers.keys()).join(', ');
            throw new Error(`Unknown provider "${name}". Supported: ${supported}`);
        }
        return provider;
    }
}
