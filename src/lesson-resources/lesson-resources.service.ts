import type { Request } from 'express';
import { TigrisStorage } from '../common/tigris-storage';
import {
  discardFile,
  lessonFileName,
  lessonFilePath,
  lessonFilePrefix,
  withLessonFileUrl,
} from './lesson-files';
import { validFileName, writeUpload } from '../common/upload-files';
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
    private readonly tigris: TigrisStorage,
  ) {}

  async uploadFile(
    lessonId: number,
    request: Request,
    user: CurrentUser,
    videoOnly = false,
  ) {
    const lesson = await this.findLesson(lessonId);
    await this.validateOwnership(
      lesson.module.courseId,
      lesson.module.course.createdBy,
      user,
    );
    const current = await this.prisma.lessonResource.findFirst({
      where: { lessonId, isPrimary: true },
    });
    return this.saveFile(
      lessonId,
      request,
      current ? {} : { name: lesson.title, downloadable: false },
      current,
      videoOnly ? 'video' : 'main',
    );
  }

  private async saveFile(
    lessonId: number,
    request: Request,
    data: UpdateLessonResourceDto,
    current?: { id: number; url: string } | null,
    mode: 'video' | 'main' | 'resource' = 'resource',
  ) {
    const file = await writeUpload(
      request,
      this.tigris,
      lessonFilePrefix(lessonId),
      mode,
    );
    const attachment = { url: file.name, type: file.type };
    const primary = mode !== 'resource' ? { isPrimary: true } : {};
    try {
      if (current) {
        const saved = await this.prisma.lessonResource.update({
          where: {
            id: current.id,
            url: current.url,
            isPrimary: mode !== 'resource',
          },
          data: { ...data, ...attachment, ...primary },
        });
        await discardFile(this.tigris, lessonId, current.url);
        return withLessonFileUrl(saved);
      }
      const saved = await this.prisma.lessonResource.create({
        data: {
          lessonId,
          name: data.name!,
          downloadable: data.downloadable ?? false,
          ...attachment,
          ...primary,
        },
      });
      return withLessonFileUrl(saved);
    } catch (error) {
      await this.tigris.remove(file.key).catch(() => undefined);
      throw error;
    }
  }

  async checkFile(lessonId: number, file: string, user: CurrentUser) {
    if (!validFileName(file)) throw new NotFoundException();
    const lesson = await this.findLesson(lessonId);
    await this.validateAccess(lesson.module.courseId, user);
    const resource = await this.prisma.lessonResource.findFirst({
      where: {
        lessonId,
        OR: [
          { url: file },
          { url: { endsWith: lessonFilePath(lessonId, file) } },
        ],
      },
    });
    if (!resource || lessonFileName(lessonId, resource.url) !== file)
      throw new NotFoundException();
    return resource;
  }

  async findAll(
    lessonId: number,
    query: FindLessonResourcesQueryDto,
    currentUser?: CurrentUser,
  ) {
    const lesson = await this.findLesson(lessonId);

    await this.validateAccess(lesson.module.courseId, currentUser);

    const where = { lessonId, isPrimary: false };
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
    return paginated(data.map(withLessonFileUrl), total, query);
  }

  async findOne(id: number, currentUser?: CurrentUser) {
    const resource = await this.prisma.lessonResource.findUnique({
      where: { id, isPrimary: false },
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

    await this.validateAccess(resource.lesson.module.courseId, currentUser);

    return withLessonFileUrl(resource);
  }

  async create(
    lessonId: number,
    data: CreateLessonResourceDto,
    currentUser: CurrentUser,
    request: Request,
  ) {
    const lesson = await this.findLesson(lessonId);

    await this.validateOwnership(
      lesson.module.courseId,
      lesson.module.course.createdBy,
      currentUser,
    );

    return this.saveFile(lessonId, request, data);
  }

  async update(
    id: number,
    data: UpdateLessonResourceDto,
    currentUser: CurrentUser,
    request?: Request,
  ) {
    const resource = await this.findResourceForManagement(id);

    await this.validateOwnership(
      resource.lesson.module.courseId,
      resource.lesson.module.course.createdBy,
      currentUser,
    );

    if (request)
      return this.saveFile(resource.lessonId, request, data, resource);
    const updated = await this.prisma.lessonResource.update({
      where: { id, isPrimary: false },
      data,
    });
    return withLessonFileUrl(updated);
  }

  async remove(id: number, currentUser: CurrentUser) {
    const resource = await this.findResourceForManagement(id);

    await this.validateOwnership(
      resource.lesson.module.courseId,
      resource.lesson.module.course.createdBy,
      currentUser,
    );

    const deleted = await this.prisma.lessonResource.delete({
      where: { id, isPrimary: false },
    });
    await discardFile(this.tigris, deleted.lessonId, deleted.url);
    return withLessonFileUrl(deleted);
  }

  private async findLesson(lessonId: number) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: {
        title: true,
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
      where: { id, isPrimary: false },
      select: {
        id: true,
        lessonId: true,
        url: true,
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

  private async validateAccess(courseId: number, currentUser?: CurrentUser) {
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
      (currentUser.role === 'teacher' && createdBy === currentUser.id)
    ) {
      return;
    }

    throw new ForbiddenException(
      'You are not allowed to manage this lesson resource',
    );
  }
}
