import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

const mediaPattern = /^(https?:\/\/|data:(?:image|video)\/|\/)[^\s]+$/i;
const destinationPattern = /^https?:\/\/[^\s]+$/i;

const booleanValue = (value: unknown) =>
  value === true || value === 1 || value === '1' || value === 'true';

export class AdvertisementListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;
}

export class AdvertisementMutationDto {
  @ApiProperty()
  @IsString()
  @MaxLength(160)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ enum: [1, 2] })
  @Transform(({ value }) => Number(value))
  @IsIn([1, 2])
  type!: number;

  @ApiProperty({
    description: 'Public image/video URL or reviewer-safe local asset path',
  })
  @IsString()
  @Matches(mediaPattern)
  @MaxLength(100000)
  media_url!: string;

  @ApiProperty()
  @IsString()
  @Matches(destinationPattern)
  @MaxLength(2000)
  redirect_url!: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Transform(({ value }) => booleanValue(value))
  @IsBoolean()
  charge_for_impression = true;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Transform(({ value }) => booleanValue(value))
  @IsBoolean()
  charge_for_click = true;

  @ApiProperty()
  @IsDateString({ strict: true })
  starts_at!: string;

  @ApiProperty()
  @IsDateString({ strict: true })
  ends_at!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(64)
  placement_id!: string;

  @ApiPropertyOptional({ enum: ['PATCH'] })
  @IsOptional()
  @IsIn(['PATCH'])
  _method?: 'PATCH';
}

export class AdvertisementDeleteDto {
  @ApiPropertyOptional({ enum: ['DELETE'] })
  @IsOptional()
  @IsIn(['DELETE'])
  _method?: 'DELETE';
}

export class AdvertisementPlacementItemDto {
  @ApiProperty()
  @IsString()
  @MaxLength(64)
  ads_place_id!: string;

  @ApiPropertyOptional({ default: 1 })
  @Transform(({ value }) => Number(value ?? 1))
  @IsInt()
  @Min(1)
  @Max(10000)
  display_order = 1;

  @ApiPropertyOptional({ default: true })
  @Transform(({ value }) => booleanValue(value))
  @IsBoolean()
  is_active = true;
}

export class AdvertisementPlacementsDto {
  @ApiProperty({ type: [AdvertisementPlacementItemDto] })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => AdvertisementPlacementItemDto)
  ads_places!: AdvertisementPlacementItemDto[];
}

export class AdvertisementVideoItemDto {
  @ApiProperty()
  @IsString()
  @MaxLength(64)
  video_id!: string;

  @ApiPropertyOptional({ default: 10 })
  @Transform(({ value }) => Number(value ?? 10))
  @IsInt()
  @Min(1)
  @Max(60)
  display_time = 10;

  @ApiPropertyOptional({ default: 1 })
  @Transform(({ value }) => Number(value ?? 1))
  @IsInt()
  @Min(1)
  @Max(10000)
  display_order = 1;

  @ApiPropertyOptional({ default: true })
  @Transform(({ value }) => booleanValue(value))
  @IsBoolean()
  is_active = true;
}

export class AdvertisementVideosDto {
  @ApiProperty({ type: [AdvertisementVideoItemDto] })
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => AdvertisementVideoItemDto)
  videos!: AdvertisementVideoItemDto[];
}

export class AdvertisementDepositDto {
  @ApiProperty({ minimum: 1 })
  @Transform(({ value }) => Number(value))
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(100000)
  amount!: number;
}

export class AdvertisementLedgerQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['credit', 'debit', '1', '2'] })
  @IsOptional()
  @IsIn(['credit', 'debit', '1', '2'])
  type?: 'credit' | 'debit' | '1' | '2';

  @ApiPropertyOptional({
    enum: ['deposit', 'click', 'impression', '1', '2', '3'],
  })
  @IsOptional()
  @IsIn(['deposit', 'click', 'impression', '1', '2', '3'])
  action?: 'deposit' | 'click' | 'impression' | '1' | '2' | '3';
}

export class AdvertisementVideoQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;
}
