import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AssetsModule } from './modules/assets/assets.module';
import { AuthModule } from './modules/auth/auth.module';
import { ClientsModule } from './modules/clients/clients.module';
import { ClockModule } from './modules/clock/clock.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { EngineersModule } from './modules/engineers/engineers.module';
import { FormsModule } from './modules/forms/forms.module';
import { GmailModule } from './modules/gmail/gmail.module';
import { HealthModule } from './modules/health/health.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { JobReportsModule } from './modules/job-reports/job-reports.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { MobileModule } from './modules/mobile/mobile.module';
import { PurchaseOrdersModule } from './modules/purchase-orders/purchase-orders.module';
import { QuotesModule } from './modules/quotes/quotes.module';
import { RecordsModule } from './modules/records/records.module';
import { ReportsModule } from './modules/reports/reports.module';
import { SitesModule } from './modules/sites/sites.module';
import { StockModule } from './modules/stock/stock.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { TrackerModule } from './modules/tracker/tracker.module';
import { UsersModule } from './modules/users/users.module';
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
    UsersModule,
    PurchaseOrdersModule,
    QuotesModule,
    RecordsModule,
    InvoicesModule,
    SuppliersModule,
    StockModule,
    AssetsModule,
    FormsModule,
    ReportsModule,
    TrackerModule,
    MobileModule,
    JobReportsModule,
  ],
})
export class AppModule {}
