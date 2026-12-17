import { Module } from '@nestjs/common';
import {
  ProfileController,
  UserDetailsController,
  UsersController,
} from './users.controller';
import { UsersService } from './users.service';

@Module({
  controllers: [UsersController, UserDetailsController, ProfileController],
  providers: [UsersService],
})
export class UsersModule {}
