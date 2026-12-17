import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const imageSourcePattern =
  /^(?:\/\S+|https?:\/\/\S+|data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+)$/i;
const videoSourcePattern =
  /^(?:\/\S+|https?:\/\/\S+|data:video\/mp4;base64,[A-Za-z0-9+/=]+)$/i;

export class ProfileUpdateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  first_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  last_name?: string;

  @ApiPropertyOptional({ nullable: true, example: '8085550142' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{6,18}$/)
  mobile?: string | null;

  @ApiPropertyOptional({ nullable: true, example: '+1' })
  @IsOptional()
  @IsString()
  @Matches(/^\+[1-9][0-9]{0,3}$/)
  ccode?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  pre_city?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  zip_code?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  profession_id?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  occupation?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  license_number?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  broker_id?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{1,10}$/)
  extension?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  about?: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Image URL or data URL' })
  @IsOptional()
  @IsString()
  @Matches(imageSourcePattern)
  @MaxLength(7_000_000)
  profile_pic?: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Image URL or data URL' })
  @IsOptional()
  @IsString()
  @Matches(imageSourcePattern)
  @MaxLength(7_000_000)
  cover_pic?: string | null;

  @ApiPropertyOptional({ type: [String], description: 'New gallery images' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @Matches(imageSourcePattern, { each: true })
  @MaxLength(7_000_000, { each: true })
  other_pic?: string[];

  @ApiPropertyOptional({ type: [String], description: 'New MP4 videos' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @Matches(videoSourcePattern, { each: true })
  @MaxLength(25_000_000, { each: true })
  profile_video?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  old_password?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/[A-Z]/, { message: 'password needs an uppercase letter' })
  @Matches(/[^a-zA-Z0-9]/, {
    message: 'password needs a special character',
  })
  password?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  password_confirmation?: string;
}
