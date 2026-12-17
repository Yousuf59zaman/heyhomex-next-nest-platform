import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { LifestyleReportQueryDto } from './dto/lifestyle-report-query.dto';
import { LifestyleReportsService } from './lifestyle-reports.service';

@ApiTags('Lifestyle reports')
@ApiBearerAuth()
@Roles(
  RoleSlug.KAMAINA,
  RoleSlug.MILITARY,
  RoleSlug.INVESTOR,
  RoleSlug.ADVERTISER,
)
@Controller('v1/lifestyle-report')
export class LifestyleReportsController {
  constructor(private readonly reports: LifestyleReportsService) {}

  @Get()
  generate(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: LifestyleReportQueryDto,
  ) {
    return this.reports.getOrGenerate(user, query.property_id);
  }
}
