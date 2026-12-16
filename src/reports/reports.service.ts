import { BadRequestException, Injectable } from '@nestjs/common';
import { Readable } from 'node:stream';
import { pageOptions, paginated } from '../common/pagination';
import type { FindSalesQueryDto } from './dto/find-sales-query.dto';
import type { Prisma } from '../generated/client';
import { PrismaService } from '../prisma/prisma.service';
import type { SalesQueryDto } from './dto/sales-query.dto';

function csvCell(value: number | string) {
  const text = String(value);
  const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async sales(query: FindSalesQueryDto) {
    const where = this.salesFilter(query);
    const rows = await this.prisma.purchase.groupBy({
      by: ['currency', 'status'],
      where,
      _count: { _all: true },
      _sum: { total: true },
      orderBy: [{ currency: 'asc' }, { status: 'asc' }],
    });
    const { skip, take } = pageOptions(query);
    const data = rows
      .slice(skip, skip + take)
      .map(({ currency, status, _count, _sum }) => ({
        currency,
        status,
        purchases: _count._all,
        total: _sum.total?.toFixed(2) ?? '0.00',
      }));
    return paginated(data, rows.length, query);
  }

  async exportSales(query: SalesQueryDto) {
    const where = this.salesFilter(query);
    const last = await this.prisma.purchase.findFirst({
      where,
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    return Readable.from(this.csvRows(where, last?.id ?? 0));
  }

  private salesFilter({
    from,
    to,
    status,
  }: SalesQueryDto): Prisma.PurchaseWhereInput {
    if (from && to && from > to)
      throw new BadRequestException(
        'La fecha inicial debe ser anterior o igual a la final',
      );
    const end = to ? new Date(to) : undefined;
    if (end) end.setUTCDate(end.getUTCDate() + 1);
    return {
      status,
      createdAt: { gte: from ? new Date(from) : undefined, lt: end },
    };
  }

  private async *csvRows(where: Prisma.PurchaseWhereInput, lastId: number) {
    yield 'purchase_id,created_at,status,currency,total\r\n';
    let previousId = 0;
    while (previousId < lastId) {
      const rows = await this.prisma.purchase.findMany({
        where: { ...where, id: { gt: previousId, lte: lastId } },
        orderBy: { id: 'asc' },
        take: 500,
        select: {
          id: true,
          createdAt: true,
          status: true,
          currency: true,
          total: true,
        },
      });
      if (!rows.length) break;
      for (const row of rows) {
        yield (
          [
            row.id,
            row.createdAt.toISOString(),
            row.status,
            row.currency,
            row.total.toFixed(2),
          ]
            .map(csvCell)
            .join(',') + '\r\n'
        );
        previousId = row.id;
      }
    }
  }
}
