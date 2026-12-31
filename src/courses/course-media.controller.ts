import {
  Controller,
  Param,
  ParseIntPipe,
  ParseEnumPipe,
  UseGuards,
  Put,
  Get,
  Delete,
  Req,
  Res,
  NotFoundException,
} from '@nestjs/common';
import { OptionalAuth } from '@thallesp/nestjs-better-auth';
import { resolve } from 'node:path';
import { unlink } from 'node:fs/promises';
import type { Request, Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUser as User } from '../auth/interfaces/current-user.interface';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { writeUpload, validFileName } from '../common/upload-files';
import { CoursesService } from './courses.service';

enum MediaKind {
  Image = 'image',
  Video = 'video',
}
const directory = resolve(process.env.COURSE_MEDIA_DIR || 'uploads/courses');
function mediaUrl(id: number, kind: MediaKind, name: string) {
  const origin =
    process.env.API_PUBLIC_URL ||
    process.env.BETTER_AUTH_URL ||
    'http://localhost:3000';
  return new URL('/api/courses/' + id + '/media/' + kind + '/' + name, origin)
    .href;
}

@Controller('courses/:id/media/:kind')
export class CourseMediaController {
  constructor(
    private readonly courses: CoursesService,
    private readonly prisma: PrismaService,
  ) {}

  @Get(':name')
  @OptionalAuth()
  async read(
    @Param('id', ParseIntPipe) id: number,
    @Param('kind', new ParseEnumPipe(MediaKind)) kind: MediaKind,
    @Param('name') name: string,
    @CurrentUser() user: User | undefined,
    @Res() response: Response,
  ) {
    if (!validFileName(name)) throw new NotFoundException();
    const course = await this.courses.findOne(id, user);
    if (
      course[kind === 'image' ? 'imageUrl' : 'videoUrl'] !==
      mediaUrl(id, kind, name)
    )
      throw new NotFoundException();
    response.set({
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.sendFile(id + '/' + name, { root: directory });
  }

  @Put()
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  upload(
    @Param('id', ParseIntPipe) id: number,
    @Param('kind', new ParseEnumPipe(MediaKind)) kind: MediaKind,
    @CurrentUser() user: User,
    @Req() request: Request,
  ) {
    return this.replace(id, kind, user, request);
  }

  @Delete()
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Param('kind', new ParseEnumPipe(MediaKind)) kind: MediaKind,
    @CurrentUser() user: User,
  ) {
    return this.replace(id, kind, user);
  }

  private async replace(
    id: number,
    kind: MediaKind,
    user: User,
    request?: Request,
  ) {
    const course = await this.courses.editableCourse(id, user);
    const field = kind === 'image' ? 'imageUrl' : 'videoUrl';
    const previous = course[field];
    const dir = resolve(directory, String(id));
    const file = request ? await writeUpload(request, dir, kind) : null;
    try {
      const saved = await this.prisma.course.update({
        where: { id, [field]: previous },
        data: { [field]: file ? mediaUrl(id, kind, file.name) : null },
        select: { imageUrl: true, videoUrl: true, updatedAt: true },
      });
      const oldName = previous?.split('/').pop();
      if (
        oldName &&
        validFileName(oldName) &&
        previous === mediaUrl(id, kind, oldName)
      ) {
        await unlink(resolve(dir, oldName)).catch(() => undefined);
      }
      return saved;
    } catch (error) {
      if (file) await unlink(resolve(dir, file.name)).catch(() => undefined);
      throw error;
    }
  }
}
