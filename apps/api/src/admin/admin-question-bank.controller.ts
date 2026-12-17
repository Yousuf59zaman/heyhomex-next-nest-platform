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
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminQuestionBankService } from './admin-question-bank.service';
import { AdminListDto } from './dto/admin-list.dto';
import {
  QuestionBankMutationDto,
  QuestionBankOrderDto,
} from './dto/question-bank.dto';

@ApiTags('Admin question bank')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/question-banks/question')
export class AdminQuestionBankController {
  constructor(private readonly questions: AdminQuestionBankService) {}

  @Get('list')
  list(@Query() query: AdminListDto) {
    return this.questions.list(query);
  }

  @Post('store')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: QuestionBankMutationDto,
  ) {
    return this.questions.create(user.id, dto);
  }

  @Patch(':id/update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: QuestionBankMutationDto,
  ) {
    return this.questions.update(user.id, id, dto);
  }

  @Delete(':id/delete')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.questions.remove(user.id, id);
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.questions.restore(user.id, id);
  }

  @Get('show-to-user/list')
  ordered() {
    return this.questions.ordered(false);
  }

  @Post('assign')
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: QuestionBankOrderDto,
  ) {
    return this.questions.assign(user.id, dto);
  }

  @Patch(':id/assign/remove')
  removeAssignment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: QuestionBankOrderDto,
  ) {
    return this.questions.removeAssignment(user.id, id, dto);
  }
}

@ApiTags('Public ordered questions')
@Controller('v1/question-banks/question')
export class PublicQuestionBankController {
  constructor(private readonly questions: AdminQuestionBankService) {}

  @Public()
  @Get('show-to-user/list')
  ordered() {
    return this.questions.ordered(true);
  }
}
