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
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminService } from './admin.service';
import { AdminCmsResourceDto } from './dto/admin-cms-resource.dto';
import { AdminListDto } from './dto/admin-list.dto';

@ApiTags('Admin CMS resources')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/:resource')
export class AdminCmsResourcesController {
  constructor(private readonly admin: AdminService) {}

  @Post('all')
  list(@Param('resource') resource: string, @Body() query: AdminListDto) {
    return this.admin.cmsResources(resource, query, false);
  }

  @Get('list')
  listProfessions(
    @Param('resource') resource: string,
    @Query() query: AdminListDto,
  ) {
    return this.admin.cmsResources(resource, query, true);
  }

  @Post('store')
  createProfession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('resource') resource: string,
    @Body() dto: AdminCmsResourceDto,
  ) {
    return this.admin.createCmsResource(user.id, resource, dto, true);
  }

  @Post(':id/update')
  updateProfession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('resource') resource: string,
    @Param('id') id: string,
    @Body() dto: AdminCmsResourceDto,
  ) {
    return this.admin.updateCmsResource(user.id, resource, id, dto, true);
  }

  @Delete(':id/delete')
  removeProfession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('resource') resource: string,
    @Param('id') id: string,
  ) {
    return this.admin.deleteCmsResource(user.id, resource, id, true);
  }

  @Post('restore/:id')
  restore(
    @CurrentUser() user: AuthenticatedUser,
    @Param('resource') resource: string,
    @Param('id') id: string,
  ) {
    return this.admin.restoreCmsResource(user.id, resource, id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('resource') resource: string,
    @Body() dto: AdminCmsResourceDto,
  ) {
    return this.admin.createCmsResource(user.id, resource, dto, false);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('resource') resource: string,
    @Param('id') id: string,
    @Body() dto: AdminCmsResourceDto,
  ) {
    return this.admin.updateCmsResource(user.id, resource, id, dto, false);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('resource') resource: string,
    @Param('id') id: string,
  ) {
    return this.admin.deleteCmsResource(user.id, resource, id, false);
  }
}
