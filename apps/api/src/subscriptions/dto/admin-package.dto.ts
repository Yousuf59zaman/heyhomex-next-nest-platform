import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform, type TransformFnParams } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { AdminListDto } from '../../admin/dto/admin-list.dto';

export class PackageDetailDto {
  @ApiProperty()
  @IsString()
  @MaxLength(120)
  detail_title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  order = 1;
}

export class AdminPackageDto {
  @ApiProperty()
  @IsString()
  @MaxLength(120)
  title!: string;

  @ApiProperty({ enum: ['recurring', 'one_time'] })
  @IsIn(['recurring', 'one_time'])
  stripe_product_type!: 'recurring' | 'one_time';

  @ApiProperty()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(3650)
  duration_in_days!: number;

  @ApiProperty()
  @Transform(({ value }) => Number(value))
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price!: number;

  @ApiProperty({ enum: [1, 2, 3] })
  @Transform(({ value }) => Number(value))
  @IsIn([1, 2, 3])
  package_for!: number;

  @ApiProperty({ enum: [0, 1] })
  @Transform(({ value }) => Number(value))
  @IsIn([0, 1])
  status!: number;

  @ApiProperty({ type: [PackageDetailDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PackageDetailDto)
  details!: PackageDetailDto[];
}

export class AdminPackageQueryDto extends AdminListDto {
  @ApiPropertyOptional({ enum: [1, 2, 3] })
  @IsOptional()
  @Transform(({ value, obj }: TransformFnParams) =>
    (obj as { package_for?: unknown }).package_for === '' || value === ''
      ? undefined
      : Number(value),
  )
  @IsIn([1, 2, 3])
  package_for?: number;
}
