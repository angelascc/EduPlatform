import {
  createParamDecorator,
  ExecutionContext,
} from '@nestjs/common';

import type { CurrentUser as CurrentUserType } from '../interfaces/current-user.interface';

interface AuthenticatedRequest {
  user?: {
    id?: string;
    role?: string | string[];
  } | null;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): CurrentUserType | undefined => {
    const request =
      ctx.switchToHttp().getRequest<AuthenticatedRequest>();

    const user = request.user;

    if (!user?.id) {
      return undefined;
    }

    const role = user.role;

    return {
      id: user.id,
      role: Array.isArray(role)
        ? role[0] ?? 'user'
        : role ?? 'user',
    };
  },
);