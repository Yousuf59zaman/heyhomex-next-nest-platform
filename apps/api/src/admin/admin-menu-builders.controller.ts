import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminMenuItemsService } from './admin-menu-items.service';
import { FrontendMenuItemsService } from './frontend-menu-items.service';
import {
  AdminMenuMutationDto,
  FrontendMenuBuildDto,
  FrontendMenuMutationDto,
  FrontendMenuOrderDto,
  MenuOrderDto,
  MenuStatusDto,
} from './dto/menu-builder.dto';

@ApiTags('Admin menu builder')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/tree-entity')
export class AdminMenuBuilderController {
  constructor(private readonly menus: AdminMenuItemsService) {}

  @Get('build-menu')
  tree() {
    return this.menus.tree();
  }

  @Post('update-menu')
  reorder(@CurrentUser() user: AuthenticatedUser, @Body() dto: MenuOrderDto) {
    return this.menus.updateTree(user.id, dto.items);
  }

  @Post('delete-menu')
  status(@CurrentUser() user: AuthenticatedUser, @Body() dto: MenuStatusDto) {
    return this.menus.setStatus(user.id, dto);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AdminMenuMutationDto,
  ) {
    return this.menus.create(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminMenuMutationDto,
  ) {
    return this.menus.update(user.id, id, dto);
  }
}

@ApiTags('Frontend menu builder')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/menu')
export class FrontendMenuBuilderController {
  constructor(private readonly menus: FrontendMenuItemsService) {}

  @Post('build-menu')
  tree(@Body() dto: FrontendMenuBuildDto) {
    return this.menus.tree(dto.position_id);
  }

  @Post('update-menu')
  reorder(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: FrontendMenuOrderDto,
  ) {
    return this.menus.updateTree(user.id, dto.position_id, dto.items);
  }

  @Post('delete-menu')
  status(@CurrentUser() user: AuthenticatedUser, @Body() dto: MenuStatusDto) {
    return this.menus.setStatus(user.id, dto);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: FrontendMenuMutationDto,
  ) {
    return this.menus.create(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: FrontendMenuMutationDto,
  ) {
    return this.menus.update(user.id, id, dto);
  }
}
