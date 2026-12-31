import { Controller, Get, Header, UseGuards } from '@nestjs/common';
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

  @Get()
  @Header('Cache-Control', 'private, no-store')
  overview(@CurrentUser() user: AuthUser) {
    return this.dashboard.overview(user.id);
  }
}
