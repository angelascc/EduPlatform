import { Module } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Mailer, MailModule, ResendTransport } from '@nestjs/mail';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { createAuth, closeAuthDatabase } from './auth/auth';
import { TigrisStorageModule } from './common/tigris-storage';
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
import { TeacherDashboardModule } from './teacher-dashboard/teacher-dashboard.module';

const resendApiKey = process.env.RESEND_API_KEY?.trim();
const mailFrom = process.env.MAIL_FROM?.trim();
if (Boolean(resendApiKey) !== Boolean(mailFrom)) {
  throw new Error(
    'Configura RESEND_API_KEY y MAIL_FROM para habilitar Resend.',
  );
}
const resendMail =
  resendApiKey && mailFrom
    ? MailModule.forRoot({
        from: mailFrom,
        transport: new ResendTransport({ apiKey: resendApiKey }),
      })
    : undefined;

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TigrisStorageModule,
    AuthModule.forRootAsync({
      imports: resendMail ? [resendMail] : [],
      inject: resendMail ? [Mailer] : [],
      useFactory: (mailer?: Mailer) => ({ auth: createAuth(mailer) }),
    }),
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
    TeacherDashboardModule,
  ],
})
export class AppModule implements OnApplicationShutdown {
  onApplicationShutdown() {
    return closeAuthDatabase();
  }
}
