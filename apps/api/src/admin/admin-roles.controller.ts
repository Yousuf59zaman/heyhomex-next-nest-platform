import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseArrayPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminService } from './admin.service';
import { AdminListDto } from './dto/admin-list.dto';
import { AdminRoleDto, AdminRolePermissionRowDto } from './dto/admin-role.dto';

@ApiTags('Admin roles and permissions')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin')
export class AdminRolesController {
  constructor(private readonly admin: AdminService) {}

  @Post('roles/all')
  list(@Body() query: AdminListDto) {
    return this.admin.adminRoles(query);
  }

  @Post('roles')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: AdminRoleDto) {
    return this.admin.createAdminRole(user.id, dto);
  }

  @Post('roles/restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.restoreAdminRole(user.id, id);
  }

  @Get('roles/:id')
  show(@Param('id') id: string) {
    return this.admin.adminRole(id);
  }

  @Put('roles/:id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminRoleDto,
  ) {
    return this.admin.updateAdminRole(user.id, id, dto);
  }

  @Delete('roles/:id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteAdminRole(user.id, id);
  }

  @Post('role-permissions/show/:id')
  permissions(@Param('id') id: string) {
    return this.admin.adminRolePermissions(id);
  }

  @Post('role-permissions/permission-update/:id')
  updatePermissions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ParseArrayPipe({ items: AdminRolePermissionRowDto }))
    permissions: AdminRolePermissionRowDto[],
  ) {
    return this.admin.updateAdminRolePermissions(user.id, id, permissions);
  }
}
