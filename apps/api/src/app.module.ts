import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { BillingModule } from './billing/billing.module';
import { AdvertisementsModule } from './advertisements/advertisements.module';
import { AdminModule } from './admin/admin.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { HealthModule } from './health/health.module';
import { LeadsModule } from './leads/leads.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PrismaModule } from './prisma/prisma.module';
import { PropertiesModule } from './properties/properties.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { UsersModule } from './users/users.module';
import { VideosModule } from './videos/videos.module';
import { FeedbackModule } from './feedback/feedback.module';
import { CalendarModule } from './calendar/calendar.module';
import { LifestyleReportsModule } from './lifestyle-reports/lifestyle-reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: (config: Record<string, unknown>) => {
        const required = ['DATABASE_URL', 'JWT_SECRET'];
        for (const key of required) {
          if (typeof config[key] !== 'string' || !config[key]) {
            throw new Error(`Missing required environment variable: ${key}`);
          }
        }
        if (String(config.JWT_SECRET).length < 32) {
          throw new Error('JWT_SECRET must contain at least 32 characters');
        }
        return config;
      },
    }),
    PrismaModule,
    AuthModule,
    BillingModule,
    HealthModule,
    PropertiesModule,
    VideosModule,
    NotificationsModule,
    UsersModule,
    LeadsModule,
    AdvertisementsModule,
    SubscriptionsModule,
    FeedbackModule,
    CalendarModule,
    LifestyleReportsModule,
    AdminModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
