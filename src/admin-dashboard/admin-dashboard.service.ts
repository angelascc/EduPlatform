import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { DashboardOverviewDto } from './dto/dashboard-overview.dto';

@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(): Promise<DashboardOverviewDto> {
    const now = new Date();
    const [
      users,
      publishedCourses,
      activePlans,
      activeSubscriptions,
      orders,
      paidSales,
      completedLessons,
      reviews,
      certificates,
    ] = await this.prisma.$transaction(
      [
        this.prisma.user.count(),
        this.prisma.course.count({ where: { status: 'PUBLISHED' } }),
        this.prisma.membershipPlan.count({ where: { status: 'ACTIVE' } }),
        this.prisma.subscription.count({
          where: {
            status: 'ACTIVE',
            startDate: { lte: now },
            endDate: { gt: now },
            purchaseItem: { purchase: { status: 'PAID' } },
          },
        }),
        this.prisma.purchase.groupBy({
          by: ['status'],
          _count: { _all: true },
          orderBy: { status: 'asc' },
        }),
        this.prisma.purchase.groupBy({
          by: ['currency'],
          where: { status: 'PAID' },
          _sum: { total: true },
          orderBy: { currency: 'asc' },
        }),
        this.prisma.lessonProgress.count({ where: { completed: true } }),
        this.prisma.review.count(),
        this.prisma.certificate.count(),
      ],
      { isolationLevel: 'RepeatableRead' },
    );

    return {
      users,
      publishedCourses,
      activePlans,
      activeSubscriptions,
      completedLessons,
      reviews,
      certificates,
      orders: orders.map(({ status, _count }) => ({
        status,
        count: _count._all,
      })),
      paidSales: paidSales.map(({ currency, _sum }) => ({
        currency,
        total: _sum.total?.toFixed(2) ?? '0.00',
      })),
    };
  }
}
