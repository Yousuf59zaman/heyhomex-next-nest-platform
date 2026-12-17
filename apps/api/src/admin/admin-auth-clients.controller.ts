import { Body, Controller, Delete, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminAuthClientsService } from './admin-auth-clients.service';
import { AdminListDto } from './dto/admin-list.dto';
import { AuthClientMutationDto } from './dto/auth-client.dto';

@ApiTags('Admin CMS auth clients')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/auth-client')
export class AdminAuthClientsController {
  constructor(private readonly clients: AdminAuthClientsService) {}

  @Post('all')
  list(@Body() query: AdminListDto) {
    return this.clients.list(query);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AuthClientMutationDto,
  ) {
    return this.clients.create(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AuthClientMutationDto,
  ) {
    return this.clients.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.clients.remove(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.clients.restore(user.id, id);
  }
}
