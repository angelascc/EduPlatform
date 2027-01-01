import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { recordAuditLog } from '../audit/record-audit-log';
import type { UpdateNotificationDto } from './dto/update-notification.dto';
import { getUserRoles } from '../auth/user-roles';
import type { CurrentUser } from '../auth/interfaces/current-user.interface';
import type { Prisma } from '../generated/client';
import { pageOptions, paginated } from '../common/pagination';
import type { FindNotificationsQueryDto } from './dto/find-notifications-query.dto';
import { PrismaService } from '../prisma/prisma.service';

const person = {
  name: true,
  lastName: true,
  maidenName: true,
} as const;
const withAuthor = {
  author: { select: person },
  user: { select: { ...person, id: true, email: true } },
} as const;
const announcement = 'notification.created';

function shared(user: CurrentUser): Prisma.NotificationWhereInput {
  return {
    channel: 'PLATFORM',
    type: announcement,
    userId: null,
    roles: { hasSome: getUserRoles(user.role) },
  };
}
function inbox(user: CurrentUser): Prisma.NotificationWhereInput {
  return { OR: [{ userId: user.id, channel: 'PLATFORM' }, shared(user)] };
}

async function audience(
  tx: Prisma.TransactionClient,
  input: UpdateNotificationDto,
) {
  const { channel, userId, roles = [] } = input;
  if (!channel || Boolean(userId) === Boolean(roles.length)) {
    throw new BadRequestException(
      'Selecciona un canal y una persona o grupo de roles.',
    );
  }
  if (
    userId &&
    !(await tx.user.findUnique({ where: { id: userId }, select: { id: true } }))
  ) {
    throw new BadRequestException('Cuenta no disponible.');
  }
  return { channel, userId: userId ?? null, roles };
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    tx: Prisma.TransactionClient,
    userId: string,
    type: string,
    entityId: number,
    authorId: string = userId,
  ) {
    await tx.notification.create({
      data: { userId, type, entityId, authorId },
    });
  }

  async list(user: CurrentUser, query: FindNotificationsQueryDto) {
    const where = inbox(user);
    const userId = user.id;
    const [rows, total, unread] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { id: 'desc' },
        ...pageOptions(query),
        include: { reads: { where: { userId }, select: { readAt: true } } },
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { ...where, readAt: null, reads: { none: { userId } } },
      }),
    ]);
    const data = rows.map(({ reads, ...row }) => ({
      ...row,
      readAt: reads[0]?.readAt ?? row.readAt,
    }));
    return { ...paginated(data, total, query), unread };
  }

  async createAdmin(authorId: string, input: UpdateNotificationDto) {
    return this.prisma.$transaction(async (tx) => {
      const { id } = await tx.notification.create({
        data: {
          type: announcement,
          ...(await audience(tx, input)),
          authorId,
          title: input.title.trim(),
          message: input.message.trim() || null,
          entityId: 0,
        },
        select: { id: true },
      });
      await recordAuditLog(tx, authorId, announcement, 'notification', id);
      return tx.notification.update({
        where: { id },
        data: { entityId: id },
        include: withAuthor,
      });
    });
  }

  async authored(authorId: string, query: FindNotificationsQueryDto) {
    const where = { authorId, type: announcement };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        select: {
          id: true,
          title: true,
          message: true,
          channel: true,
          roles: true,
          createdAt: true,
          author: { select: person },
        },
        orderBy: { id: 'desc' },
        ...pageOptions(query),
      }),
      this.prisma.notification.count({ where }),
    ]);
    return paginated(rows, total, query);
  }

  async listAdmin(query: FindNotificationsQueryDto) {
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        include: withAuthor,
        orderBy: { id: 'desc' },
        ...pageOptions(query),
      }),
      this.prisma.notification.count(),
    ]);
    return paginated(rows, total, query);
  }

  async detailAdmin(id: number) {
    const row = await this.prisma.notification.findUnique({
      where: { id },
      include: withAuthor,
    });
    if (!row) throw new NotFoundException('Notificación no encontrada');
    return row;
  }

  async updateAdmin(id: number, actorId: string, input: UpdateNotificationDto) {
    await this.prisma.$transaction(async (tx) => {
      const current = await tx.notification.findUnique({ where: { id } });
      if (!current) throw new NotFoundException('Notificación no encontrada');
      const changesAudience =
        input.channel !== undefined ||
        input.roles !== undefined ||
        input.userId !== undefined;
      if (changesAudience && current.type !== announcement) {
        throw new BadRequestException('Los avisos automáticos son privados.');
      }
      const target = changesAudience ? await audience(tx, input) : undefined;
      const resetReads =
        target &&
        (target.channel !== current.channel ||
          target.userId !== current.userId ||
          target.roles.length !== current.roles.length ||
          target.roles.some((role) => !current.roles.includes(role)));
      if (resetReads) {
        await tx.notificationRead.deleteMany({ where: { notificationId: id } });
      }
      const result = await tx.notification.updateMany({
        where: { id },
        data: {
          ...target,
          ...(resetReads ? { readAt: null } : {}),
          title: input.title.trim(),
          message: input.message.trim() || null,
        },
      });
      if (!result.count)
        throw new NotFoundException('Notificación no encontrada');
      await recordAuditLog(
        tx,
        actorId,
        'notification.updated',
        'notification',
        id,
      );
    });
    return this.detailAdmin(id);
  }

  async markRead(user: CurrentUser, id: number) {
    const userId = user.id;
    const row = await this.prisma.notification.findFirst({
      where: { ...inbox(user), id },
    });
    if (!row) throw new NotFoundException('Notificación no encontrada');
    if (row.type === announcement) {
      const { readAt } = await this.prisma.notificationRead.upsert({
        where: { notificationId_userId: { notificationId: id, userId } },
        create: { notificationId: id, userId },
        update: {},
      });
      return { ...row, readAt };
    }
    await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    return this.prisma.notification.findUniqueOrThrow({
      where: { id, userId },
    });
  }

  async markAllRead(user: CurrentUser) {
    const userId = user.id;
    return this.prisma.$transaction(async (tx) => {
      const personal = await tx.notification.updateMany({
        where: {
          userId,
          channel: 'PLATFORM',
          type: { not: announcement },
          readAt: null,
        },
        data: { readAt: new Date() },
      });

      const rows = await tx.notification.findMany({
        where: {
          ...inbox(user),
          type: announcement,
          reads: { none: { userId } },
        },
        select: { id: true },
      });
      if (!rows.length) return personal;
      const shared = await tx.notificationRead.createMany({
        data: rows.map(({ id }) => ({ notificationId: id, userId })),
        skipDuplicates: true,
      });
      return { count: personal.count + shared.count };
    });
  }
}
