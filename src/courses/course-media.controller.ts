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
import { TigrisStorage } from '../common/tigris-storage';
import type { Request, Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUser as User } from '../auth/interfaces/current-user.interface';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { writeUpload } from '../common/upload-files';
import { CoursesService } from './courses.service';
import { courseMediaFilename, withCourseMediaUrls } from './course-media';

enum MediaKind {
  Image = 'image',
  Video = 'video',
}
@Controller('courses/:id/media/:kind')
export class CourseMediaController {
  constructor(
    private readonly courses: CoursesService,
    private readonly prisma: PrismaService,
    private readonly tigris: TigrisStorage,
  ) {}

  @Get(':name')
  @OptionalAuth()
  async read(
    @Param('id', ParseIntPipe) id: number,
    @Param('kind', new ParseEnumPipe(MediaKind)) kind: MediaKind,
    @Param('name') name: string,
    @CurrentUser() user: User | undefined,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const course = await this.courses.findOne(id, user);
    const reference =
      kind === MediaKind.Image ? course.imageUrl : course.videoUrl;
    if (courseMediaFilename(id, kind, reference) !== name)
      throw new NotFoundException();
    return this.tigris.serve(`courses/${id}/${name}`, request, response);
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
    const prefix = `courses/${id}`;
    const file = request
      ? await writeUpload(request, this.tigris, prefix, kind)
      : null;
    try {
      const saved = await this.prisma.course.update({
        where: { id, [field]: previous },
        data: { [field]: file?.name ?? null },
        select: { id: true, imageUrl: true, videoUrl: true, updatedAt: true },
      });
      const oldName = courseMediaFilename(id, kind, previous);
      if (oldName) {
        await this.tigris.remove(`${prefix}/${oldName}`).catch(() => undefined);
      }
      const { imageUrl, videoUrl, updatedAt } = withCourseMediaUrls(saved);
      return { imageUrl, videoUrl, updatedAt };
    } catch (error) {
      if (file) await this.tigris.remove(file.key).catch(() => undefined);
      throw error;
    }
  }
}
