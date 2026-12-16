import type { Prisma } from '../generated/client';

export async function recordAuditLog(
  db: Pick<Prisma.TransactionClient, 'auditLog'>,
  actorId: string,
  action: string,
  entityType: string,
  entityId: number | string,
) {
  await db.auditLog.create({
    data: { actorId, action, entityType, entityId: String(entityId) },
  });
}
