import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { AdminListDto } from '../admin/dto/admin-list.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { AdminPackageDto, AdminPackageQueryDto } from './dto/admin-package.dto';
import { SubscribeDto } from './dto/subscribe.dto';
import { SubscriptionsService } from './subscriptions.service';

@ApiTags('Subscriptions')
@ApiBearerAuth()
@Controller('v1/subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get('active')
  active(@CurrentUser() user: AuthenticatedUser) {
    return this.subscriptions.active(user);
  }

  @Get('plans')
  plans(@CurrentUser() user: AuthenticatedUser) {
    return this.subscriptions.plans(user.currentRole);
  }

  @Get('list')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto,
  ) {
    return this.subscriptions.list(
      user.id,
      query.page,
      query.length ?? query.limit ?? query.per_page,
    );
  }

  @Post('subscribe')
  subscribe(@CurrentUser() user: AuthenticatedUser, @Body() dto: SubscribeDto) {
    return this.subscriptions.subscribe(user, dto.plan_id);
  }

  @Post('unsubscribe')
  unsubscribe(@CurrentUser() user: AuthenticatedUser) {
    return this.subscriptions.unsubscribe(user);
  }
}

@ApiTags('Payments')
@ApiBearerAuth()
@Controller('v1/payments')
export class PaymentsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get('list')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto,
  ) {
    return this.subscriptions.payments(
      user.id,
      query.page,
      query.length ?? query.limit ?? query.per_page,
    );
  }
}

@ApiTags('Subscription plans')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/packages')
export class PackagesController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get('list')
  list(@Query() query: AdminPackageQueryDto) {
    return this.subscriptions.adminPackages(query);
  }

  @Post('store')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AdminPackageDto,
  ) {
    return this.subscriptions.createPackage(user.id, body);
  }

  @Post(':id/update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: AdminPackageDto,
  ) {
    return this.subscriptions.updatePackage(user.id, id, body);
  }

  @Post(':id/delete')
  delete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.subscriptions.deletePackage(user.id, id);
  }

  @Post(':id/restore')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.subscriptions.restorePackage(user.id, id);
  }
}

@ApiTags('Admin subscriptions')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/subscriptions')
export class AdminSubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get('list')
  list(@Query() query: AdminListDto) {
    return this.subscriptions.adminSubscriptions(query);
  }
}
