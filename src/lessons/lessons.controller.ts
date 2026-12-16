import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { OptionalAuth } from '@thallesp/nestjs-better-auth';

import { LessonsService } from './lessons.service';
import { FindLessonsQueryDto } from './dto/find-lessons-query.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';

import { CurrentUser as CurrentUserDecorator } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { CurrentUser } from '../auth/interfaces/current-user.interface';

@Controller()
export class LessonsController {
  constructor(private readonly lessonsService: LessonsService) {}

  // List lessons in a module
  @Get('modules/:moduleId/lessons')
  @OptionalAuth()
  findAll(
    @Param('moduleId', ParseIntPipe) moduleId: number,
    @Query() query: FindLessonsQueryDto,
    @CurrentUserDecorator() currentUser: CurrentUser | undefined,
  ) {
    return this.lessonsService.findAll(moduleId, query, currentUser);
  }

  // Get lesson details
  @Get('lessons/:id')
  @OptionalAuth()
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserDecorator() currentUser: CurrentUser | undefined,
  ) {
    return this.lessonsService.findOne(id, currentUser);
  }

  // Create a lesson
  @Post('modules/:moduleId/lessons')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  create(
    @Param('moduleId', ParseIntPipe) moduleId: number,
    @Body() dto: CreateLessonDto,
    @CurrentUserDecorator() currentUser: CurrentUser,
  ) {
    return this.lessonsService.create(moduleId, dto, currentUser);
  }

  // Update a lesson
  @Patch('lessons/:id')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLessonDto,
    @CurrentUserDecorator() currentUser: CurrentUser,
  ) {
    return this.lessonsService.update(id, dto, currentUser);
  }

  // Delete a lesson
  @Delete('lessons/:id')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserDecorator() currentUser: CurrentUser,
  ) {
    return this.lessonsService.remove(id, currentUser);
  }
}