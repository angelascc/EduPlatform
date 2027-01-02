import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import { visibleCategoryWhere } from '../categories/category-visibility';
import { pageOptions, paginated } from '../common/pagination';
import type { FindMyCoursesQueryDto } from './dto/find-my-courses-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { Prisma } from '../generated/client';
import { FindCoursesQueryDto } from './dto/find-courses-query.dto';
import { withCourseMediaUrls } from './course-media';

import type { CurrentUser } from '../auth/interfaces/current-user.interface';

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) {}

  // Verify that all categories exist.
  private async validateCategories(categoryIds: number[]) {
    if (categoryIds.length === 0) return;

    const categories = await this.prisma.category.findMany({
      where: {
        id: {
          in: categoryIds,
        },
      },
      select: {
        id: true,
      },
    });

    if (categories.length !== categoryIds.length) {
      throw new BadRequestException(
        'Una o más categorías no existen',
      );
    }
  }

  // Create a course.
  async create(dto: CreateCourseDto, currentUser: CurrentUser) {
    if (!['admin', 'teacher'].includes(currentUser.role)) {
      throw new ForbiddenException(
        'No tienes permisos para crear cursos',
      );
    }

    const categoryIds = dto.categoryIds ?? [];

    await this.validateCategories(categoryIds);

    try {
      return await this.prisma.course.create({
        data: {
          title: dto.title,
          slug: dto.slug,
          description: dto.description,
          price: dto.price,
          createdBy: currentUser.id,
          categories: {
            create: categoryIds.map((categoryId) => ({
              category: {
                connect: {
                  id: categoryId,
                },
              },
            })),
          },
        },
        include: {
          categories: {
            include: {
              category: true,
            },
          },
        },
      });
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Ya existe un curso con ese slug',
        );
      }

      throw error;
    }
  }

  // The public catalog includes all published courses.
  async findAll(query: FindCoursesQueryDto) {
    // Validate the price range.
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new BadRequestException(
        'El precio mínimo no puede ser mayor que el precio máximo',
      );
    }

    const where: Prisma.CourseWhereInput = {
      status: 'PUBLISHED',
    };

    // Search by title using 2 to 100 characters.
    if (query.search !== undefined) {
      const search = query.search.trim();

      if (search.length < 2) {
        throw new BadRequestException(
          'La búsqueda debe contener al menos 2 caracteres',
        );
      }

      where.title = {
        contains: search,
        mode: 'insensitive',
      };
    }

    // Filter by minimum and maximum price.
    if (
      query.minPrice !== undefined ||
      query.maxPrice !== undefined
    ) {
      where.price = {
        ...(query.minPrice !== undefined && {
          gte: query.minPrice,
        }),
        ...(query.maxPrice !== undefined && {
          lte: query.maxPrice,
        }),
      };
    }

    // Filter by parent category.
    if (query.categoryId !== undefined) {
      const category = await this.prisma.category.findUnique({
        where: { id: query.categoryId, ...visibleCategoryWhere },
        select: {
          id: true,
          parentId: true,
          children: {
            where: visibleCategoryWhere,
            select: { id: true },
          },
        },
      });

      if (!category) {
        throw new NotFoundException('Categoría no encontrada');
      }

      if (category.parentId !== null) {
        throw new BadRequestException(
          'categoryId debe corresponder a una categoría principal',
        );
      }

      // Filter by a specific subcategory.
      if (query.subcategoryId !== undefined) {
        const subcategory = await this.prisma.category.findUnique({
          where: { id: query.subcategoryId, ...visibleCategoryWhere },
          select: {
            id: true,
            parentId: true,
          },
        });

        if (!subcategory) {
          throw new NotFoundException('Subcategoría no encontrada');
        }

        if (subcategory.parentId !== category.id) {
          throw new BadRequestException(
            'La subcategoría no pertenece a esta categoría',
          );
        }

        where.categories = {
          some: {
            categoryId: subcategory.id,
          },
        };
      } else {
        const categoryIds = [
          category.id,
          ...category.children.map((child) => child.id),
        ];

        where.categories = {
          some: {
            categoryId: {
              in: categoryIds,
            },
          },
        };
      }
    } else if (query.subcategoryId !== undefined) {
      const subcategory = await this.prisma.category.findUnique({
        where: { id: query.subcategoryId, ...visibleCategoryWhere },
        select: {
          id: true,
          parentId: true,
        },
      });

      if (!subcategory) {
        throw new NotFoundException('Subcategoría no encontrada');
      }

      if (subcategory.parentId === null) {
        throw new BadRequestException(
          'subcategoryId debe corresponder a una subcategoría',
        );
      }

      where.categories = {
        some: {
          categoryId: subcategory.id,
        },
      };
    }

    // Filter by average rating.
    if (query.minRating !== undefined) {
      const ratedCourses = await this.prisma.review.groupBy({
        by: ['courseId'],
        having: {
          rating: {
            _avg: {
              gte: query.minRating,
            },
          },
        },
      });

      const courseIds = ratedCourses.map(
        (review) => review.courseId,
      );

      where.id = {
        in: courseIds,
      };
    }

    // Sort the results with a unique tie-breaker for pagination.
    const orderBy: Prisma.CourseOrderByWithRelationInput =
      query.sortBy === 'oldest'
        ? { createdAt: 'asc' }
        : query.sortBy === 'price_asc'
          ? { price: 'asc' }
          : query.sortBy === 'price_desc'
            ? { price: 'desc' }
            : { createdAt: 'desc' };

    const [courses, total] = await this.prisma.$transaction([
      this.prisma.course.findMany({
        where,
        include: {
          categories: {
            where: { category: visibleCategoryWhere },
            include: {
              category: true,
            },
          },
        },
        orderBy: [orderBy, { id: 'asc' }],
        ...pageOptions(query),
      }),
      this.prisma.course.count({ where }),
    ]);

    return paginated(courses.map(withCourseMediaUrls), total, query);
  }

  // Courses created by the authenticated user.
  async findMyCourses(query: FindMyCoursesQueryDto, currentUser: CurrentUser) {
    const where = {
      createdBy: currentUser.role === 'admin' ? query.createdBy : currentUser.id,
    };

    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.course.findMany({
          where,
          include: {
            categories: {
              include: {
                category: true,
              },
            },
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          ...pageOptions(query),
        }),
        this.prisma.course.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return paginated(data.map(withCourseMediaUrls), total, query);
  }

  findBySlug(slug: string) {
    return this.details({ slug, status: 'PUBLISHED' });
  }

  management(id: number, currentUser: CurrentUser) {
    if (!['admin', 'teacher'].includes(currentUser.role)) {
      throw new ForbiddenException('No tienes permisos para gestionar cursos');
    }
    const where = currentUser.role === 'admin' ? { id } : { id, createdBy: currentUser.id };
    return this.details(where, currentUser);
  }

  findOne(id: number, currentUser?: CurrentUser) {
    return this.details({ id }, currentUser);
  }

  private async details(where: Prisma.CourseWhereUniqueInput, currentUser?: CurrentUser) {
    const visibleCategories: Prisma.CourseCategoryWhereInput[] = [
      { category: visibleCategoryWhere },
    ];
    if (currentUser?.role === 'teacher') {
      visibleCategories.push({ course: { createdBy: currentUser.id } });
    }

    const course = await this.prisma.course.findUnique({
      where,
      include: {
        categories: {
          where: currentUser?.role === 'admin' ? undefined : { OR: visibleCategories },
          include: {
            category: true,
          },
        },
        creator: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Curso no encontrado');
    }

    // Admins can view any course.
    if (currentUser?.role === 'admin') {
      return withCourseMediaUrls(course);
    }

    // Teachers can view their own courses,
    // including drafts.
    if (
      currentUser?.role === 'teacher' &&
      course.createdBy === currentUser.id
    ) {
      return withCourseMediaUrls(course);
    }

    // Guests, users, and teachers can view the details
    // of any published course.
    if (course.status !== 'PUBLISHED') {
      throw new NotFoundException('Curso no encontrado');
    }

    return withCourseMediaUrls(course);
  }

  async editableCourse(id: number, currentUser: CurrentUser) {
    if (!['admin', 'teacher'].includes(currentUser.role)) {
      throw new ForbiddenException(
        'No tienes permisos para modificar cursos',
      );
    }

    const course = await this.prisma.course.findUnique({
      where: {
        id,
      },
    });

    if (!course) {
      throw new NotFoundException('Curso no encontrado');
    }

    // Teachers can only edit their own courses.
    if (
      currentUser.role === 'teacher' &&
      course.createdBy !== currentUser.id
    ) {
      throw new ForbiddenException(
        'No puedes modificar cursos de otros profesores',
      );
    }

    return course;
  }

  // Update a course.
  async update(
    id: number,
    dto: UpdateCourseDto,
    currentUser: CurrentUser,
  ) {
    await this.editableCourse(id, currentUser);

    if (dto.categoryIds !== undefined) {
      await this.validateCategories(dto.categoryIds);
    }

    const { categoryIds, ...courseData } = dto;

    try {
      const course = await this.prisma.course.update({
        where: {
          id,
        },
        data: {
          ...courseData,
          ...(categoryIds !== undefined && {
            categories: {
              deleteMany: {},
              create: categoryIds.map((categoryId) => ({
                category: {
                  connect: {
                    id: categoryId,
                  },
                },
              })),
            },
          }),
        },
        include: {
          categories: {
            include: {
              category: true,
            },
          },
        },
      });
      return withCourseMediaUrls(course);
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Ya existe un curso con ese slug',
        );
      }

      throw error;
    }
  }
}
