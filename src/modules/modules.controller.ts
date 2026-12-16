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

import { ModulesService } from './modules.service';
import { FindModulesQueryDto } from './dto/find-modules-query.dto';
import { CreateModuleDto } from './dto/create-module.dto';
import { UpdateModuleDto } from './dto/update-module.dto';

import { CurrentUser as CurrentUserDecorator } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { CurrentUser } from '../auth/interfaces/current-user.interface';

@Controller()
export class ModulesController {
  constructor(private readonly modulesService: ModulesService) {}

  // List modules in a course
  @Get('courses/:courseId/modules')
  @OptionalAuth()
  findAll(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Query() query: FindModulesQueryDto,
    @CurrentUserDecorator() currentUser: CurrentUser | undefined,
  ) {
    return this.modulesService.findAll(courseId, query, currentUser);
  }

  // Create a module
  @Post('courses/:courseId/modules')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  create(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Body() dto: CreateModuleDto,
    @CurrentUserDecorator() currentUser: CurrentUser,
  ) {
    return this.modulesService.create(courseId, dto, currentUser);
  }

  // Update a module
  @Patch('modules/:id')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateModuleDto,
    @CurrentUserDecorator() currentUser: CurrentUser,
  ) {
    return this.modulesService.update(id, dto, currentUser);
  }

  // Delete a module
  @Delete('modules/:id')
  @UseGuards(RolesGuard)
  @Roles('teacher', 'admin')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserDecorator() currentUser: CurrentUser,
  ) {
    return this.modulesService.remove(id, currentUser);
  }
}