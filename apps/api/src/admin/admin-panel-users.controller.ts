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
import { AdminPanelUsersService } from './admin-panel-users.service';
import { AdminListDto } from './dto/admin-list.dto';
import {
  AdminPanelUserDuplicateDto,
  AdminPanelUserMutationDto,
} from './dto/admin-panel-user.dto';

@ApiTags('Admin agent and advertiser accounts')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/panel-users')
export class AdminPanelUsersController {
  constructor(private readonly panelUsers: AdminPanelUsersService) {}

  @Get(':userType')
  list(@Param('userType') userType: string, @Query() query: AdminListDto) {
    return this.panelUsers.list(userType, query);
  }

  @Post('check-duplicate')
  checkDuplicate(@Body() dto: AdminPanelUserDuplicateDto) {
    return this.panelUsers.checkDuplicate(dto);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AdminPanelUserMutationDto,
  ) {
    return this.panelUsers.create(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminPanelUserMutationDto,
  ) {
    return this.panelUsers.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.panelUsers.remove(user.id, id);
  }
}
