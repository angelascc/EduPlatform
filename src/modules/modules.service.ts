
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { pageOptions, paginated } from '../common/pagination';
import type { FindModulesQueryDto } from './dto/find-modules-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { AccessService } from '../common/services/access.service';
import type { CurrentUser } from '../auth/interfaces/current-user.interface';

interface CreateModuleData {
  title: string;
  position: number;
}

interface UpdateModuleData {
  title?: string;
  position?: number;
}

@Injectable()
export class ModulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accessService: AccessService,
  ) {}

  // List modules in a course
  async findAll(
    courseId: number,
    query: FindModulesQueryDto,
    currentUser?: CurrentUser,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const hasAccess = await this.accessService.hasCourseAccess(
      courseId,
      currentUser?.id,
      currentUser?.role,
    );

    if (!hasAccess) {
      throw new ForbiddenException('You do not have access to this course');
    }

    const where = { courseId };
    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.module.findMany({
          where,
          orderBy: { position: 'asc' },
          ...pageOptions(query),
        }),
        this.prisma.module.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return paginated(data, total, query);
  }

  // Create a module
  async create(
    courseId: number,
    data: CreateModuleData,
    currentUser: CurrentUser,
  ) {
    await this.validateCourseOwnership(courseId, currentUser);

    return this.prisma.module.create({
      data: {
        courseId,
        title: data.title,
        position: data.position,
      },
    });
  }

  // Update a module
  async update(
    id: number,
    data: UpdateModuleData,
    currentUser: CurrentUser,
  ) {
    const module = await this.prisma.module.findUnique({
      where: { id },
      select: {
        id: true,
        courseId: true,
      },
    });

    if (!module) {
      throw new NotFoundException('Module not found');
    }

    await this.validateCourseOwnership(module.courseId, currentUser);

    return this.prisma.module.update({
      where: { id },
      data,
    });
  }

  // Delete a module
  async remove(id: number, currentUser: CurrentUser) {
    const module = await this.prisma.module.findUnique({
      where: { id },
      select: {
        id: true,
        courseId: true,
      },
    });

    if (!module) {
      throw new NotFoundException('Module not found');
    }

    await this.validateCourseOwnership(module.courseId, currentUser);

    return this.prisma.module.delete({
      where: { id },
    });
  }

  // Verify that the user can manage the course
  private async validateCourseOwnership(
    courseId: number,
    currentUser: CurrentUser,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        createdBy: true,
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (
      currentUser.role !== 'admin' &&
      course.createdBy !== currentUser.id
    ) {
      throw new ForbiddenException(
        'You cannot manage modules of this course',
      );
    }
  }
}