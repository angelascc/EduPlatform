import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUser as AuthUser } from '../auth/interfaces/current-user.interface';
import { FindNotificationsQueryDto } from './dto/find-notifications-query.dto';
import { UpdateNotificationDto } from './dto/update-notification.dto';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Post('admin')
  @UseGuards(RolesGuard)
  @Roles('admin')
  createAdmin(
    @CurrentUser() user: AuthUser,
    @Body() input: UpdateNotificationDto,
  ) {
    return this.notifications.createAdmin(user.id, input);
  }

  @Get('authored')
  @UseGuards(RolesGuard)
  @Roles('teacher')
  @Header('Cache-Control', 'private, no-store')
  authored(
    @CurrentUser() user: AuthUser,
    @Query() query: FindNotificationsQueryDto,
  ) {
    return this.notifications.authored(user.id, query);
  }

  @Get('admin')
  @UseGuards(RolesGuard)
  @Roles('admin')
  listAdmin(@Query() query: FindNotificationsQueryDto) {
    return this.notifications.listAdmin(query);
  }

  @Get('admin/:id')
  @UseGuards(RolesGuard)
  @Roles('admin')
  detailAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.notifications.detailAdmin(id);
  }

  @Patch('admin/:id')
  @UseGuards(RolesGuard)
  @Roles('admin')
  updateAdmin(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() input: UpdateNotificationDto,
  ) {
    return this.notifications.updateAdmin(id, user.id, input);
  }

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: FindNotificationsQueryDto,
  ) {
    return this.notifications.list(user, query);
  }

  @Patch('read-all')
  markAllRead(@CurrentUser() user: AuthUser) {
    return this.notifications.markAllRead(user);
  }

  @Patch(':id/read')
  markRead(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.notifications.markRead(user, id);
  }
}
