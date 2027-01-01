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
import { AdminPaymentsQueryDto } from './dto/admin-payments-query.dto';
import { FindPaymentsQueryDto } from './dto/find-payments-query.dto';
import { ConfirmPaymentDto } from './dto/confirm-payment.dto';
import { CreateReceiptDto } from './dto/create-receipt.dto';
import { PaymentsService } from './payments.service';

@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get('admin/payments')
  @UseGuards(RolesGuard)
  @Roles('admin')
  listAdmin(@Query() query: AdminPaymentsQueryDto) {
    return this.payments.listAdmin(query);
  }

  @Get('admin/payments/:id')
  @UseGuards(RolesGuard)
  @Roles('admin')
  detailAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.payments.detailAdmin(id);
  }

  @Get('purchases/:id/payments')
  list(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: FindPaymentsQueryDto,
  ) {
    return this.payments.list(
      id,
      query,
      user.role === 'admin' ? undefined : user.id,
    );
  }

  @Post('purchases/:id/payments/confirm')
  @UseGuards(RolesGuard)
  @Roles('admin')
  confirm(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ConfirmPaymentDto,
  ) {
    return this.payments.confirm(user.id, id, dto);
  }

  @Patch('payments/:id/refund')
  @UseGuards(RolesGuard)
  @Roles('admin')
  refund(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.payments.refund(user.id, id);
  }

  @Post('payments/:id/receipts')
  @UseGuards(RolesGuard)
  @Roles('admin')
  addReceipt(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateReceiptDto,
  ) {
    return this.payments.addReceipt(user.id, id, dto);
  }
}
