import {
  Controller,
  Req,
  Res,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';

import { OptionalAuth } from '@thallesp/nestjs-better-auth';
import { TigrisStorage } from '../common/tigris-storage';

import { LessonResourcesService } from './lesson-resources.service';
import { FindLessonResourcesQueryDto } from './dto/find-lesson-resources-query.dto';
import { CreateLessonResourceDto } from './dto/create-lesson-resource.dto';
import { UpdateLessonResourceDto } from './dto/update-lesson-resource.dto';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';

import type { CurrentUser as CurrentUserType } from '../auth/interfaces/current-user.interface';

import type { Request, Response } from 'express';
import { lessonFilePrefix } from './lesson-files';

@Controller()
export class LessonResourcesController {
  constructor(
    private readonly lessonResourcesService: LessonResourcesService,
    private readonly tigris: TigrisStorage,
  ) {}

  @Post('lessons/:lessonId/file')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  uploadFile(
    @Param('lessonId', ParseIntPipe) lessonId: number,
    @Req() request: Request,
    @CurrentUser() user: CurrentUserType,
  ) {
    return this.lessonResourcesService.uploadFile(lessonId, request, user);
  }

  @Post('lessons/:lessonId/video')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  uploadVideo(
    @Param('lessonId', ParseIntPipe) lessonId: number,
    @Req() request: Request,
    @CurrentUser() user: CurrentUserType,
  ) {
    return this.lessonResourcesService.uploadFile(
      lessonId,
      request,
      user,
      true,
    );
  }

  @Get(['lessons/:lessonId/videos/:file', 'lessons/:lessonId/files/:file'])
  async serveFile(
    @Param('lessonId', ParseIntPipe) lessonId: number,
    @Param('file') file: string,
    @CurrentUser() user: CurrentUserType,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const resource = await this.lessonResourcesService.checkFile(
      lessonId,
      file,
      user,
    );
    return this.tigris.serve(
      `${lessonFilePrefix(lessonId)}/${file}`,
      request,
      response,
      resource.type === 'DOCUMENT' || resource.type === 'OTHER'
        ? 'attachment'
        : 'inline',
    );
  }

  @Get('lessons/:lessonId/resources')
  @OptionalAuth()
  findAll(
    @Param('lessonId', ParseIntPipe) lessonId: number,
    @Query() query: FindLessonResourcesQueryDto,
    @CurrentUser() currentUser?: CurrentUserType,
  ) {
    return this.lessonResourcesService.findAll(lessonId, query, currentUser);
  }

  @Get('lesson-resources/:id')
  @OptionalAuth()
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() currentUser?: CurrentUserType,
  ) {
    return this.lessonResourcesService.findOne(id, currentUser);
  }

  @Post('lessons/:lessonId/resources')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  create(
    @Param('lessonId', ParseIntPipe) lessonId: number,
    @Query() data: CreateLessonResourceDto,
    @Req() request: Request,
    @CurrentUser() currentUser: CurrentUserType,
  ) {
    return this.lessonResourcesService.create(
      lessonId,
      data,
      currentUser,
      request,
    );
  }

  @Put('lesson-resources/:id/file')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  replaceFile(
    @Param('id', ParseIntPipe) id: number,
    @Query() data: CreateLessonResourceDto,
    @Req() request: Request,
    @CurrentUser() user: CurrentUserType,
  ) {
    return this.lessonResourcesService.update(id, data, user, request);
  }

  @Patch('lesson-resources/:id')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UpdateLessonResourceDto,
    @CurrentUser() currentUser: CurrentUserType,
  ) {
    return this.lessonResourcesService.update(id, data, currentUser);
  }

  @Delete('lesson-resources/:id')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() currentUser: CurrentUserType,
  ) {
    return this.lessonResourcesService.remove(id, currentUser);
  }
}
