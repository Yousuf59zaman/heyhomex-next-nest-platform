import { ApiProperty } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class ReviewerLoginDto {
  @ApiProperty({ enum: RoleSlug })
  @IsEnum(RoleSlug)
  role!: RoleSlug;
}
