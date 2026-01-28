import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { Role } from '../users/entities/role.entity';
import { Subscription } from '../users/entities/subscription.entity';
import { DataSource } from 'typeorm';

async function bootstrap() {
    const app = await NestFactory.createApplicationContext(AppModule);
    const dataSource = app.get(DataSource);

    console.log('Seeding roles...');
    const roleRepo = dataSource.getRepository(Role);
    const roles = ['job seeker', 'admin', 'recruiter', 'author', 'consultant', 'super admin'];
    for (const roleName of roles) {
        const exists = await roleRepo.findOne({ where: { name: roleName } });
        if (!exists) {
            await roleRepo.save(roleRepo.create({ name: roleName }));
            console.log(`Created role: ${roleName}`);
        }
    }

    console.log('Seeding subscriptions...');
    const subRepo = dataSource.getRepository(Subscription);
    const subscriptions = [
        {
            name: 'free',
            price: 0,
            duration_days: 30,
            features: {
                resume_builder: 'basic',
                job_applications: 3,
                ats_checks: 1,
                support: 'community'
            }
        },
        {
            name: 'pro',
            price: 9.99,
            duration_days: 30,
            features: {
                resume_builder: 'advanced',
                job_applications: -1, // unlimited
                ats_checks: -1, // unlimited
                cover_letter_gen: true,
                support: 'priority',
                interview_prep: true
            }
        },
        {
            name: 'premium',
            price: 19.99,
            duration_days: 30,
            features: {
                resume_builder: 'advanced',
                job_applications: -1,
                ats_checks: -1,
                cover_letter_gen: true,
                support: 'priority',
                interview_prep: true,
                consultations: 2,
                attorney_consultation: true,
                salary_negotiation: true,
                tax_assistance: true
            }
        }
    ];

    for (const sub of subscriptions) {
        const exists = await subRepo.findOne({ where: { name: sub.name } });
        if (!exists) {
            await subRepo.save(subRepo.create(sub));
            console.log(`Created subscription: ${sub.name}`);
        } else {
            // Update features if they changed
            exists.price = sub.price;
            exists.features = sub.features;
            await subRepo.save(exists);
            console.log(`Updated subscription: ${sub.name}`);
        }
    }

    console.log('Seeding completed!');
    await app.close();
}

bootstrap().catch(err => {
    console.error('Seeding failed:', err);
    process.exit(1);
});
