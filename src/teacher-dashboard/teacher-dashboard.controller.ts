import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUser as AuthUser } from '../auth/interfaces/current-user.interface';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TeacherDashboardService } from './teacher-dashboard.service';

@Controller('teaching/dashboard')
@UseGuards(RolesGuard)
@Roles('teacher')
export class TeacherDashboardController {
  constructor(private readonly dashboard: TeacherDashboardService) {}

  @Get('courses/:id/students')
  @Roles('teacher', 'admin')
  @Header('Cache-Control', 'private, no-store')
  courseStudents(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.dashboard.courseStudents(user, id);
  }

  @Get('courses/:id/certificates')
  @Roles('teacher', 'admin')
  @Header('Cache-Control', 'private, no-store')
  courseCertificates(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: PaginationQueryDto,
  ) {
    return this.dashboard.courseCertificates(user, id, query);
  }

  @Get('certificates')
  @Header('Cache-Control', 'private, no-store')
  certificates(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationQueryDto,
  ) {
    return this.dashboard.certificates(user.id, query);
  }

  @Get('reviews')
  @Header('Cache-Control', 'private, no-store')
  reviews(@CurrentUser() user: AuthUser, @Query() query: PaginationQueryDto) {
    return this.dashboard.reviews(user.id, query);
  }

  @Get('students')
  @Header('Cache-Control', 'private, no-store')
  students(@CurrentUser() user: AuthUser) {
    return this.dashboard.students(user.id);
  }

  @Get()
  @Header('Cache-Control', 'private, no-store')
  overview(@CurrentUser() user: AuthUser) {
    return this.dashboard.overview(user.id);
  }
}
