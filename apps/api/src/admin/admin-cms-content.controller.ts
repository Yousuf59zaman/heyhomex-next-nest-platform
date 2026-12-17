import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminCmsContentService } from './admin-cms-content.service';
import { AdminListDto } from './dto/admin-list.dto';
import { CmsContentMutationDto } from './dto/cms-content.dto';

@ApiTags('Admin CMS content')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin')
export class AdminCmsContentController {
  constructor(private readonly content: AdminCmsContentService) {}

  @Post('events/all')
  listEvents(@Body() query: AdminListDto) {
    return this.content.list('events', query);
  }

  @Post('events')
  createEvent(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CmsContentMutationDto,
  ) {
    return this.content.create(user.id, 'events', dto);
  }

  @Put('events/:id')
  updateEvent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CmsContentMutationDto,
  ) {
    return this.content.update(user.id, 'events', id, dto);
  }

  @Delete('events/:id')
  deleteEvent(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.content.remove(user.id, 'events', id);
  }

  @Post('events/restore/:id')
  restoreEvent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.content.restore(user.id, 'events', id);
  }

  @Post('news/all')
  listNews(@Body() query: AdminListDto) {
    return this.content.list('news', query);
  }

  @Post('news')
  createNews(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CmsContentMutationDto,
  ) {
    return this.content.create(user.id, 'news', dto);
  }

  @Put('news/:id')
  updateNews(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CmsContentMutationDto,
  ) {
    return this.content.update(user.id, 'news', id, dto);
  }

  @Delete('news/:id')
  deleteNews(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.content.remove(user.id, 'news', id);
  }

  @Post('news/restore/:id')
  restoreNews(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.content.restore(user.id, 'news', id);
  }

  @Post('portfolios/all')
  listPortfolios(@Body() query: AdminListDto) {
    return this.content.list('portfolios', query);
  }

  @Post('portfolios')
  createPortfolio(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CmsContentMutationDto,
  ) {
    return this.content.create(user.id, 'portfolios', dto);
  }

  @Put('portfolios/:id')
  updatePortfolio(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CmsContentMutationDto,
  ) {
    return this.content.update(user.id, 'portfolios', id, dto);
  }

  @Delete('portfolios/:id')
  deletePortfolio(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.content.remove(user.id, 'portfolios', id);
  }

  @Post('portfolios/restore/:id')
  restorePortfolio(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.content.restore(user.id, 'portfolios', id);
  }

  @Post('tutorials/all')
  listTutorials(@Body() query: AdminListDto) {
    return this.content.list('tutorials', query);
  }

  @Post('tutorials')
  createTutorial(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CmsContentMutationDto,
  ) {
    return this.content.create(user.id, 'tutorials', dto);
  }

  @Put('tutorials/:id')
  updateTutorial(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CmsContentMutationDto,
  ) {
    return this.content.update(user.id, 'tutorials', id, dto);
  }

  @Delete('tutorials/:id')
  deleteTutorial(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.content.remove(user.id, 'tutorials', id);
  }

  @Post('tutorials/restore/:id')
  restoreTutorial(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.content.restore(user.id, 'tutorials', id);
  }

  @Get('event-categories')
  eventCategories() {
    return this.content.categoryOptions('events');
  }

  @Get('news-categories')
  newsCategories() {
    return this.content.categoryOptions('news');
  }

  @Get('portfolio-categories')
  portfolioCategories() {
    return this.content.categoryOptions('portfolios');
  }

  @Get('tutorial-categories')
  tutorialCategories() {
    return this.content.categoryOptions('tutorials');
  }
}
