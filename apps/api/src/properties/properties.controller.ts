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
import { CreatePropertyDto } from './dto/create-property.dto';
import { ListPropertiesQueryDto } from './dto/list-properties-query.dto';
import { PropertiesService } from './properties.service';

@ApiTags('Properties')
@Controller('v1/property')
export class PropertiesController {
  constructor(private readonly properties: PropertiesService) {}

  @Public()
  @Get()
  list(@Query() query: ListPropertiesQueryDto) {
    return this.properties.list(query);
  }

  @Public()
  @Get(':id')
  detail(@Param('id') id: string) {
    return this.properties.detail(id);
  }

  @ApiBearerAuth()
  @Roles(RoleSlug.AGENT, RoleSlug.ADMIN, RoleSlug.CMS_MANAGER)
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePropertyDto,
  ) {
    return this.properties.create(user, dto);
  }
}

@ApiTags('Member property discovery')
@ApiBearerAuth()
@Controller('v1/member-properties')
export class MemberPropertiesController {
  constructor(private readonly properties: PropertiesService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListPropertiesQueryDto,
  ) {
    return this.properties.list(query, user.id);
  }

  @Get(':id')
  detail(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.properties.detail(id, user.id);
  }
}

@ApiTags('Property favorites')
@ApiBearerAuth()
@Controller('v1/favorite-properties')
export class FavoritePropertiesController {
  constructor(private readonly properties: PropertiesService) {}

  @Get('list')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: SearchPaginationQueryDto,
  ) {
    return this.properties.listFavorites(
      user.id,
      query.page,
      query.length ?? query.limit ?? query.per_page,
      query.search,
    );
  }

  @Post(':propertyId/toggle')
  toggle(
    @CurrentUser() user: AuthenticatedUser,
    @Param('propertyId') propertyId: string,
  ) {
    return this.properties.toggleFavorite(user.id, propertyId);
  }

  @Post(':propertyId/mark')
  mark(
    @CurrentUser() user: AuthenticatedUser,
    @Param('propertyId') propertyId: string,
  ) {
    return this.properties.markFavorite(user.id, propertyId);
  }

  @Delete(':propertyId/unmark')
  unmark(
    @CurrentUser() user: AuthenticatedUser,
    @Param('propertyId') propertyId: string,
  ) {
    return this.properties.removeFavorite(user.id, propertyId);
  }
}

@ApiTags('Agent listings')
@ApiBearerAuth()
@Controller('v1/agent')
export class AgentPropertiesController {
  constructor(private readonly properties: PropertiesService) {}

  @Get(':agentId/properties')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('agentId') agentId: string,
    @Query() query: SearchPaginationQueryDto,
  ) {
    return this.properties.listByAgent(
      agentId,
      query.page,
      query.length ?? query.limit ?? query.per_page,
      user,
    );
  }
}
