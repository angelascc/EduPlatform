import { createParamDecorator, ExecutionContext } from '@nestjs/common';

import type { CurrentUser as CurrentUserType } from '../interfaces/current-user.interface';
import { getEffectiveRole } from '../user-roles';

interface AuthenticatedRequest {
  user?: {
    id?: string;
    role?: string | string[];
  } | null;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): CurrentUserType | undefined => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();

    const user = request.user;

    if (!user?.id) {
      return undefined;
    }

    return {
      id: user.id,
      role: getEffectiveRole(user.role),
    };
  },
);