import { Body, Controller, Delete, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminService } from './admin.service';
import { AdminListDto } from './dto/admin-list.dto';
import {
  PartnerDto,
  ReleaseNoteDto,
  TrustedBrandDto,
} from './dto/brand-content.dto';

@ApiTags('Admin trusted brands')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/trusted-brands')
export class AdminTrustedBrandsController {
  constructor(private readonly admin: AdminService) {}

  @Post('all')
  list(@Body() query: AdminListDto) {
    return this.admin.trustedBrands(query);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: TrustedBrandDto) {
    return this.admin.createTrustedBrand(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: TrustedBrandDto,
  ) {
    return this.admin.updateTrustedBrand(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteTrustedBrand(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.restoreTrustedBrand(user.id, id);
  }
}

@ApiTags('Admin partners')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/partners')
export class AdminPartnersController {
  constructor(private readonly admin: AdminService) {}

  @Post('all')
  list(@Body() query: AdminListDto) {
    return this.admin.partners(query);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: PartnerDto) {
    return this.admin.createPartner(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: PartnerDto,
  ) {
    return this.admin.updatePartner(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deletePartner(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.restorePartner(user.id, id);
  }
}

@ApiTags('Admin release notes')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/release-notes')
export class AdminReleaseNotesController {
  constructor(private readonly admin: AdminService) {}

  @Post('all')
  list(@Body() query: AdminListDto) {
    return this.admin.releaseNotes(query);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: ReleaseNoteDto) {
    return this.admin.createReleaseNote(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ReleaseNoteDto,
  ) {
    return this.admin.updateReleaseNote(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteReleaseNote(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.restoreReleaseNote(user.id, id);
  }
}
