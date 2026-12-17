import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const mediaPattern =
  /^(?:https?:\/\/\S+|\/\S+|data:(?:image\/(?:png|jpeg|jpg|webp|gif)|application\/pdf);base64,[A-Za-z0-9+/=]+)$/i;

export class CmsEventDetailDto {
  @ApiProperty()
  @IsString()
  @MaxLength(64)
  year_id!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  venue!: string;

  @ApiProperty()
  @IsDateString()
  start_date!: string;

  @ApiProperty()
  @IsDateString()
  end_date!: string;

  @ApiPropertyOptional({ enum: [0, 1], default: 0 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @IsIn([0, 1])
  status = 0;
}

export class CmsContentMutationDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(220)
  title!: string;

  @ApiProperty()
  @IsString()
  @Matches(slugPattern)
  @MaxLength(240)
  slug!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  category_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  cat_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(mediaPattern)
  @MaxLength(35_000_000)
  photo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(mediaPattern)
  @MaxLength(35_000_000)
  thumbnail_image?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50_000)
  news_dtl?: string;

  @ApiPropertyOptional({ enum: [0, 1], default: 0 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @IsIn([0, 1])
  status = 0;

  @ApiPropertyOptional({ enum: [0, 1], default: 0 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @IsIn([0, 1])
  on_headline = 0;

  @ApiPropertyOptional({ enum: [0, 1], default: 0 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @IsIn([0, 1])
  is_external = 0;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @ValidateIf((_, value: unknown) => typeof value === 'string' && value !== '')
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2000)
  external_url?: string;

  @ApiPropertyOptional({ enum: [0, 1], default: 0 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @IsIn([0, 1])
  is_seo = 0;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(220)
  client_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @ValidateIf((_, value: unknown) => typeof value === 'string' && value !== '')
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2000)
  project_url?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  completion_date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  technologies?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(mediaPattern)
  @MaxLength(35_000_000)
  cover_photo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  embed_code?: string;

  @ApiPropertyOptional({ type: [CmsEventDetailDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CmsEventDetailDto)
  details?: CmsEventDetailDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  og_title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  og_description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  og_image?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  og_image_alt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  og_url?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  og_type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  og_locale?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  twitter_card?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  twitter_title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  twitter_site?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  twitter_description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  twitter_image?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  twitter_image_alt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  twitter_creator?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  keywords?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  robots?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(220)
  author?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(220)
  publisher?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  canonical?: string;
}
