import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const mediaSourcePattern =
  /^(?:https?:\/\/\S+|\/\S+|data:(?:image|video)\/(?:png|jpeg|jpg|webp|gif|mp4|webm);base64,[A-Za-z0-9+/=]+)$/i;

const stringArray = (value: unknown): string[] => {
  if (value == null || value === '') return [];
  return (Array.isArray(value) ? value : [value])
    .flatMap((item) => String(item).split(','))
    .map((item) => item.trim())
    .filter(Boolean);
};

const numberArray = (value: unknown): number[] =>
  stringArray(value).map((item) => Number(item));

export class AdminVideoListQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @Transform(({ value }) => Number(value ?? 1))
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 8 })
  @Transform(({ value }) => Number(value ?? 8))
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 8;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(240)
  location?: string;

  @ApiPropertyOptional({ type: [Number], enum: [1, 2, 3] })
  @IsOptional()
  @Transform(({ value }) => numberArray(value))
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  @IsIn([1, 2, 3], { each: true })
  'user_type_ids[]'?: number[];
}

export class AdminVideoMutationDto {
  @ApiPropertyOptional({ enum: [1], default: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @IsIn([1])
  channel_id = 1;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ example: '08:42' })
  @Transform(({ value }) => String(value))
  @IsString()
  @MinLength(1)
  @MaxLength(24)
  duration!: string;

  @ApiProperty()
  @IsString()
  @Matches(mediaSourcePattern, {
    message: 'video_url must be an HTTPS URL or an application media path',
  })
  @MaxLength(2000)
  video_url!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  description!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(mediaSourcePattern, {
    message: 'video_image must be an image URL, path, or supported data URI',
  })
  @MaxLength(3_000_000)
  video_image?: string;

  @ApiPropertyOptional({ description: 'Source-compatible thumbnail field' })
  @IsOptional()
  @IsString()
  @Matches(mediaSourcePattern, {
    message: 'image must be an image URL, path, or supported data URI',
  })
  @MaxLength(3_000_000)
  image?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(({ value }) => stringArray(value))
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  tag_ids?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(({ value }) => stringArray(value))
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  category_ids?: string[];

  @ApiPropertyOptional({ type: [Number], enum: [1, 2, 3] })
  @IsOptional()
  @Transform(({ value }) => numberArray(value))
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  @IsIn([1, 2, 3], { each: true })
  user_type_ids?: number[];

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber({ maxDecimalPlaces: 15 })
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsNumber({ maxDecimalPlaces: 15 })
  @Min(-180)
  @Max(180)
  longitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @ApiPropertyOptional({ enum: ['PATCH'] })
  @IsOptional()
  @IsIn(['PATCH'])
  _method?: 'PATCH';
}
