import { Module } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { auth, closeAuthDatabase } from './auth/auth';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { CategoriesModule } from './categories/categories.module';
import { CoursesModule } from './courses/courses.module';
import { ModulesModule } from './modules/modules.module';
import { LessonsModule } from './lessons/lessons.module';
import { LessonResourcesModule } from './lesson-resources/lesson-resources.module';
import { AuditModule } from './audit/audit.module';
import { NotificationsModule } from './notifications/notifications.module';
import { MembershipPlansModule } from './membership-plans/membership-plans.module';
import { PurchasesModule } from './purchases/purchases.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { PaymentsModule } from './payments/payments.module';
import { ProgressModule } from './progress/progress.module';
import { ReviewsModule } from './reviews/reviews.module';
import { CertificatesModule } from './certificates/certificates.module';
import { CommercialHistoryModule } from './commercial-history/commercial-history.module';
import { ReportsModule } from './reports/reports.module';
import { AdminDashboardModule } from './admin-dashboard/admin-dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    AuthModule.forRoot({ auth }),
    PrismaModule,
    UsersModule,
    CategoriesModule,
    CoursesModule,
    ModulesModule,
    LessonsModule,
    LessonResourcesModule,
    AuditModule,
    NotificationsModule,
    MembershipPlansModule,
    PurchasesModule,
    SubscriptionsModule,
    PaymentsModule,
    ProgressModule,
    ReviewsModule,
    CertificatesModule,
    CommercialHistoryModule,
    ReportsModule,
    AdminDashboardModule,
  ],
})
export class AppModule implements OnApplicationShutdown {
  onApplicationShutdown() {
    return closeAuthDatabase();
  }
}