import type { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { pageOptions, paginated } from '../common/pagination';
import { reviewAvatarUrl } from '../users/avatar-files';
import type { CurrentUser } from '../auth/interfaces/current-user.interface';
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

function enrollmentFields(now: Date) {
  return {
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
  } as const;
}

type Enrollment = {
  purchaseItems: { purchase: { userId: string } }[];
  membershipPlans: {
    membership: {
      purchaseItems: { subscription: { userId: string } | null }[];
    };
  }[];
};

function enrolledStudents(
  { purchaseItems, membershipPlans }: Enrollment,
  createdBy: string,
) {
  const enrolled = new Set(purchaseItems.map((item) => item.purchase.userId));
  for (const { membership } of membershipPlans) {
    for (const { subscription } of membership.purchaseItems) {
      if (subscription) enrolled.add(subscription.userId);
    }
  }
  enrolled.delete(createdBy);
  return enrolled;
}

const studentFields = {
  id: true,
  name: true,
  lastName: true,
  maidenName: true,
  username: true,
} as const;

@Injectable()
export class TeacherDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private managedCourse(user: CurrentUser, id: number) {
    if (user.role !== 'teacher' && user.role !== 'admin') {
      throw new ForbiddenException();
    }
    return user.role === 'admin' ? { id } : { id, createdBy: user.id };
  }

  async courseStudents(user: CurrentUser, id: number) {
    const course = await this.prisma.course.findUnique({
      where: this.managedCourse(user, id),
      select: { createdBy: true, ...enrollmentFields(new Date()) },
    });
    if (!course) throw new NotFoundException('Curso no encontrado');
    const ids = enrolledStudents(course, course.createdBy);
    if (!ids.size) return [];
    return this.prisma.user.findMany({
      where: { id: { in: [...ids] } },
      select: studentFields,
    });
  }

  async courseCertificates(
    user: CurrentUser,
    id: number,
    query: PaginationQueryDto,
  ) {
    return this.certificatePage(this.managedCourse(user, id), query);
  }

  certificates(createdBy: string, query: PaginationQueryDto) {
    return this.certificatePage({ createdBy }, query);
  }

  private async certificatePage(
    course: { id: number } | { createdBy: string },
    query: PaginationQueryDto,
  ) {
    const where = { course };
    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.certificate.findMany({
          where,
          orderBy: { id: 'desc' },
          ...pageOptions(query),
          select: {
            id: true,
            certificateCode: true,
            issuedAt: true,
            user: { select: studentFields },
            course: { select: { id: true, title: true } },
          },
        }),
        this.prisma.certificate.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return paginated(data, total, query);
  }

  async reviews(createdBy: string, query: PaginationQueryDto) {
    const where = { course: { createdBy } };
    const [rows, total] = await this.prisma.$transaction(
      [
        this.prisma.review.findMany({
          where,
          orderBy: { id: 'desc' },
          ...pageOptions(query),
          select: {
            id: true,
            rating: true,
            comment: true,
            createdAt: true,
            user: { select: { name: true, image: true } },
            course: { select: { id: true, title: true, status: true } },
          },
        }),
        this.prisma.review.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return paginated(
      rows.map(({ user, course, ...review }) => ({
        ...review,
        course: { id: course.id, title: course.title },
        user: {
          name: user.name,
          image:
            course.status === 'PUBLISHED'
              ? reviewAvatarUrl(review.id, user.image)
              : null,
        },
      })),
      total,
      query,
    );
  }

  async students(createdBy: string) {
    const courses = await this.prisma.course.findMany({
      where: { createdBy },
      orderBy: { id: 'desc' },
      select: { id: true, title: true, ...enrollmentFields(new Date()) },
    });
    const byStudent = new Map<string, { id: number; title: string }[]>();
    for (const course of courses) {
      for (const id of enrolledStudents(course, createdBy)) {
        const list = byStudent.get(id) ?? [];
        list.push({ id: course.id, title: course.title });
        byStudent.set(id, list);
      }
    }
    if (!byStudent.size) return [];
    const accounts = await this.prisma.user.findMany({
      where: { id: { in: [...byStudent.keys()] } },
      select: studentFields,
    });
    return accounts.map((account) => ({
      ...account,
      courses: byStudent.get(account.id) ?? [],
    }));
  }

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
            ...enrollmentFields(now),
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
        const enrolled = enrolledStudents(
          { purchaseItems, membershipPlans },
          createdBy,
        );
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
