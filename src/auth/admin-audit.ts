import { Logger } from '@nestjs/common';
import { createAuthMiddleware, isAPIError } from 'better-auth/api';
import { recordAuditLog } from '../audit/record-audit-log';
import type { Prisma } from '../generated/client';

const actions = new Map<string, string>([
  ['/admin/create-user', 'user.created'],
  ['/admin/set-role', 'user.role_changed'],
  ['/admin/ban-user', 'user.banned'],
  ['/admin/unban-user', 'user.unbanned'],
  ['/admin/revoke-user-sessions', 'user.sessions_revoked'],
]);

const logger = new Logger('AdminAudit');

export function auditAdminActions(
  db: Pick<Prisma.TransactionClient, 'auditLog'>,
) {
  return createAuthMiddleware(async (ctx) => {
    const action = actions.get(ctx.path);
    const actorId = ctx.context.session?.user.id;
    const result = ctx.context.returned;

    if (!action || !actorId || !result || isAPIError(result)) return;

    const response = result as { user?: { id?: string }; success?: boolean };
    const targetId =
      response.user?.id ??
      (response.success === true ? ctx.body?.userId : undefined);

    if (typeof targetId !== 'string' || !targetId) return;

    try {
      await recordAuditLog(db, actorId, action, 'user', targetId);
    } catch {
      // The auth operation has already succeeded at this point.
      logger.error(
        'Could not persist ' +
          action +
          ' for user ' +
          targetId +
          ' (actor ' +
          actorId +
          ')',
      );
    }
  });
}
