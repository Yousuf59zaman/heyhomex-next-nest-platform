import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminService } from './admin.service';
import { AdminListDto } from './dto/admin-list.dto';

@ApiTags('Admin subscribers')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/subscribes')
export class AdminSubscribersController {
  constructor(private readonly admin: AdminService) {}

  @Post('all')
  list(@Body() query: AdminListDto) {
    return this.admin.emailSubscribers(query);
  }
}
