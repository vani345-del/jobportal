import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { ConfigKey } from '../config/entities/config-key.entity';

config();

const AppDataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    synchronize: false,
    logging: true,
    entities: [ConfigKey],
    ssl: { rejectUnauthorized: false },
});

async function seed() {
    console.log('🌱 Seeding Stripe configuration keys...');
    await AppDataSource.initialize();

    const configKeyRepo = AppDataSource.getRepository(ConfigKey);

    const keys = [
        {
            key: 'ACTIVE_PAYMENT_PROVIDER',
            value: 'stripe',
            description: 'Currently active payment provider (stripe, paypal, razorpay)'
        },
        {
            key: 'STRIPE_SECRET_KEY',
            value: 'sk_test_51TCD964mINTuwg6YM3wcdMLYjhz7bh5WnhuJNoUQ657nfQ3JGliXEtCCl8mq6k73y86dJv0OsqQYsWXekNX1DNmf008I5vEbeW',
            description: 'Stripe Secret Key (Test Mode)'
        },
        {
            key: 'STRIPE_PUBLISHABLE_KEY',
            value: 'pk_test_51TCD964mINTuwg6YUHLXMJ9OX2qsmm6thmafHvE8NREjWR9STYjFRfwoAEnBfDTA8fqEFvxPN1nwm7bXN3d9vH5T00UnKmv9z8',
            description: 'Stripe Publishable Key (Test Mode)'
        }
    ];

    for (const keyData of keys) {
        const existing = await configKeyRepo.findOne({ where: { key: keyData.key } });
        if (!existing) {
            const newKey = configKeyRepo.create(keyData);
            await configKeyRepo.save(newKey);
            console.log(`  ✅ Created key: ${keyData.key}`);
        } else {
            existing.value = keyData.value;
            existing.description = keyData.description;
            await configKeyRepo.save(existing);
            console.log(`  🔄 Updated key: ${keyData.key}`);
        }
    }

    await AppDataSource.destroy();
    console.log('🎉 Stripe seeding completed!');
}

seed().catch(err => {
    console.error('❌ Error seeding Stripe keys:', err);
    process.exit(1);
});
