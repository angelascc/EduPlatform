import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { pageOptions, paginated } from '../common/pagination';
import type { FindCategoriesQueryDto } from './dto/find-categories-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { visibleCategoryWhere } from './category-visibility';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCategoryDto) {
    const existing = await this.prisma.category.findFirst({
      where: {
        OR: [{ name: dto.name }, { slug: dto.slug }],
      },
    });

    if (existing) {
      throw new ConflictException('Category name or slug already exists');
    }

    if (dto.parentId !== undefined && dto.parentId !== null) {
      const parent = await this.prisma.category.findUnique({
        where: { id: dto.parentId },
      });

      if (!parent) {
        throw new NotFoundException('Parent category not found');
      }

      if (parent.parentId !== null) {
        throw new BadRequestException(
          'A subcategory cannot have child categories',
        );
      }
    }

    return this.prisma.category.create({
      data: dto,
    });
  }

  async findAll(query: FindCategoriesQueryDto, includeInactive = false) {
    const where = includeInactive ? {} : visibleCategoryWhere;
    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.category.findMany({
          where,
          include: {
            parent: true,
            children: {
              where,
              orderBy: { name: 'asc' },
            },
          },
          orderBy: { name: 'asc' },
          ...pageOptions(query),
        }),
        this.prisma.category.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return paginated(data, total, query);
  }

  async findOne(id: number, includeInactive = false) {
    const where = includeInactive ? {} : visibleCategoryWhere;
    const category = await this.prisma.category.findUnique({
      where: { id, ...where },
      include: {
        parent: true,
        children: {
          where,
          orderBy: { name: 'asc' },
        },
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }

  async update(id: number, dto: UpdateCategoryDto) {
    const category = await this.findOne(id, true);

    if (dto.name || dto.slug) {
      const existing = await this.prisma.category.findFirst({
        where: {
          id: { not: id },
          OR: [
            ...(dto.name ? [{ name: dto.name }] : []),
            ...(dto.slug ? [{ slug: dto.slug }] : []),
          ],
        },
      });

      if (existing) {
        throw new ConflictException('Category name or slug already exists');
      }
    }

    if (dto.parentId !== undefined && dto.parentId !== null) {
      if (dto.parentId === id) {
        throw new BadRequestException(
          'A category cannot be its own parent',
        );
      }

      const parent = await this.prisma.category.findUnique({
        where: { id: dto.parentId },
      });

      if (!parent) {
        throw new NotFoundException('Parent category not found');
      }

      if (parent.parentId !== null) {
        throw new BadRequestException(
          'A subcategory cannot have child categories',
        );
      }

      if (category.children.length > 0) {
        throw new BadRequestException(
          'A category with subcategories cannot become a subcategory',
        );
      }
    }

    return this.prisma.category.update({
      where: { id },
      data: dto,
    });
  }

  async deactivate(id: number) {
    await this.findOne(id, true);

    return this.prisma.category.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async activate(id: number) {
    await this.findOne(id, true);

    return this.prisma.category.update({
      where: { id },
      data: { isActive: true },
    });
  }
}
