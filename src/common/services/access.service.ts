import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../generated/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  async hasCourseAccess(
    courseId: number,
    userId?: string,
    role?: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<boolean> {
    // Admins have access to all content.
    if (role === 'admin') {
      return true;
    }

    // Unauthenticated visitors cannot access the content.
    if (!userId) {
      return false;
    }

    const now = new Date();
    const accessRules: Prisma.CourseWhereInput[] = [
      {
        purchaseItems: { some: { purchase: { userId, status: 'PAID' } } },
      },
      {
        membershipPlans: {
          some: {
            membership: {
              purchaseItems: {
                some: {
                  purchase: { status: 'PAID' },
                  subscription: {
                    userId,
                    status: 'ACTIVE',
                    startDate: { lte: now },
                    endDate: { gt: now },
                  },
                },
              },
            },
          },
        },
      },
    ];
    if (role === 'teacher') {
      accessRules.push({ createdBy: userId });
    }

    const course = await db.course.findFirst({
      where: { id: courseId, OR: accessRules },
      select: { id: true },
    });

    return course !== null;
  }
}
