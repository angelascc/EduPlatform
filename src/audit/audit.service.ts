import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/client';
import { pageOptions, paginated } from '../common/pagination';
import type { FindAuditLogsQueryDto } from './dto/find-audit-logs-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { recordAuditLog } from './record-audit-log';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    tx: Prisma.TransactionClient,
    actorId: string,
    action: string,
    entityType: string,
    entityId: number | string,
  ) {
    await recordAuditLog(tx, actorId, action, entityType, entityId);
  }

  async list(query: FindAuditLogsQueryDto) {
    const { actorId, entityType } = query;
    const where = { actorId, entityType };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { id: 'desc' },
        ...pageOptions(query),
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return paginated(data, total, query);
  }
}
