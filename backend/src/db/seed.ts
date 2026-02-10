
import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { Role } from '../users/entities/role.entity';
import { User } from '../users/entities/user.entity';
import { UserSubscription } from '../users/entities/user-subscription.entity';
import { Subscription } from '../users/entities/subscription.entity';

config();

const AppDataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    synchronize: true,
    logging: true,
    entities: [Role, User, UserSubscription, Subscription],
    ssl: { rejectUnauthorized: false },
});

async function seed() {
    await AppDataSource.initialize();

    const roleRepo = AppDataSource.getRepository(Role);

    const roles = [
        { name: 'job seeker', description: 'User seeking jobs' },
        { name: 'employer', description: 'Company posting jobs' },
        { name: 'admin', description: 'Administrator' }
    ];

    for (const roleData of roles) {
        const existingRole = await roleRepo.findOne({ where: { name: roleData.name } });
        if (!existingRole) {
            const role = roleRepo.create(roleData);
            await roleRepo.save(role);
            console.log(`Created role: ${roleData.name}`);
        } else {
            console.log(`Role already exists: ${roleData.name}`);
        }
    }

    console.log('Seeding completed.');
    await AppDataSource.destroy();
}

seed().catch((error) => console.log('Error seeding database:', error));
