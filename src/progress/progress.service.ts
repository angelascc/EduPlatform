import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { pageOptions, paginated } from '../common/pagination';
import type { FindProgressQueryDto } from './dto/find-progress-query.dto';
import { serializable } from '../common/serializable';
import { AccessService } from '../common/services/access.service';
import type { Prisma } from '../generated/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async summary(
    tx: Prisma.TransactionClient,
    userId: string,
    courseId: number,
  ) {
    const lesson = { module: { courseId } };
    const totalLessons = await tx.lesson.count({ where: lesson });
    const completedLessons = await tx.lessonProgress.count({
      where: { userId, completed: true, lesson },
    });
    return {
      courseId,
      totalLessons,
      completedLessons,
      percentage: totalLessons
        ? Math.floor((completedLessons * 100) / totalLessons)
        : 0,
    };
  }

  async requireAccess(
    tx: Prisma.TransactionClient,
    userId: string,
    courseId: number,
  ) {
    const course = await tx.course.findUnique({
      where: { id: courseId },
      select: { id: true },
    });
    if (!course) throw new NotFoundException('Curso no encontrado');
    if (!(await this.access.hasCourseAccess(courseId, userId, undefined, tx))) {
      throw new ForbiddenException('Necesitas acceso al curso');
    }
  }

  course(userId: string, courseId: number, query: FindProgressQueryDto) {
    return this.prisma.$transaction(
      async (tx) => {
        await this.requireAccess(tx, userId, courseId);
        const summary = await this.summary(tx, userId, courseId);
        const lessons = await tx.lesson.findMany({
          where: { module: { courseId } },
          select: {
            id: true,
            moduleId: true,
            title: true,
            progress: {
              where: { userId },
              select: { completed: true, completedAt: true },
            },
          },
          orderBy: [
            { module: { position: 'asc' } },
            { position: 'asc' },
            { id: 'asc' },
          ],
          ...pageOptions(query),
        });
        const lessonProgress = lessons.map(
          ({ progress: [progress], ...lesson }) => ({
            ...lesson,
            completed: progress?.completed ?? false,
            completedAt: progress?.completedAt ?? null,
          }),
        );
        return {
          ...summary,
          ...paginated(lessonProgress, summary.totalLessons, query),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  setLesson(userId: string, lessonId: number, completed: boolean) {
    return serializable(this.prisma, async (tx) => {
      const lesson = await tx.lesson.findUnique({
        where: { id: lessonId },
        select: { module: { select: { courseId: true } } },
      });
      if (!lesson) throw new NotFoundException('Lección no encontrada');
      await this.requireAccess(tx, userId, lesson.module.courseId);

      const where = { userId_lessonId: { userId, lessonId } };
      const existing = await tx.lessonProgress.findUnique({ where });
      if (existing?.completed === completed) return existing;
      const completedAt = completed ? new Date() : null;
      return tx.lessonProgress.upsert({
        where,
        create: { userId, lessonId, completed, completedAt },
        update: { completed, completedAt },
      });
    });
  }
}
