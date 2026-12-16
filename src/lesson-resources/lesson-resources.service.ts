import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { pageOptions, paginated } from '../common/pagination';
import type { FindLessonResourcesQueryDto } from './dto/find-lesson-resources-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { AccessService } from '../common/services/access.service';

import { CreateLessonResourceDto } from './dto/create-lesson-resource.dto';
import { UpdateLessonResourceDto } from './dto/update-lesson-resource.dto';

interface CurrentUser {
  id: string;
  role: string;
}

@Injectable()
export class LessonResourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accessService: AccessService,
  ) {}

  async findAll(
    lessonId: number,
    query: FindLessonResourcesQueryDto,
    currentUser?: CurrentUser,
  ) {
    const lesson = await this.findLesson(lessonId);

    await this.validateAccess(lesson.module.courseId, currentUser);

    const where = { lessonId };
    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.lessonResource.findMany({
          where,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          ...pageOptions(query),
        }),
        this.prisma.lessonResource.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return paginated(data, total, query);
  }

  async findOne(id: number, currentUser?: CurrentUser) {
    const resource = await this.prisma.lessonResource.findUnique({
      where: { id },
      include: {
        lesson: {
          select: {
            module: {
              select: {
                courseId: true,
              },
            },
          },
        },
      },
    });

    if (!resource) {
      throw new NotFoundException('Lesson resource not found');
    }

    await this.validateAccess(
      resource.lesson.module.courseId,
      currentUser,
    );

    return resource;
  }

  async create(
    lessonId: number,
    data: CreateLessonResourceDto,
    currentUser: CurrentUser,
  ) {
    const lesson = await this.findLesson(lessonId);

    await this.validateOwnership(
      lesson.module.courseId,
      lesson.module.course.createdBy,
      currentUser,
    );

    return this.prisma.lessonResource.create({
      data: {
        ...data,
        lessonId,
      },
    });
  }

  async update(
    id: number,
    data: UpdateLessonResourceDto,
    currentUser: CurrentUser,
  ) {
    const resource = await this.findResourceForManagement(id);

    await this.validateOwnership(
      resource.lesson.module.courseId,
      resource.lesson.module.course.createdBy,
      currentUser,
    );

    return this.prisma.lessonResource.update({
      where: { id },
      data,
    });
  }

  async remove(id: number, currentUser: CurrentUser) {
    const resource = await this.findResourceForManagement(id);

    await this.validateOwnership(
      resource.lesson.module.courseId,
      resource.lesson.module.course.createdBy,
      currentUser,
    );

    return this.prisma.lessonResource.delete({
      where: { id },
    });
  }

  private async findLesson(lessonId: number) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: {
        id: true,
        module: {
          select: {
            courseId: true,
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

    return lesson;
  }

  private async findResourceForManagement(id: number) {
    const resource = await this.prisma.lessonResource.findUnique({
      where: { id },
      select: {
        id: true,
        lesson: {
          select: {
            module: {
              select: {
                courseId: true,
                course: {
                  select: {
                    createdBy: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!resource) {
      throw new NotFoundException('Lesson resource not found');
    }

    return resource;
  }

  private async validateAccess(
    courseId: number,
    currentUser?: CurrentUser,
  ) {
    const hasAccess = await this.accessService.hasCourseAccess(
      courseId,
      currentUser?.id,
      currentUser?.role,
    );

    if (!hasAccess) {
      throw new ForbiddenException(
        'You do not have access to this course content',
      );
    }
  }

  private async validateOwnership(
    courseId: number,
    createdBy: string,
    currentUser: CurrentUser,
  ) {
    if (
      currentUser.role === 'admin' ||
      (currentUser.role === 'teacher' &&
        createdBy === currentUser.id)
    ) {
      return;
    }

    throw new ForbiddenException(
      'You are not allowed to manage this lesson resource',
    );
  }
}