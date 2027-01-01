import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { pageOptions, paginated } from '../common/pagination';
import type { FindSubscriptionsQueryDto } from './dto/find-subscriptions-query.dto';
import { serializable } from '../common/serializable';
import type { Prisma, Subscription } from '../generated/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(query: FindSubscriptionsQueryDto, userId?: string) {
    const where = { userId };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.subscription.findMany({
        where,
        include: {
          purchaseItem: {
            select: {
              membershipPlan: { select: { id: true, name: true } },
              unitPrice: true,
              membershipDurationDays: true,
              purchase: { select: { currency: true, status: true } },
            },
          },
        },
        orderBy: { id: 'desc' },
        ...pageOptions(query),
      }),
      this.prisma.subscription.count({ where }),
    ]);
    const now = new Date();
    return paginated(
      data.map((subscription) => this.withStatus(subscription, now)),
      total,
      query,
    );
  }

  async find(id: number, userId?: string) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { id, userId },
    });
    if (!subscription) throw new NotFoundException('Suscripción no encontrada');
    return this.withStatus(subscription, new Date());
  }

  cancel(userId: string, id: number) {
    return serializable(this.prisma, async (tx) => {
      const subscription = await tx.subscription.findFirst({
        where: { id, userId },
      });
      if (!subscription)
        throw new NotFoundException('Suscripción no encontrada');
      if (subscription.status === 'CANCELLED') return subscription;
      if (
        !['ACTIVE', 'PAST_DUE'].includes(subscription.status) ||
        subscription.endDate <= new Date()
      ) {
        throw new ConflictException('La suscripción ya terminó');
      }
      const cancelled = await tx.subscription.update({
        where: { id },
        data: { status: 'CANCELLED', autoRenew: false },
      });
      await this.audit.record(
        tx,
        userId,
        'subscription.cancelled',
        'subscription',
        id,
      );
      await this.notifications.publish(
        tx,
        userId,
        'subscription.cancelled',
        id,
      );
      return cancelled;
    });
  }

  async activate(
    tx: Prisma.TransactionClient,
    actorId: string,
    userId: string,
    itemId: number,
    durationDays: number,
    paidAt: Date,
  ) {
    const endDate = new Date(paidAt);
    endDate.setUTCDate(endDate.getUTCDate() + durationDays);
    const subscription = await tx.subscription.create({
      data: { userId, purchaseItemId: itemId, startDate: paidAt, endDate },
    });
    await this.audit.record(
      tx,
      actorId,
      'subscription.activated',
      'subscription',
      subscription.id,
    );
    await this.notifications.publish(
      tx,
      userId,
      'subscription.activated',
      subscription.id,
      actorId,
    );
  }

  async revokeForPurchase(
    tx: Prisma.TransactionClient,
    actorId: string,
    purchaseId: number,
  ) {
    const subscriptions = await tx.subscription.findMany({
      where: {
        purchaseItem: { purchaseId },
        status: { in: ['ACTIVE', 'PAST_DUE'] },
      },
      select: { id: true, userId: true },
    });
    for (const { id, userId } of subscriptions) {
      await tx.subscription.update({
        where: { id },
        data: { status: 'CANCELLED', autoRenew: false },
      });
      await this.audit.record(
        tx,
        actorId,
        'subscription.revoked',
        'subscription',
        id,
      );
      await this.notifications.publish(
        tx,
        userId,
        'subscription.revoked',
        id,
        actorId,
      );
    }
  }

  private withStatus<T extends Subscription>(subscription: T, now: Date) {
    return {
      ...subscription,
      status:
        subscription.status === 'ACTIVE' && subscription.endDate <= now
          ? ('EXPIRED' as const)
          : subscription.status,
    };
  }
}
