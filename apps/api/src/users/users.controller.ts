import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { paginationMeta } from '../common/pagination';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { ProfileUpdateDto } from './dto/profile.dto';
import { UsersService } from './users.service';

class UserListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ enum: [0, 1] })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1)
  is_register?: number;
}

@ApiTags('User directory')
@ApiBearerAuth()
@Controller('v1/user-types')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get(':userType/users')
  listAgents(
    @Param('userType') userType: string,
    @Query() query: UserListQueryDto,
  ) {
    if (userType !== '5' && userType.toLowerCase() !== 'agent') {
      return {
        status: true,
        data: { data: [], meta: paginationMeta(1, 10, 0) },
      };
    }
    return this.users.agents(
      query.page,
      query.length ?? query.limit ?? query.per_page,
      query.search,
      query.is_register,
    );
  }
}

@ApiTags('User directory')
@ApiBearerAuth()
@Controller('v1/user')
export class UserDetailsController {
  constructor(private readonly users: UsersService) {}

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.users.agentDetail(id);
  }
}

@ApiTags('Profile')
@ApiBearerAuth()
@Controller('v1/profile')
export class ProfileController {
  constructor(private readonly users: UsersService) {}

  @Get()
  detail(@CurrentUser() user: AuthenticatedUser) {
    return this.users.profile(user);
  }

  @Get('professions')
  professions() {
    return this.users.activeProfessions();
  }

  @Post('update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ProfileUpdateDto,
  ) {
    return this.users.updateProfile(user, dto);
  }

  @Delete('media-delete/:mediaId')
  deleteMedia(
    @CurrentUser() user: AuthenticatedUser,
    @Param('mediaId') mediaId: string,
  ) {
    return this.users.deleteProfileMedia(user, mediaId);
  }
}
