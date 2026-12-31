import { ProfileController } from './profile.controller';
import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';

@Module({
  controllers: [UsersController, ProfileController],
  providers: [UsersService],
})
export class UsersModule {}
