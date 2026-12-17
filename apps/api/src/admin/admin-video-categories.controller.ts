import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminService } from './admin.service';
import {
  VideoCategoryDto,
  VideoCategoryListDto,
} from './dto/video-category.dto';

@ApiTags('Admin video categories')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('categories')
export class AdminVideoCategoriesController {
  constructor(private readonly admin: AdminService) {}

  @Get('drop-down')
  list(@Query() query: VideoCategoryListDto) {
    return this.admin.videoCategories(query);
  }

  @Post('store')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: VideoCategoryDto,
  ) {
    return this.admin.createVideoCategory(user.id, dto);
  }

  @Post(':id/update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: VideoCategoryDto,
  ) {
    return this.admin.updateVideoCategory(user.id, id, dto);
  }

  @Delete(':id/delete')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteVideoCategory(user.id, id);
  }
}
