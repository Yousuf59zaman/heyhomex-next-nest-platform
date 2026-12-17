import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class AdminRoleDto {
  @ApiProperty({ example: 'Content editor' })
  @IsString()
  @MaxLength(120)
  role_name!: string;

  @ApiProperty({ enum: [0, 1] })
  @Transform(({ value }) => Number(value))
  @IsIn([0, 1])
  status!: number;
}

export class AdminRolePermissionRowDto {
  @ApiProperty()
  @IsString()
  @MaxLength(120)
  id!: string;

  @ApiPropertyOptional()
  @IsOptional()
  pid?: string | number;

  @ApiProperty()
  @IsString()
  @MaxLength(160)
  node_name!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  view?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  add?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  edit?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  delete?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  viewp?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  addp?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  editp?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  deletep?: string | null;
}
