import { Body, Controller, Delete, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminService } from './admin.service';
import { AdminListDto } from './dto/admin-list.dto';
import { FrontendMenuPositionDto } from './dto/frontend-menu-position.dto';

@ApiTags('Admin frontend menu positions')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/positions')
export class AdminFrontendMenuPositionsController {
  constructor(private readonly admin: AdminService) {}

  @Post('all')
  list(@Body() query: AdminListDto) {
    return this.admin.frontendMenuPositions(query);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: FrontendMenuPositionDto,
  ) {
    return this.admin.createFrontendMenuPosition(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: FrontendMenuPositionDto,
  ) {
    return this.admin.updateFrontendMenuPosition(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteFrontendMenuPosition(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.restoreFrontendMenuPosition(user.id, id);
  }
}
