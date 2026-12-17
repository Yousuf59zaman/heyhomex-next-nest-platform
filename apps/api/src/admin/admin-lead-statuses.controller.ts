import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminService } from './admin.service';
import { AdminListDto } from './dto/admin-list.dto';
import { LeadStatusDto } from './dto/lead-status.dto';

@ApiTags('Admin lead statuses')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/lead-statuses')
export class AdminLeadStatusesController {
  constructor(private readonly admin: AdminService) {}

  @Get('list')
  list(@Query() query: AdminListDto) {
    return this.admin.leadStatuses(query);
  }

  @Post('store')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: LeadStatusDto) {
    return this.admin.createLeadStatus(user.id, dto);
  }

  @Post(':id/update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: LeadStatusDto,
  ) {
    return this.admin.updateLeadStatus(user.id, id, dto);
  }

  @Post(':id/delete')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteLeadStatus(user.id, id);
  }
}
