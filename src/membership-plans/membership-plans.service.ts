import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { pageOptions, paginated } from '../common/pagination';
import type { FindMembershipPlansQueryDto } from './dto/find-membership-plans-query.dto';
import { serializable } from '../common/serializable';
import { withCourseImageUrl } from '../courses/course-media';
import type { Prisma } from '../generated/client';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateMembershipPlanDto } from './dto/create-membership-plan.dto';
import type { UpdateMembershipPlanDto } from './dto/update-membership-plan.dto';

const courseSelect = {
  id: true,
  title: true,
  slug: true,
  imageUrl: true,
} as const;

type PlanCourse = Prisma.MembershipCourseGetPayload<{
  include: { course: { select: typeof courseSelect } };
}>;

function withPlanCourseImages<T extends { courses: PlanCourse[] }>(plan: T) {
  return {
    ...plan,
    courses: plan.courses.map((item) => ({
      ...item,
      course: withCourseImageUrl(item.course),
    })),
  };
}

@Injectable()
export class MembershipPlansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(query: FindMembershipPlansQueryDto, includeInactive = false) {
    const where = includeInactive ? {} : { status: 'ACTIVE' as const };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.membershipPlan.findMany({
        where,
        include: this.courses(includeInactive),
        orderBy: { id: 'desc' },
        ...pageOptions(query),
      }),
      this.prisma.membershipPlan.count({ where }),
    ]);
    return paginated(data.map(withPlanCourseImages), total, query);
  }

  async find(id: number) {
    const plan = await this.prisma.membershipPlan.findFirst({
      where: { id, status: 'ACTIVE' },
      include: this.courses(false),
    });
    if (!plan) throw new NotFoundException('Plan de membresía no encontrado');
    return withPlanCourseImages(plan);
  }

  create(actorId: string, { courseIds, ...data }: CreateMembershipPlanDto) {
    return serializable(this.prisma, async (tx) => {
      await this.validateCourses(tx, courseIds);
      const plan = await tx.membershipPlan.create({
        data: {
          ...data,
          name: data.name.trim(),
          courses: { create: courseIds.map((courseId) => ({ courseId })) },
        },
        include: this.courses(true),
      });
      await this.audit.record(
        tx,
        actorId,
        'membership.created',
        'membership',
        plan.id,
      );
      return withPlanCourseImages(plan);
    });
  }

  update(
    actorId: string,
    id: number,
    { courseIds, ...data }: UpdateMembershipPlanDto,
  ) {
    return serializable(this.prisma, async (tx) => {
      if (
        !(await tx.membershipPlan.findUnique({
          where: { id },
          select: { id: true },
        }))
      ) {
        throw new NotFoundException('Plan de membresía no encontrado');
      }
      if (courseIds) {
        await this.validateCourses(tx, courseIds);
        await tx.membershipCourse.deleteMany({ where: { membershipId: id } });
      }
      const plan = await tx.membershipPlan.update({
        where: { id },
        data: {
          ...data,
          name: data.name?.trim(),
          courses: courseIds && {
            create: courseIds.map((courseId) => ({ courseId })),
          },
        },
        include: this.courses(true),
      });
      await this.audit.record(
        tx,
        actorId,
        'membership.updated',
        'membership',
        id,
      );
      return withPlanCourseImages(plan);
    });
  }

  private courses(admin: boolean) {
    return {
      courses: {
        where: admin ? {} : { course: { status: 'PUBLISHED' as const } },
        orderBy: { courseId: 'asc' as const },
        include: { course: { select: courseSelect } },
      },
    };
  }

  private async validateCourses(tx: Prisma.TransactionClient, ids: number[]) {
    const count = await tx.course.count({ where: { id: { in: ids } } });
    if (count !== ids.length)
      throw new BadRequestException('Uno o más cursos no existen');
  }
}
