import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  avatarFile,
  reviewAvatarUrl,
  avatarDirectory,
} from '../users/avatar-files';
import { AuditService } from '../audit/audit.service';
import type { CurrentUser } from '../auth/interfaces/current-user.interface';
import { pageOptions, paginated } from '../common/pagination';
import type { FindReviewsQueryDto } from './dto/find-reviews-query.dto';
import { serializable } from '../common/serializable';
import { AccessService } from '../common/services/access.service';
import type { Prisma } from '../generated/client';
import { ProgressService } from '../progress/progress.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly progress: ProgressService,
  ) {}

  list(courseId: number, query: FindReviewsQueryDto) {
    return this.prisma.$transaction(
      async (tx) => {
        await this.requirePublished(tx, courseId);
        const where = { courseId };
        const data = await tx.review.findMany({
          where,
          select: {
            id: true,
            rating: true,
            comment: true,
            createdAt: true,
            updatedAt: true,
            user: { select: { name: true, image: true } },
          },
          orderBy: { id: 'desc' },
          ...pageOptions(query),
        });
        const stats = await tx.review.aggregate({
          where,
          _count: { _all: true },
          _avg: { rating: true },
        });
        return {
          ...paginated(
            data.map(({ user, ...review }) => ({
              ...review,
              user: {
                name: user.name,
                image: reviewAvatarUrl(review.id, user.image),
              },
            })),
            stats._count._all,
            query,
          ),
          averageRating: stats._avg.rating,
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async avatar(id: number) {
    const review = await this.prisma.review.findFirst({
      where: { id, course: { status: 'PUBLISHED' } },
      select: { userId: true, user: { select: { image: true } } },
    });
    const file = avatarFile(review?.user.image ?? null);
    if (!review || !file) throw new NotFoundException('Foto no disponible');
    return { file, root: avatarDirectory(review.userId) };
  }

  private async completedCourse(
    tx: Prisma.TransactionClient,
    userId: string,
    courseId: number,
  ) {
    const course = await this.requirePublished(tx, courseId);
    if (
      course.createdBy === userId ||
      !(await this.access.hasCourseAccess(courseId, userId, undefined, tx))
    ) {
      throw new ForbiddenException(
        'Solo los estudiantes con acceso pueden valorar el curso',
      );
    }
    const { totalLessons, completedLessons } = await this.progress.summary(
      tx,
      userId,
      courseId,
    );
    return totalLessons > 0 && completedLessons === totalLessons;
  }

  mine(userId: string, courseId: number) {
    return this.prisma.$transaction(
      async (tx) => {
        const completed = await this.completedCourse(tx, userId, courseId);
        if (!completed) return { completed, review: null };
        const review = await tx.review.findUnique({
          where: { userId_courseId: { userId, courseId } },
          select: { rating: true, comment: true },
        });
        return { completed, review };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  save(
    userId: string,
    courseId: number,
    rating: number,
    comment?: string | null,
  ) {
    return serializable(this.prisma, async (tx) => {
      if (!(await this.completedCourse(tx, userId, courseId))) {
        throw new ConflictException(
          'Completa todas las lecciones para valorar el curso',
        );
      }
      const where = { userId_courseId: { userId, courseId } };
      const review = await tx.review.upsert({
        where,
        create: { userId, courseId, rating, comment },
        update: { rating, comment },
      });
      await this.audit.record(tx, userId, 'review.saved', 'review', review.id);
      return review;
    });
  }

  remove(user: CurrentUser, id: number) {
    return serializable(this.prisma, async (tx) => {
      const where = user.role === 'admin' ? { id } : { id, userId: user.id };
      const { count } = await tx.review.deleteMany({ where });
      if (!count) throw new NotFoundException('Valoración no encontrada');
      await this.audit.record(tx, user.id, 'review.deleted', 'review', id);
    });
  }

  private async requirePublished(tx: Prisma.TransactionClient, id: number) {
    const course = await tx.course.findFirst({
      where: { id, status: 'PUBLISHED' },
      select: { createdBy: true },
    });
    if (!course) throw new NotFoundException('Curso no encontrado');
    return course;
  }
}
