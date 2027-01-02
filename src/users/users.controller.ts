import {
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  Query,
} from '@nestjs/common';
import { Roles, Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import type { createAuth } from '../auth/auth';
import { FindUsersQueryDto } from './dto/find-users-query.dto';
import { UsersService } from './users.service';
import { avatarImageUrl } from './avatar-files';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @Header('Cache-Control', 'private, no-store')
  getMe(@Session() { user }: UserSession<ReturnType<typeof createAuth>>) {
    const { id, name, email, emailVerified, image, role, createdAt } = user;
    return {
      id,
      name,
      email,
      emailVerified,
      image: avatarImageUrl(image),
      role,
      createdAt,
    };
  }

  @Get()
  @Roles(['admin'])
  @Header('Cache-Control', 'private, no-store')
  list(@Query() query: FindUsersQueryDto) {
    return this.usersService.list(query);
  }

  @Get('admin')
  @Roles(['admin'])
  getAdminArea() {
    return {
      message: 'Welcome to the EduPlatform administration panel',
    };
  }

  @Get(':id')
  @Roles(['admin'])
  @Header('Cache-Control', 'private, no-store')
  async findOne(@Param('id') id: string) {
    const user = await this.usersService.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
