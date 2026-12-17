import { Body, Controller, Delete, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminCompliancesService } from './admin-compliances.service';
import { AdminListDto } from './dto/admin-list.dto';
import { ComplianceMutationDto } from './dto/compliance.dto';

@ApiTags('Admin compliances')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/compliances')
export class AdminCompliancesController {
  constructor(private readonly compliances: AdminCompliancesService) {}

  @Post('all')
  list(@Body() query: AdminListDto) {
    return this.compliances.list(query);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ComplianceMutationDto,
  ) {
    return this.compliances.create(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ComplianceMutationDto,
  ) {
    return this.compliances.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.compliances.remove(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.compliances.restore(user.id, id);
  }
}
