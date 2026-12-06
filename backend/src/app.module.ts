import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './modules/auth/auth.module';
import { ClientsModule } from './modules/clients/clients.module';
import { ClockModule } from './modules/clock/clock.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { EngineersModule } from './modules/engineers/engineers.module';
import { GmailModule } from './modules/gmail/gmail.module';
import { HealthModule } from './modules/health/health.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { SitesModule } from './modules/sites/sites.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    HealthModule,
    AuthModule,
    ClockModule,
    DashboardModule,
    JobsModule,
    ClientsModule,
    SitesModule,
    EngineersModule,
    GmailModule,
  ],
})
export class AppModule {}
