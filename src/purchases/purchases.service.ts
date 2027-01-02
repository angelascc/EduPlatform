import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { pageOptions, paginated } from '../common/pagination';
import { hasPrismaCode, serializable } from '../common/serializable';
import { withCourseImageUrl } from '../courses/course-media';
import { Prisma } from '../generated/client';
import { PrismaService } from '../prisma/prisma.service';
import type { CreatePurchaseDto } from './dto/create-purchase.dto';
import type { FindPurchasesQueryDto } from './dto/find-purchases-query.dto';

export const purchaseItems = {
  items: {
    orderBy: { id: 'asc' },
    include: {
      course: { select: { id: true, title: true, slug: true, imageUrl: true } },
      membershipPlan: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.PurchaseInclude;

function withPurchaseCourseImages<
  T extends Prisma.PurchaseGetPayload<{ include: typeof purchaseItems }>,
>(purchase: T) {
  return {
    ...purchase,
    items: purchase.items.map((item) => ({
      ...item,
      course: item.course && withCourseImageUrl(item.course),
    })),
  };
}

@Injectable()
export class PurchasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(
    userId: string,
    { requestKey, courseIds = [], membershipPlanId }: CreatePurchaseDto,
  ) {
    if (!courseIds.length && !membershipPlanId)
      throw new BadRequestException('Selecciona al menos un producto');
    const where = { userId_requestKey: { userId, requestKey } };
    const match = (
      purchase: Prisma.PurchaseGetPayload<{ include: typeof purchaseItems }>,
    ) => {
      const previousCourses = purchase.items.flatMap((item) =>
        item.courseId === null ? [] : [item.courseId],
      );
      const previousPlan = purchase.items.find(
        (item) => item.membershipPlanId !== null,
      )?.membershipPlanId;
      if (
        previousPlan !== membershipPlanId ||
        previousCourses.length !== courseIds.length ||
        !courseIds.every((id) => previousCourses.includes(id))
      ) {
        throw new ConflictException(
          'La clave de solicitud ya corresponde a otra compra',
        );
      }
      return withPurchaseCourseImages(purchase);
    };

    try {
      return await serializable(this.prisma, async (tx) => {
        const previous = await tx.purchase.findUnique({
          where,
          include: purchaseItems,
        });
        if (previous) return match(previous);
        const courses = await tx.course.findMany({
          where: { id: { in: courseIds }, status: 'PUBLISHED' },
          select: { id: true, price: true },
        });
        if (courses.length !== courseIds.length) {
          throw new BadRequestException(
            'Uno o más cursos no están disponibles',
          );
        }

        const items: Array<{
          courseId?: number;
          membershipPlanId?: number;
          unitPrice: Prisma.Decimal;
          membershipDurationDays?: number;
        }> = courses.map(({ id, price }) => ({
          courseId: id,
          unitPrice: price,
        }));
        if (membershipPlanId) {
          const plan = await tx.membershipPlan.findFirst({
            where: { id: membershipPlanId, status: 'ACTIVE' },
          });
          if (!plan)
            throw new BadRequestException(
              'El plan de membresía no está disponible',
            );
          items.push({
            membershipPlanId: plan.id,
            unitPrice: plan.price,
            membershipDurationDays: plan.durationDays,
          });
        }

        const total = items.reduce(
          (sum, item) => sum.add(item.unitPrice),
          new Prisma.Decimal(0),
        );
        if (total.gt('99999999.99'))
          throw new BadRequestException('El total excede el máximo permitido');
        const purchase = await tx.purchase.create({
          data: { userId, requestKey, total, items: { create: items } },
          include: purchaseItems,
        });
        await this.audit.record(
          tx,
          userId,
          'purchase.created',
          'purchase',
          purchase.id,
        );
        return withPurchaseCourseImages(purchase);
      });
    } catch (error) {
      if (!hasPrismaCode(error, 'P2002')) throw error;
      const previous = await this.prisma.purchase.findUnique({
        where,
        include: purchaseItems,
      });
      if (!previous) throw error;
      return match(previous);
    }
  }

  async list(query: FindPurchasesQueryDto, userId?: string) {
    const where = { userId, status: query.status };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.purchase.findMany({
        where,
        include: {
          ...purchaseItems,
          payments: {
            select: {
              id: true,
              provider: true,
              amount: true,
              paidAt: true,
              createdAt: true,
              status: true,
            },
            orderBy: { id: 'desc' },
          },
        },
        orderBy: { id: 'desc' },
        ...pageOptions(query),
      }),
      this.prisma.purchase.count({ where }),
    ]);
    return paginated(data.map(withPurchaseCourseImages), total, query);
  }

  async find(id: number, userId?: string) {
    const purchase = await this.prisma.purchase.findFirst({
      where: { id, userId },
      include: purchaseItems,
    });
    if (!purchase) throw new NotFoundException('Compra no encontrada');
    return withPurchaseCourseImages(purchase);
  }

  cancel(userId: string, id: number) {
    return serializable(this.prisma, async (tx) => {
      const purchase = await tx.purchase.findFirst({ where: { id, userId } });
      if (!purchase) throw new NotFoundException('Compra no encontrada');
      if (purchase.status === 'CANCELLED') return purchase;
      if (purchase.status !== 'PENDING')
        throw new ConflictException(
          'Solo se pueden cancelar compras pendientes',
        );
      const result = await tx.purchase.update({
        where: { id },
        data: { status: 'CANCELLED' },
      });
      await tx.payment.updateMany({
        where: { purchaseId: id, status: { in: ['PENDING', 'PROCESSING'] } },
        data: { status: 'CANCELLED' },
      });
      await this.audit.record(tx, userId, 'purchase.cancelled', 'purchase', id);
      return result;
    });
  }
}
