import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminService } from './admin.service';
import {
  AdminAdvertisementApprovalDto,
  AdminAdvertisementQueryDto,
} from './dto/admin-advertisement.dto';
import { AdminListDto } from './dto/admin-list.dto';
import { AdminUserMutationDto } from './dto/admin-user.dto';

class TrendQueryDto {
  @ApiPropertyOptional({ enum: ['daily', 'weekly', 'monthly'] })
  @IsOptional()
  @IsIn(['daily', 'weekly', 'monthly'])
  period = 'monthly';
}

class RecentUsersQueryDto {
  @ApiPropertyOptional({ default: 8 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 8;
}

class UsersQueryDto extends AdminListDto {
  @ApiPropertyOptional({ enum: Object.values(RoleSlug) })
  @IsOptional()
  @IsString()
  role?: RoleSlug;
}

@ApiTags('Admin analytics and directory')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin')
export class AdminAnalyticsController {
  constructor(private readonly admin: AdminService) {}

  @Get('users-counts')
  userCounts() {
    return this.admin.userCounts();
  }

  @Get('users-daily-new')
  dailyNewUsers(@Query() query: TrendQueryDto) {
    return this.admin.dailyNewUsers(query.period);
  }

  @Get('users-recent')
  recentUsers(@Query() query: RecentUsersQueryDto) {
    return this.admin.recentUsers(query.limit);
  }

  @Post('users/all')
  users(@Body() query: UsersQueryDto) {
    const role = Object.values(RoleSlug).includes(query.role as RoleSlug)
      ? query.role
      : undefined;
    return this.admin.users(query, role);
  }

  @Get('users-summery')
  usersSummary() {
    return this.admin.usersSummary();
  }

  @Post('users')
  createUser(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Body() body: AdminUserMutationDto,
  ) {
    return this.admin.createAdminUser(adminUser.id, body);
  }

  @Post('users/restore/:id')
  restoreUser(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.admin.restoreAdminUser(adminUser.id, id);
  }

  @Get('users/:id')
  user(@Param('id') id: string) {
    return this.admin.user(id);
  }

  @Put('users/:id')
  updateUser(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: AdminUserMutationDto,
  ) {
    return this.admin.updateAdminUser(adminUser.id, id, body);
  }

  @Delete('users/:id')
  deleteUser(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.admin.deleteAdminUser(adminUser.id, id);
  }

  @Post('properties/all')
  properties(@Body() query: AdminListDto) {
    return this.admin.properties(query);
  }

  @Get('advertisements/list')
  advertisements(@Query() query: AdminAdvertisementQueryDto) {
    return this.admin.advertisements(query);
  }

  @Post('advertisements/:id/toggle-approval')
  reviewAdvertisement(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: AdminAdvertisementApprovalDto,
  ) {
    return this.admin.reviewAdvertisement(
      user.id,
      id,
      body.approved_admin_status === 1,
      body.message,
    );
  }

  @Get('tree-entity/main-menu')
  menu() {
    return this.admin.menu();
  }
}
