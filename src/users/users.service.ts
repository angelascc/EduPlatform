import { Injectable } from '@nestjs/common';
import { pageOptions, paginated } from '../common/pagination';
import type { FindUsersQueryDto } from './dto/find-users-query.dto';
import type { Prisma } from '../generated/client';
import { PrismaService } from '../prisma/prisma.service';

const userSelect = {
  id: true,
  name: true,
  email: true,
  image: true,
  role: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: FindUsersQueryDto) {
    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.user.findMany({
          select: userSelect,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          ...pageOptions(query),
        }),
        this.prisma.user.count(),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return paginated(data, total, query);
  }

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id }, select: userSelect });
  }
}