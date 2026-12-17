import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AdminAdvertisementQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 12 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  length = 12;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ enum: [0, 1, 2] })
  @IsOptional()
  @Transform(({ value, obj }: TransformFnParams) =>
    (obj as { approved_admin_status?: unknown }).approved_admin_status === '' ||
    value === ''
      ? undefined
      : Number(value),
  )
  @IsIn([0, 1, 2])
  approved_admin_status?: number;

  @ApiPropertyOptional({ enum: [1, 2] })
  @IsOptional()
  @Transform(({ value, obj }: TransformFnParams) =>
    (obj as { type?: unknown }).type === '' || value === ''
      ? undefined
      : Number(value),
  )
  @IsIn([1, 2])
  type?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  start_date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  end_date?: string;
}

export class AdminAdvertisementApprovalDto {
  @ApiProperty({ enum: [1, 2] })
  @Transform(({ value }) => Number(value))
  @IsIn([1, 2])
  approved_admin_status!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}
