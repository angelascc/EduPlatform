import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TeacherDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(createdBy: string) {
    const now = new Date();
    const [courses, ratings] = await this.prisma.$transaction(
      [
        this.prisma.course.findMany({
          where: { createdBy },
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          select: {
            id: true,
            title: true,
            status: true,
            _count: { select: { certificates: true } },
            purchaseItems: {
              where: { purchase: { status: 'PAID' } },
              select: { purchase: { select: { userId: true } } },
            },
            membershipPlans: {
              select: {
                membership: {
                  select: {
                    purchaseItems: {
                      where: {
                        purchase: { status: 'PAID' },
                        subscription: {
                          status: 'ACTIVE',
                          startDate: { lte: now },
                          endDate: { gt: now },
                        },
                      },
                      select: { subscription: { select: { userId: true } } },
                    },
                  },
                },
              },
            },
          },
        }),
        this.prisma.review.groupBy({
          by: ['courseId'],
          where: { course: { createdBy } },
          _sum: { rating: true },
          _count: { _all: true },
          orderBy: { courseId: 'asc' },
        }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );

    const byCourse = new Map(ratings.map((r) => [r.courseId, r]));
    const students = new Set<string>();
    let reviews = 0;
    let points = 0;
    let certificates = 0;
    const rows = courses.map(
      ({ id, title, status, _count, purchaseItems, membershipPlans }) => {
        const enrolled = new Set(
          purchaseItems.map((item) => item.purchase.userId),
        );
        for (const { membership } of membershipPlans) {
          for (const { subscription } of membership.purchaseItems) {
            if (subscription) enrolled.add(subscription.userId);
          }
        }
        enrolled.delete(createdBy);
        enrolled.forEach((userId) => students.add(userId));
        const stats = byCourse.get(id);
        const count = stats?._count._all ?? 0;
        const sum = stats?._sum.rating ?? 0;
        points += sum;
        reviews += count;
        certificates += _count.certificates;
        return {
          id,
          title,
          status,
          students: enrolled.size,
          certificates: _count.certificates,
          reviews: count,
          averageRating: count ? sum / count : null,
        };
      },
    );
    return {
      published: courses.filter((course) => course.status === 'PUBLISHED')
        .length,
      students: students.size,
      certificates,
      reviews,
      averageRating: reviews ? points / reviews : null,
      courses: rows,
    };
  }
}
