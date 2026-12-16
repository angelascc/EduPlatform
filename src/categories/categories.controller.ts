import {
  Body,
  ForbiddenException,
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  ParseIntPipe,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { CategoriesService } from './categories.service';
import { FindCategoriesQueryDto } from './dto/find-categories-query.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { OptionalAuth } from '@thallesp/nestjs-better-auth';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUser as AuthUser } from '../auth/interfaces/current-user.interface';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';

@Controller('categories')
export class CategoriesController {
  constructor(
    private readonly categoriesService: CategoriesService,
  ) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles('admin')
  create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  @Get()
  @OptionalAuth()
  findAll(
    @Query() query: FindCategoriesQueryDto,
    @CurrentUser() user?: AuthUser,
  ) {
    const includeInactive = query.includeInactive === 'true';
    if (includeInactive && !user) {
      throw new UnauthorizedException();
    }
    if (includeInactive && user?.role !== 'admin') {
      throw new ForbiddenException('Only admins can list inactive categories');
    }
    return this.categoriesService.findAll(query, includeInactive);
  }

  @Get(':id')
  @OptionalAuth()
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.categoriesService.findOne(id, user?.role === 'admin');
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles('admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(id, dto);
  }

  @Patch(':id/deactivate')
  @UseGuards(RolesGuard)
  @Roles('admin')
  deactivate(@Param('id', ParseIntPipe) id: number) {
    return this.categoriesService.deactivate(id);
  }

  @Patch(':id/activate')
  @UseGuards(RolesGuard)
  @Roles('admin')
  activate(@Param('id', ParseIntPipe) id: number) {
    return this.categoriesService.activate(id);
  }
}
