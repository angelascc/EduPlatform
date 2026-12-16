import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/client';
import { pageOptions, paginated } from '../common/pagination';
import type { FindNotificationsQueryDto } from './dto/find-notifications-query.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    tx: Prisma.TransactionClient,
    userId: string,
    type: string,
    entityId: number,
  ) {
    await tx.notification.create({ data: { userId, type, entityId } });
  }

  async list(userId: string, query: FindNotificationsQueryDto) {
    const where = { userId };
    const [data, total, unread] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { id: 'desc' },
        ...pageOptions(query),
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { ...paginated(data, total, query), unread };
  }

  async markRead(userId: string, id: number) {
    await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!notification)
      throw new NotFoundException('Notificación no encontrada');
    return notification;
  }

  async markAllRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  }
}
