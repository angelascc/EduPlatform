import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { CurrentUser as AuthUser } from '../auth/interfaces/current-user.interface';
import { FindSubscriptionsQueryDto } from './dto/find-subscriptions-query.dto';
import { SubscriptionsService } from './subscriptions.service';

@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: FindSubscriptionsQueryDto,
  ) {
    return this.subscriptions.list(query, user.id);
  }

  @Get('admin')
  @UseGuards(RolesGuard)
  @Roles('admin')
  listAll(@Query() query: FindSubscriptionsQueryDto) {
    return this.subscriptions.list(query);
  }

  @Get('admin/:userId')
  @UseGuards(RolesGuard)
  @Roles('admin')
  listForUser(
    @Param('userId') userId: string,
    @Query() query: FindSubscriptionsQueryDto,
  ) {
    return this.subscriptions.list(query, userId);
  }

  @Get(':id')
  find(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.subscriptions.find(
      id,
      user.role === 'admin' ? undefined : user.id,
    );
  }

  @Patch(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.subscriptions.cancel(user.id, id);
  }
}
