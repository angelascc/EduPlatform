import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { pageOptions, paginated } from '../common/pagination';
import type { FindPaymentsQueryDto } from './dto/find-payments-query.dto';
import { hasPrismaCode, serializable } from '../common/serializable';
import type { AdminPaymentsQueryDto } from './dto/admin-payments-query.dto';
import type { Payment, Prisma } from '../generated/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import type { ConfirmPaymentDto } from './dto/confirm-payment.dto';
import type { CreateReceiptDto } from './dto/create-receipt.dto';

const paymentPurchase = {
  select: {
    currency: true,
    user: {
      select: { name: true, lastName: true, maidenName: true, email: true },
    },
    items: {
      select: {
        course: { select: { title: true } },
        membershipPlan: { select: { name: true } },
      },
    },
  },
} as const;

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async listAdmin(query: AdminPaymentsQueryDto) {
    const { status, provider, sort, direction } = query;
    const where: Prisma.PaymentWhereInput = { status, provider };
    const term = query.search?.trim();
    if (term) {
      const text = { contains: term, mode: 'insensitive' } as const;
      where.OR = [
        { transactionReference: text },
        {
          purchase: {
            user: {
              OR: [
                { name: text },
                { lastName: text },
                { maidenName: text },
                { email: text },
              ],
            },
          },
        },
        {
          purchase: {
            items: {
              some: {
                OR: [
                  { course: { title: text } },
                  { membershipPlan: { name: text } },
                ],
              },
            },
          },
        },
      ];
      if (/^\d+$/.test(term) && Number(term) <= 2147483647) {
        where.OR.push({ id: Number(term) }, { purchaseId: Number(term) });
      }
    }
    const orderBy: Prisma.PaymentOrderByWithRelationInput =
      sort === 'name' || sort === 'email'
        ? { purchase: { user: { [sort]: direction } } }
        : { [sort]: direction };
    const [data, total, providers] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        include: { purchase: paymentPurchase },
        orderBy: sort === 'id' ? orderBy : [orderBy, { id: 'desc' }],
        ...pageOptions(query),
      }),
      this.prisma.payment.count({ where }),
      this.prisma.payment.groupBy({
        by: ['provider'],
        orderBy: { provider: 'asc' },
      }),
    ]);
    return {
      ...paginated(data, total, query),
      providers: providers.map((p) => p.provider),
    };
  }

  async detailAdmin(id: number) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: { purchase: paymentPurchase },
    });
    if (!payment) throw new NotFoundException('Pago no encontrado');
    return payment;
  }

  async list(purchaseId: number, query: FindPaymentsQueryDto, userId?: string) {
    const purchase = await this.prisma.purchase.findFirst({
      where: { id: purchaseId, userId },
      select: { id: true },
    });
    if (!purchase) throw new NotFoundException('Compra no encontrada');
    const where = { purchaseId };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        include: { receipts: true },
        orderBy: { id: 'desc' },
        ...pageOptions(query),
      }),
      this.prisma.payment.count({ where }),
    ]);
    return paginated(data, total, query);
  }

  async confirm(actorId: string, purchaseId: number, input: ConfirmPaymentDto) {
    const { amount, currency, transactionReference } = input;
    const paymentWhere = { transactionReference };
    const match = (payment: Payment & { purchase: { currency: string } }) => {
      if (
        payment.purchaseId !== purchaseId ||
        !payment.amount.eq(amount) ||
        payment.purchase.currency !== currency
      ) {
        throw new ConflictException(
          'La referencia ya está asociada a otro pago',
        );
      }
      const { purchase: _purchase, ...result } = payment;
      return result;
    };
    const include = { purchase: { select: { currency: true } } } as const;

    try {
      return await serializable(this.prisma, async (tx) => {
        const existing = await tx.payment.findUnique({
          where: paymentWhere,
          include,
        });
        if (existing) {
          if (existing.status === 'SUCCEEDED' || existing.status === 'REFUNDED')
            return match(existing);
          throw new ConflictException(
            'La referencia ya está registrada para un pago pendiente de conciliación',
          );
        }
        const purchase = await tx.purchase.findUnique({
          where: { id: purchaseId },
          include: {
            items: {
              include: { membershipPlan: { select: { durationDays: true } } },
            },
          },
        });
        if (!purchase) throw new NotFoundException('Compra no encontrada');
        if (purchase.status !== 'PENDING')
          throw new ConflictException('La compra no está pendiente');
        if (!purchase.total.eq(amount) || purchase.currency !== currency) {
          throw new BadRequestException(
            'El importe y la moneda deben coincidir con la compra',
          );
        }
        const paidAt = new Date();
        const payment = await tx.payment.create({
          data: {
            purchaseId,
            transactionReference,
            provider: 'manual',
            amount: purchase.total,
            paidAt,
            status: 'SUCCEEDED',
          },
        });
        await tx.purchase.update({
          where: { id: purchaseId },
          data: { status: 'PAID' },
        });
        for (const item of purchase.items) {
          const duration =
            item.membershipDurationDays ?? item.membershipPlan?.durationDays;
          if (duration)
            await this.subscriptions.activate(
              tx,
              actorId,
              purchase.userId,
              item.id,
              duration,
              paidAt,
            );
        }
        await this.audit.record(
          tx,
          actorId,
          'payment.confirmed',
          'payment',
          payment.id,
        );
        await this.notifications.publish(
          tx,
          purchase.userId,
          'payment.confirmed',
          payment.id,
          actorId,
        );
        return payment;
      });
    } catch (error) {
      if (!hasPrismaCode(error, 'P2002')) throw error;
      const existing = await this.prisma.payment.findUnique({
        where: paymentWhere,
        include,
      });
      if (!existing) throw error;
      if (existing.status === 'SUCCEEDED' || existing.status === 'REFUNDED')
        return match(existing);
      throw new ConflictException(
        'La referencia ya está registrada para un pago pendiente de conciliación',
      );
    }
  }

  refund(actorId: string, id: number) {
    return serializable(this.prisma, async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id },
        include: {
          purchase: {
            select: { id: true, userId: true, status: true, total: true },
          },
        },
      });
      if (!payment) throw new NotFoundException('Pago no encontrado');
      const { purchase, ...result } = payment;
      if (payment.status === 'REFUNDED') return result;
      if (
        payment.status !== 'SUCCEEDED' ||
        purchase.status !== 'PAID' ||
        !payment.amount.eq(purchase.total)
      ) {
        throw new ConflictException(
          'Solo se puede registrar el reembolso íntegro de una compra pagada',
        );
      }
      const otherPayments = await tx.payment.count({
        where: {
          purchaseId: purchase.id,
          id: { not: id },
          status: 'SUCCEEDED',
        },
      });
      if (otherPayments)
        throw new ConflictException(
          'La compra tiene varios pagos y requiere conciliación',
        );
      const refunded = await tx.payment.update({
        where: { id },
        data: { status: 'REFUNDED' },
      });
      await tx.purchase.update({
        where: { id: purchase.id },
        data: { status: 'REFUNDED' },
      });
      await this.subscriptions.revokeForPurchase(tx, actorId, purchase.id);
      await this.audit.record(tx, actorId, 'payment.refunded', 'payment', id);
      await this.notifications.publish(
        tx,
        purchase.userId,
        'payment.refunded',
        id,
        actorId,
      );
      return refunded;
    });
  }

  addReceipt(actorId: string, paymentId: number, dto: CreateReceiptDto) {
    return serializable(this.prisma, async (tx) => {
      const payment = await tx.payment.findUnique({ where: { id: paymentId } });
      if (!payment) throw new NotFoundException('Pago no encontrado');
      if (payment.status !== 'SUCCEEDED')
        throw new ConflictException('El pago debe estar confirmado');
      const receipt = await tx.paymentReceipt.findFirst({
        where: { paymentId, documentNumber: dto.documentNumber },
      });
      if (receipt) {
        if (receipt.documentUrl !== dto.documentUrl)
          throw new ConflictException('El número de comprobante ya existe');
        return receipt;
      }
      const created = await tx.paymentReceipt.create({
        data: {
          paymentId,
          documentNumber: dto.documentNumber,
          documentUrl: dto.documentUrl,
        },
      });
      await this.audit.record(
        tx,
        actorId,
        'receipt.added',
        'payment',
        paymentId,
      );
      return created;
    });
  }
}
