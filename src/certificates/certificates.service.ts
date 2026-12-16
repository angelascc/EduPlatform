import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { pageOptions, paginated } from '../common/pagination';
import type { FindCertificatesQueryDto } from './dto/find-certificates-query.dto';
import { hasPrismaCode, serializable } from '../common/serializable';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProgressService } from '../progress/progress.service';

@Injectable()
export class CertificatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly progress: ProgressService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async issue(userId: string, courseId: number) {
    const where = { userId_courseId: { userId, courseId } };
    try {
      return await serializable(this.prisma, async (tx) => {
        const existing = await tx.certificate.findUnique({ where });
        if (existing) return existing;
        await this.progress.requireAccess(tx, userId, courseId);
        const { totalLessons, completedLessons } = await this.progress.summary(
          tx,
          userId,
          courseId,
        );
        if (!totalLessons || totalLessons !== completedLessons) {
          throw new ConflictException(
            'Completa todas las lecciones para emitir el certificado',
          );
        }
        const certificate = await tx.certificate.create({
          data: { userId, courseId, certificateCode: randomUUID() },
        });
        await this.audit.record(
          tx,
          userId,
          'certificate.issued',
          'certificate',
          certificate.id,
        );
        await this.notifications.publish(
          tx,
          userId,
          'certificate.issued',
          certificate.id,
        );
        return certificate;
      });
    } catch (error) {
      if (!hasPrismaCode(error, 'P2002')) throw error;
      const existing = await this.prisma.certificate.findUnique({ where });
      if (!existing) throw error;
      return existing;
    }
  }

  async list(userId: string, query: FindCertificatesQueryDto) {
    const where = { userId };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.certificate.findMany({
        where,
        orderBy: { id: 'desc' },
        include: { course: { select: { id: true, title: true } } },
        ...pageOptions(query),
      }),
      this.prisma.certificate.count({ where }),
    ]);
    return paginated(data, total, query);
  }

  async verify(certificateCode: string) {
    const certificate = await this.prisma.certificate.findUnique({
      where: { certificateCode },
      select: {
        certificateCode: true,
        issuedAt: true,
        user: { select: { name: true } },
        course: { select: { title: true } },
      },
    });
    if (!certificate) throw new NotFoundException('Certificado no encontrado');
    return certificate;
  }
}
