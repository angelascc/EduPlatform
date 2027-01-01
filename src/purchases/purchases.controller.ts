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
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { CurrentUser as AuthUser } from '../auth/interfaces/current-user.interface';
import { CreatePurchaseDto } from './dto/create-purchase.dto';
import { FindPurchasesQueryDto } from './dto/find-purchases-query.dto';
import { PurchasesService } from './purchases.service';

@Controller('purchases')
export class PurchasesController {
  constructor(private readonly purchases: PurchasesService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() data: CreatePurchaseDto) {
    return this.purchases.create(user.id, data);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: FindPurchasesQueryDto) {
    return this.purchases.list(query, user.id);
  }

  @Get('admin')
  @UseGuards(RolesGuard)
  @Roles('admin')
  listAll(@Query() query: FindPurchasesQueryDto) {
    return this.purchases.list(query);
  }

  @Get('admin/:userId')
  @UseGuards(RolesGuard)
  @Roles('admin')
  listForUser(
    @Param('userId') userId: string,
    @Query() query: FindPurchasesQueryDto,
  ) {
    return this.purchases.list(query, userId);
  }

  @Get(':id')
  find(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.purchases.find(id, user.role === 'admin' ? undefined : user.id);
  }

  @Patch(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.purchases.cancel(user.id, id);
  }
}
