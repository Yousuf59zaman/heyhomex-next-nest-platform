import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminService } from './admin.service';
import { AdminListDto } from './dto/admin-list.dto';
import { QuestionGroupDto } from './dto/question-group.dto';

@ApiTags('Admin question groups')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/question-banks/group')
export class AdminQuestionGroupsController {
  constructor(private readonly admin: AdminService) {}

  @Get('list')
  list(@Query() query: AdminListDto) {
    return this.admin.questionGroups(query);
  }

  @Post('store')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: QuestionGroupDto,
  ) {
    return this.admin.createQuestionGroup(user.id, dto);
  }

  @Patch(':id/update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: QuestionGroupDto,
  ) {
    return this.admin.updateQuestionGroup(user.id, id, dto);
  }

  @Delete(':id/delete')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteQuestionGroup(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.restoreQuestionGroup(user.id, id);
  }
}
