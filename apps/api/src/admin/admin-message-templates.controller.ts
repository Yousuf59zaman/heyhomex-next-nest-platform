import { Body, Controller, Delete, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MessageTemplateType, RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AdminService } from './admin.service';
import { AdminListDto } from './dto/admin-list.dto';
import { EmailTemplateDto, SmsTemplateDto } from './dto/message-template.dto';

@ApiTags('Admin email templates')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/email-templates')
export class AdminEmailTemplatesController {
  constructor(private readonly admin: AdminService) {}

  @Post('all')
  list(@Body() query: AdminListDto) {
    return this.admin.messageTemplates(MessageTemplateType.EMAIL, query);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: EmailTemplateDto,
  ) {
    return this.admin.createEmailTemplate(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: EmailTemplateDto,
  ) {
    return this.admin.updateEmailTemplate(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteMessageTemplate(
      user.id,
      MessageTemplateType.EMAIL,
      id,
    );
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.restoreMessageTemplate(
      user.id,
      MessageTemplateType.EMAIL,
      id,
    );
  }
}

@ApiTags('Admin SMS templates')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
@Controller('admin/sms-templates')
export class AdminSmsTemplatesController {
  constructor(private readonly admin: AdminService) {}

  @Post('all')
  list(@Body() query: AdminListDto) {
    return this.admin.messageTemplates(MessageTemplateType.SMS, query);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: SmsTemplateDto) {
    return this.admin.createSmsTemplate(user.id, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SmsTemplateDto,
  ) {
    return this.admin.updateSmsTemplate(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.deleteMessageTemplate(
      user.id,
      MessageTemplateType.SMS,
      id,
    );
  }

  @Post('restore/:id')
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.admin.restoreMessageTemplate(
      user.id,
      MessageTemplateType.SMS,
      id,
    );
  }
}
