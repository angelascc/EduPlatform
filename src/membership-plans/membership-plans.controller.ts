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
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { CurrentUser as AuthUser } from '../auth/interfaces/current-user.interface';
import { FindMembershipPlansQueryDto } from './dto/find-membership-plans-query.dto';
import { CreateMembershipPlanDto } from './dto/create-membership-plan.dto';
import { UpdateMembershipPlanDto } from './dto/update-membership-plan.dto';
import { MembershipPlansService } from './membership-plans.service';

@Controller('membership-plans')
export class MembershipPlansController {
  constructor(private readonly plans: MembershipPlansService) {}

  @Get()
  @AllowAnonymous()
  list(@Query() query: FindMembershipPlansQueryDto) {
    return this.plans.list(query);
  }

  @Get('admin')
  @UseGuards(RolesGuard)
  @Roles('admin')
  listAll(@Query() query: FindMembershipPlansQueryDto) {
    return this.plans.list(query, true);
  }

  @Get(':id')
  @AllowAnonymous()
  find(@Param('id', ParseIntPipe) id: number) {
    return this.plans.find(id);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles('admin')
  create(@CurrentUser() user: AuthUser, @Body() body: CreateMembershipPlanDto) {
    return this.plans.create(user.id, body);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles('admin')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateMembershipPlanDto,
  ) {
    return this.plans.update(user.id, id, body);
  }
}
