import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const imageSourcePattern =
  /^(?:\/\S+|https?:\/\/\S+|data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+)$/i;

const requiredText = (maximum: number) => ({
  description: `Required text with a maximum length of ${maximum}`,
});

export class SeoMetaDto {
  @ApiProperty(requiredText(180))
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  title!: string;

  @ApiProperty(requiredText(1000))
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  description!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  og_title!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  og_description!: string;

  @ApiPropertyOptional({ description: 'Local, HTTP(S), or image data URL' })
  @IsOptional()
  @IsString()
  @Matches(imageSourcePattern)
  @MaxLength(2_500_000)
  og_image?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  og_image_alt!: string;

  @ApiProperty()
  @IsUrl({ require_protocol: true, require_tld: false })
  @MaxLength(500)
  og_url!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  og_type!: string;

  @ApiProperty()
  @IsString()
  @Matches(/^[a-z]{2}_[A-Z]{2}$/)
  og_locale!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  twitter_card!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  twitter_title!: string;

  @ApiProperty()
  @IsString()
  @Matches(/^@[A-Za-z0-9_]{1,30}$/)
  twitter_site!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  twitter_description!: string;

  @ApiPropertyOptional({ description: 'Local, HTTP(S), or image data URL' })
  @IsOptional()
  @IsString()
  @Matches(imageSourcePattern)
  @MaxLength(2_500_000)
  twitter_image?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  twitter_image_alt!: string;

  @ApiProperty()
  @IsString()
  @Matches(/^@[A-Za-z0-9_]{1,30}$/)
  twitter_creator!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  keywords!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  robots!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  author!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  publisher!: string;

  @ApiProperty()
  @IsUrl({ require_protocol: true, require_tld: false })
  @MaxLength(500)
  canonical!: string;

  @ApiProperty()
  @IsString()
  @Matches(slugPattern)
  @MaxLength(180)
  slug!: string;

  @ApiProperty({ enum: [0, 1] })
  @Transform(({ value }) => Number(value))
  @IsIn([0, 1])
  status!: number;
}
