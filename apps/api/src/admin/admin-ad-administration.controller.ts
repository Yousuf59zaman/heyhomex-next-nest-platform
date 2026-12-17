import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminService } from './admin.service';
import {
  AdPlacementDeleteDto,
  AdPlacementDto,
  AdPlacementListDto,
  AdSettingsDto,
} from './dto/ad-administration.dto';

@ApiTags('Admin ad placements')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/ads-places')
export class AdminAdPlacementsController {
  constructor(private readonly admin: AdminService) {}

  @Get('list')
  list(@Query() query: AdPlacementListDto) {
    return this.admin.adPlacements(query);
  }

  @Post('store')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: AdPlacementDto) {
    return this.admin.createAdPlacement(user.id, dto);
  }

  @Post(':id/update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdPlacementDto,
  ) {
    return this.admin.updateAdPlacement(user.id, id, dto);
  }

  @Post(':id/delete')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdPlacementDeleteDto,
  ) {
    void dto;
    return this.admin.deleteAdPlacement(user.id, id);
  }
}

@ApiTags('Admin ad settings')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/ads-settings')
export class AdminAdSettingsController {
  constructor(private readonly admin: AdminService) {}

  @Get()
  get() {
    return this.admin.adSettings();
  }

  @Post()
  update(@CurrentUser() user: AuthenticatedUser, @Body() dto: AdSettingsDto) {
    return this.admin.updateAdSettings(user.id, dto);
  }
}
