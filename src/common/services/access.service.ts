
import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  async hasCourseAccess(
    courseId: number,
    userId?: string,
    role?: string,
  ): Promise<boolean> {
    // Admins have access to all content.
    if (role === 'admin') {
      return true;
    }

    // Unauthenticated visitors cannot access the content.
    if (!userId) {
      return false;
    }

    // Teachers can access the content of their own courses.
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { createdBy: true },
    });

    if (!course) {
      return false;
    }

    if (role === 'teacher' && course.createdBy === userId) {
      return true;
    }

    // A direct purchase must be paid.
    const directPurchase = await this.prisma.purchaseItem.findFirst({
      where: {
        courseId,
        purchase: {
          userId,
          status: 'PAID',
        },
      },
      select: { id: true },
    });

    if (directPurchase) {
      return true;
    }

    // The subscription must be active and within its validity period.
    const now = new Date();

    const activeSubscription =
      await this.prisma.subscription.findFirst({
        where: {
          userId,
          status: 'ACTIVE',
          startDate: { lte: now },
          endDate: { gt: now },
          purchaseItem: {
            purchase: {
              status: 'PAID',
            },
            membershipPlan: {
              courses: {
                some: { courseId },
              },
            },
          },
        },
        select: { id: true },
      });

    return Boolean(activeSubscription);
  }
}