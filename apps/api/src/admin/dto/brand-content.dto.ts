import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const imageSourcePattern =
  /^(?:\/\S+|https?:\/\/\S+|data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+)$/i;

export class TrustedBrandDto {
  @ApiProperty()
  @IsString()
  @MaxLength(160)
  title!: string;

  @ApiProperty({ example: 'trusted-hawaii-partner' })
  @IsString()
  @Matches(slugPattern)
  @MaxLength(180)
  slug!: string;

  @ApiPropertyOptional({ description: 'Local, HTTP(S), or image data URL' })
  @IsOptional()
  @IsString()
  @Matches(imageSourcePattern)
  @MaxLength(2_500_000)
  photo?: string;

  @ApiProperty({ enum: [0, 1] })
  @Transform(({ value }) => Number(value))
  @IsIn([0, 1])
  status!: number;
}

export class PartnerDto {
  @ApiProperty()
  @IsString()
  @MaxLength(160)
  name!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(1200)
  short_desc!: string;

  @ApiPropertyOptional({ description: 'Local, HTTP(S), or image data URL' })
  @IsOptional()
  @IsString()
  @Matches(imageSourcePattern)
  @MaxLength(2_500_000)
  logo?: string;

  @ApiProperty({ enum: [0, 1] })
  @Transform(({ value }) => Number(value))
  @IsIn([0, 1])
  status!: number;
}

export class ReleaseNoteDto {
  @ApiProperty()
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiProperty({ example: 'v1.4.0' })
  @IsString()
  @MaxLength(80)
  version_name!: string;

  @ApiProperty({ example: 'version-1-4-0' })
  @IsString()
  @Matches(slugPattern)
  @MaxLength(180)
  slug!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(20_000)
  details!: string;

  @ApiProperty({ enum: [0, 1] })
  @Transform(({ value }) => Number(value))
  @IsIn([0, 1])
  status!: number;
}
