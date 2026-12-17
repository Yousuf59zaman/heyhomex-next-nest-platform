import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import {
  AdvertisementDeleteDto,
  AdvertisementDepositDto,
  AdvertisementLedgerQueryDto,
  AdvertisementListQueryDto,
  AdvertisementMutationDto,
  AdvertisementPlacementsDto,
  AdvertisementVideoQueryDto,
  AdvertisementVideosDto,
} from './dto/advertisement-workflow.dto';
import { AdvertisementsService } from './advertisements.service';

@ApiTags('Advertiser campaign management')
@ApiBearerAuth()
@Roles(RoleSlug.ADVERTISER)
@Controller('advertiser/advertisements')
export class AdvertisementsController {
  constructor(private readonly advertisements: AdvertisementsService) {}

  @Get('list')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AdvertisementListQueryDto,
  ) {
    return this.advertisements.list(user.id, query);
  }

  @Get('ads-places/list')
  placements() {
    return this.advertisements.placements();
  }

  @Get('videos/list')
  videos(@Query() query: AdvertisementVideoQueryDto) {
    return this.advertisements.videos(query);
  }

  @Get('analytics/dashboard')
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.advertisements.dashboard(user.id);
  }

  @Get('analytics/pie-chart')
  pie(@CurrentUser() user: AuthenticatedUser) {
    return this.advertisements.pieChart(user.id);
  }

  @Get('analytics/line-graph')
  line(@CurrentUser() user: AuthenticatedUser) {
    return this.advertisements.lineGraph(user.id);
  }

  @Get(':id/show')
  show(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.advertisements.show(user.id, id);
  }

  @Post('store')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AdvertisementMutationDto,
  ) {
    return this.advertisements.create(user.id, dto);
  }

  @Post(':id/update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdvertisementMutationDto,
  ) {
    return this.advertisements.update(user.id, id, dto);
  }

  @Post(':id/delete')
  delete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() _dto: AdvertisementDeleteDto,
  ) {
    void _dto;
    return this.advertisements.delete(user.id, id);
  }

  @Post(':id/toggle-status')
  toggleStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.advertisements.toggleStatus(user.id, id);
  }

  @Post(':id/attach-place')
  attachPlacements(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdvertisementPlacementsDto,
  ) {
    return this.advertisements.attachPlacements(user.id, id, dto);
  }

  @Post(':id/detach-place/:placementId')
  detachPlacement(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('placementId') placementId: string,
    @Body() _dto: AdvertisementDeleteDto,
  ) {
    void _dto;
    return this.advertisements.detachPlacement(user.id, id, placementId);
  }

  @Post(':id/attach-video')
  attachVideos(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdvertisementVideosDto,
  ) {
    return this.advertisements.attachVideos(user.id, id, dto);
  }

  @Post(':id/detach-video/:videoId')
  detachVideo(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('videoId') videoId: string,
    @Body() _dto: AdvertisementDeleteDto,
  ) {
    void _dto;
    return this.advertisements.detachVideo(user.id, id, videoId);
  }

  @Post(':id/deposit')
  deposit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdvertisementDepositDto,
  ) {
    return this.advertisements.deposit(user.id, id, dto.amount);
  }

  @Get(':id/ledgers')
  ledgers(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query() query: AdvertisementLedgerQueryDto,
  ) {
    return this.advertisements.ledgers(user.id, id, query);
  }
}
