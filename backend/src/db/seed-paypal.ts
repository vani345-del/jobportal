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
    console.log('🌱 Seeding PayPal configuration keys...');
    await AppDataSource.initialize();

    const configKeyRepo = AppDataSource.getRepository(ConfigKey);

    const keys = [
        {
            key: 'PAYPAL_CLIENT_ID',
            value: 'AUV43kxYaLOZlXNzampyzP1abQQLsCLSEtA7P3I3OynGVqQ3s-YJDnyznZmC-k_Jbw5el9DUGmdBzn3A',
            description: 'PayPal Sandbox Client ID'
        },
        {
            key: 'PAYPAL_SECRET',
            value: 'EB7TcZ07SDJxigHTj9DSjyph2I3t_LW31x0dNWbGxAX3nKNYTNLJ6pDhgg0Wz9FdOIcGFrNVe3oULIf_',
            description: 'PayPal Sandbox Secret Key'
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
    console.log('🎉 PayPal seeding completed!');
}

seed().catch(err => {
    console.error('❌ Error seeding PayPal keys:', err);
    process.exit(1);
});
