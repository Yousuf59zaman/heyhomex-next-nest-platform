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
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { SearchPaginationQueryDto } from '../common/dto/search-pagination-query.dto';
import {
  AdminVideoListQueryDto,
  AdminVideoMutationDto,
} from './dto/admin-video.dto';
import { ListVideosQueryDto } from './dto/list-videos-query.dto';
import { VideosService } from './videos.service';

@ApiTags('Videos')
@Controller('videos')
export class VideosController {
  constructor(private readonly videos: VideosService) {}

  @Public()
  @Get('list')
  list(@Query() query: ListVideosQueryDto) {
    return this.videos.list(query);
  }

  @Public()
  @Get('filters')
  filters() {
    return this.videos.filterOptions();
  }

  @Public()
  @Get(':id/show')
  detail(@Param('id') id: string) {
    return this.videos.detail(id);
  }
}

@ApiTags('Member video discovery')
@ApiBearerAuth()
@Roles(RoleSlug.KAMAINA, RoleSlug.MILITARY, RoleSlug.INVESTOR)
@Controller('v1/member-videos')
export class MemberVideosController {
  constructor(private readonly videos: VideosService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListVideosQueryDto,
  ) {
    return this.videos.list(query, user.id, user.currentRole);
  }

  @Get(':id')
  detail(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.videos.detail(id, user.id);
  }
}

@ApiTags('Video favorites')
@ApiBearerAuth()
@Controller('v1/favorite-videos')
export class FavoriteVideosController {
  constructor(private readonly videos: VideosService) {}

  @Get('list')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: SearchPaginationQueryDto,
  ) {
    return this.videos.favorites(
      user.id,
      query.page,
      query.length ?? query.limit ?? query.per_page,
      query.search,
    );
  }

  @Post(':videoId/toggle')
  toggle(
    @CurrentUser() user: AuthenticatedUser,
    @Param('videoId') videoId: string,
  ) {
    return this.videos.toggleFavorite(user.id, videoId);
  }
}

@ApiTags('Admin videos')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/videos')
export class AdminVideosController {
  constructor(private readonly videos: VideosService) {}

  @Get('list')
  list(@Query() query: AdminVideoListQueryDto) {
    return this.videos.adminList(query);
  }

  @Post('store')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AdminVideoMutationDto,
  ) {
    return this.videos.adminCreate(user.id, dto);
  }

  @Post(':id/update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminVideoMutationDto,
  ) {
    return this.videos.adminUpdate(user.id, id, dto);
  }

  @Delete(':id/delete')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.videos.adminDelete(user.id, id);
  }

  @Post(':id/publish')
  publish(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.videos.adminSetPublished(user.id, id, true);
  }

  @Post(':id/unpublish')
  unpublish(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.videos.adminSetPublished(user.id, id, false);
  }
}
