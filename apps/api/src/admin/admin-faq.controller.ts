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
import { AdminService } from './admin.service';
import { AdminListDto } from './dto/admin-list.dto';
import { FaqCategoryDto } from './dto/faq-category.dto';
import { FaqDto } from './dto/faq.dto';

@ApiTags('Admin FAQ categories')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/faq-categories')
export class AdminFaqCategoriesController {
  constructor(private readonly admin: AdminService) {}

  @Get()
  options() {
    return this.admin.faqCategories();
  }

  @Post('all')
  list(@Body() query: AdminListDto) {
    return this.admin.faqCategoriesList(query);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: FaqCategoryDto) {
    return this.admin.createFaqCategory(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: FaqCategoryDto,
  ) {
    return this.admin.updateFaqCategory(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteFaqCategory(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.restoreFaqCategory(user.id, id);
  }
}

@ApiTags('Admin FAQ')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/faqs')
export class AdminFaqController {
  constructor(private readonly admin: AdminService) {}

  @Post('all')
  list(@Body() query: AdminListDto) {
    return this.admin.faqs(query);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: FaqDto) {
    return this.admin.createFaq(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: FaqDto,
  ) {
    return this.admin.updateFaq(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteFaq(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.restoreFaq(user.id, id);
  }
}
