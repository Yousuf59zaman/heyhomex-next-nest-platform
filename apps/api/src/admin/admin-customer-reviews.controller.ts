import { Body, Controller, Delete, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminService } from './admin.service';
import { AdminListDto } from './dto/admin-list.dto';
import { CustomerReviewDto } from './dto/customer-review.dto';

@ApiTags('Admin customer reviews')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/customer-reviews')
export class AdminCustomerReviewsController {
  constructor(private readonly admin: AdminService) {}

  @Post('all')
  list(@Body() query: AdminListDto) {
    return this.admin.customerReviews(query);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CustomerReviewDto,
  ) {
    return this.admin.createCustomerReview(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CustomerReviewDto,
  ) {
    return this.admin.updateCustomerReview(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteCustomerReview(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.restoreCustomerReview(user.id, id);
  }
}
