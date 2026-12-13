import {
  Controller,
  Get,
  Param,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';

import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
  ) {}

  @Get('admin')
  async getAdminArea(
    @Session() session: UserSession,
  ) {
    const role = session.user.role;
    debugger;
    const roles = (Array.isArray(role) ? role : (role ?? '').split(','))
      .map((item) => item.trim());

    if (!roles.includes('ADMIN')) {
      throw new ForbiddenException(
        'You do not have permission to access this resource',
      );
    }

    return {
      message: 'Welcome to the EduPlatform administration panel',
    };
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @Session() session: UserSession,
  ) {
    const role = session.user.role;
    const roles = (Array.isArray(role) ? role : (role ?? '').split(','))
      .map((item) => item.trim());

    if (!roles.includes('ADMIN')) {
      throw new ForbiddenException(
        'You do not have permission to access this resource',
      );
    }

    const user = await this.usersService.findById(id);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }
}