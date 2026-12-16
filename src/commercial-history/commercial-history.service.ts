import { Injectable } from '@nestjs/common';
import { pageOptions, paginated } from '../common/pagination';
import type { FindCommercialHistoryQueryDto } from './dto/find-commercial-history-query.dto';
import { purchaseItems } from '../purchases/purchases.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CommercialHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: FindCommercialHistoryQueryDto, userId: string) {
    const where = { userId, status: query.status };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.purchase.findMany({
        where,
        select: {
          id: true,
          status: true,
          total: true,
          currency: true,
          createdAt: true,
          updatedAt: true,
          items: {
            ...purchaseItems.items,
            include: {
              ...purchaseItems.items.include,
              subscription: {
                select: {
                  id: true,
                  status: true,
                  startDate: true,
                  endDate: true,
                },
              },
            },
          },
          payments: {
            orderBy: { id: 'desc' },
            select: {
              id: true,
              amount: true,
              status: true,
              paidAt: true,
              provider: true,
              receipts: true,
            },
          },
        },
        orderBy: { id: 'desc' },
        ...pageOptions(query),
      }),
      this.prisma.purchase.count({ where }),
    ]);
    const now = new Date();
    return paginated(
      data.map((purchase) => ({
        ...purchase,
        items: purchase.items.map((item) => {
          const subscription = item.subscription;
          return subscription?.status === 'ACTIVE' &&
            subscription.endDate <= now
            ? {
                ...item,
                subscription: { ...subscription, status: 'EXPIRED' as const },
              }
            : item;
        }),
      })),
      total,
      query,
    );
  }
}
