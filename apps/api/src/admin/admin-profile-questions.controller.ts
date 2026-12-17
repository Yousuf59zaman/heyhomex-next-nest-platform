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
  ProfileQuestionDto,
  ProfileQuestionListDto,
} from './dto/profile-question.dto';

@ApiTags('Admin panel questions')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/profile-questions')
export class AdminProfileQuestionsController {
  constructor(private readonly admin: AdminService) {}

  @Get('list')
  list(@Query() query: ProfileQuestionListDto) {
    return this.admin.profileQuestions(query);
  }

  @Post('store')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ProfileQuestionDto,
  ) {
    return this.admin.createProfileQuestion(user.id, dto);
  }

  @Post(':id/update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ProfileQuestionDto,
  ) {
    return this.admin.updateProfileQuestion(user.id, id, dto);
  }

  @Delete(':id/delete')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteProfileQuestion(user.id, id);
  }
}
