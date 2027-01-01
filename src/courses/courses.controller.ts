
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { OptionalAuth } from '@thallesp/nestjs-better-auth';

import { CoursesService } from './courses.service';
import { FindMyCoursesQueryDto } from './dto/find-my-courses-query.dto';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { FindCoursesQueryDto } from './dto/find-courses-query.dto';

import { CurrentUser as CurrentUserDecorator } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { CurrentUser } from '../auth/interfaces/current-user.interface';

@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  // Create a course
  @Post()
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  create(
    @Body() dto: CreateCourseDto,
    @CurrentUserDecorator() currentUser: CurrentUser,
  ) {
    return this.coursesService.create(dto, currentUser);
  }

  // Public catalog with filters and pagination
  @Get()
  @OptionalAuth()
  findAll(@Query() query: FindCoursesQueryDto) {
    return this.coursesService.findAll(query);
  }

  // Courses created by the authenticated user
  @Get('my-courses')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  findMyCourses(
    @Query() query: FindMyCoursesQueryDto,
    @CurrentUserDecorator() currentUser: CurrentUser,
  ) {
    return this.coursesService.findMyCourses(query, currentUser);
  }

  @Get('slug/:slug')
  @OptionalAuth()
  findBySlug(@Param('slug') slug: string) {
    return this.coursesService.findBySlug(slug);
  }

  @Get(':id/management')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  management(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserDecorator() currentUser: CurrentUser,
  ) {
    return this.coursesService.management(id, currentUser);
  }

  // Get course details
  @Get(':id')
  @OptionalAuth()
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserDecorator() currentUser: CurrentUser | undefined,
  ) {
    return this.coursesService.findOne(id, currentUser);
  }

  // Edit a course
  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCourseDto,
    @CurrentUserDecorator() currentUser: CurrentUser,
  ) {
    return this.coursesService.update(id, dto, currentUser);
  }
}