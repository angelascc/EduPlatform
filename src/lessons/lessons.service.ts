import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { pageOptions, paginated } from '../common/pagination';
import type { FindLessonsQueryDto } from './dto/find-lessons-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { AccessService } from '../common/services/access.service';
import { withLessonFileUrl } from '../lesson-resources/lesson-files';
import type { CurrentUser } from '../auth/interfaces/current-user.interface';

interface CreateLessonData {
  title: string;
  description?: string | null;
  position: number;
}

interface UpdateLessonData {
  title?: string;
  description?: string | null;
  position?: number;
}

@Injectable()
export class LessonsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accessService: AccessService,
  ) {}

  // List lessons in a module
  async findAll(
    moduleId: number,
    query: FindLessonsQueryDto,
    currentUser?: CurrentUser,
  ) {
    const module = await this.prisma.module.findUnique({
      where: { id: moduleId },
      select: {
        id: true,
        courseId: true,
      },
    });

    if (!module) {
      throw new NotFoundException('Module not found');
    }

    const hasAccess = await this.accessService.hasCourseAccess(
      module.courseId,
      currentUser?.id,
      currentUser?.role,
    );

    if (!hasAccess) {
      throw new ForbiddenException('You do not have access to this course');
    }

    const where = { moduleId };
    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.lesson.findMany({
          where,
          orderBy: { position: 'asc' },
          ...pageOptions(query),
        }),
        this.prisma.lesson.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return paginated(data, total, query);
  }

  // Get lesson details
  async findOne(id: number, currentUser?: CurrentUser) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: {
        resources: { where: { isPrimary: true }, take: 1 },
        module: {
          select: {
            courseId: true,
          },
        },
      },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    const hasAccess = await this.accessService.hasCourseAccess(
      lesson.module.courseId,
      currentUser?.id,
      currentUser?.role,
    );

    if (!hasAccess) {
      throw new ForbiddenException(
        'You do not have access to this lesson',
      );
    }

    const { resources, ...detail } = lesson;
    return { ...detail, file: resources[0] ? withLessonFileUrl(resources[0]) : null };
  }

  // Create a lesson
  async create(
    moduleId: number,
    data: CreateLessonData,
    currentUser: CurrentUser,
  ) {
    const module = await this.prisma.module.findUnique({
      where: { id: moduleId },
      select: {
        id: true,
        course: {
          select: {
            createdBy: true,
          },
        },
      },
    });

    if (!module) {
      throw new NotFoundException('Module not found');
    }

    this.validateOwnership(module.course.createdBy, currentUser);

    return this.prisma.lesson.create({
      data: {
        moduleId,
        title: data.title,
        description: data.description,
        position: data.position,
      },
    });
  }

  // Update a lesson
  async update(
    id: number,
    data: UpdateLessonData,
    currentUser: CurrentUser,
  ) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      select: {
        id: true,
        module: {
          select: {
            course: {
              select: {
                createdBy: true,
              },
            },
          },
        },
      },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    this.validateOwnership(
      lesson.module.course.createdBy,
      currentUser,
    );

    return this.prisma.lesson.update({
      where: { id },
      data,
    });
  }

  // Delete a lesson
  async remove(id: number, currentUser: CurrentUser) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      select: {
        id: true,
        module: {
          select: {
            course: {
              select: {
                createdBy: true,
              },
            },
          },
        },
      },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    this.validateOwnership(
      lesson.module.course.createdBy,
      currentUser,
    );

    return this.prisma.lesson.delete({
      where: { id },
    });
  }

  private validateOwnership(
    createdBy: string,
    currentUser: CurrentUser,
  ) {
    if (
      currentUser.role !== 'admin' &&
      createdBy !== currentUser.id
    ) {
      throw new ForbiddenException(
        'You cannot manage lessons of this course',
      );
    }
  }
}
