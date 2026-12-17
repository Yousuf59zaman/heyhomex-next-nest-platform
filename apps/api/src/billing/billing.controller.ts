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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { AdminListDto } from '../admin/dto/admin-list.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { BillingService } from './billing.service';
import {
  AdminBillingListDto,
  PaymentGatewayDto,
  PlanDto,
} from './dto/billing-admin.dto';

@ApiTags('Admin plans')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/plans')
export class AdminPlansController {
  constructor(private readonly billing: BillingService) {}

  @Post('all')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AdminBillingListDto,
  ) {
    return this.billing.plans(user, body);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() body: PlanDto) {
    return this.billing.createPlan(user.id, body);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: PlanDto,
  ) {
    return this.billing.updatePlan(user.id, id, body);
  }

  @Delete(':id')
  delete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.billing.deletePlan(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.billing.restorePlan(user.id, id);
  }
}

@ApiTags('Admin payments')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/payments')
export class AdminPaymentsController {
  constructor(private readonly billing: BillingService) {}

  @Get('list')
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: AdminListDto) {
    return this.billing.payments(user, query);
  }
}

@ApiTags('Admin payment gateways')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/payment-gateways')
export class AdminPaymentGatewaysController {
  constructor(private readonly billing: BillingService) {}

  @Post('all')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AdminBillingListDto,
  ) {
    return this.billing.paymentGateways(user, body);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: PaymentGatewayDto,
  ) {
    return this.billing.createPaymentGateway(user.id, body);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: PaymentGatewayDto,
  ) {
    return this.billing.updatePaymentGateway(user.id, id, body);
  }

  @Delete(':id')
  delete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.billing.deletePaymentGateway(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.billing.restorePaymentGateway(user.id, id);
  }
}

@ApiTags('Payment gateways')
@ApiBearerAuth()
@Controller('v1/payment-gateways')
export class AvailablePaymentGatewaysController {
  constructor(private readonly billing: BillingService) {}

  @Get('available')
  list() {
    return this.billing.availablePaymentGateways();
  }
}
