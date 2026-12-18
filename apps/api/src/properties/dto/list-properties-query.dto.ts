import { ApiPropertyOptional } from '@nestjs/swagger';
import { ListingType } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class ListPropertiesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  home_type?: string;

  @ApiPropertyOptional({ enum: ListingType })
  @IsOptional()
  @IsEnum(ListingType)
  listing_type?: ListingType;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0)
  min_price?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0)
  max_price?: number;

  @ApiPropertyOptional({ enum: ['createdAt', 'price', 'name'] })
  @IsOptional()
  @IsIn(['createdAt', 'price', 'name'])
  sort_by: 'createdAt' | 'price' | 'name' = 'createdAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sort_order: 'asc' | 'desc' = 'desc';

  @ApiPropertyOptional({ description: 'North edge of the visible map' })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(-90)
  @Max(90)
  top_left_lat?: number;

  @ApiPropertyOptional({ description: 'West edge of the visible map' })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(-180)
  @Max(180)
  top_left_lng?: number;

  @ApiPropertyOptional({ description: 'South edge of the visible map' })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(-90)
  @Max(90)
  bottom_right_lat?: number;

  @ApiPropertyOptional({ description: 'East edge of the visible map' })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(-180)
  @Max(180)
  bottom_right_lng?: number;

  @ApiPropertyOptional({ type: Boolean, default: true })
  @IsOptional()
  @Transform(
    ({ value }) => value !== false && value !== 'false' && value !== '0',
  )
  @IsBoolean()
  paginate = true;
}
