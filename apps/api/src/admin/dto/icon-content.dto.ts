import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const iconPattern =
  /^(?:fa|fas|far|fab|fa-solid|fa-regular|fa-brands)\s+fa-[a-z0-9-]+$/;
const colorPattern = /^(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export class FeatureDto {
  @ApiProperty()
  @IsString()
  @MaxLength(120)
  name!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(1000)
  description!: string;

  @ApiProperty({ example: 'fas fa-upload' })
  @IsString()
  @Matches(iconPattern)
  icon!: string;

  @ApiProperty({ example: '0077ff' })
  @IsString()
  @Matches(colorPattern)
  color!: string;

  @ApiProperty({ enum: [0, 1] })
  @Transform(({ value }) => Number(value))
  @IsIn([0, 1])
  status!: number;
}

export class SocialLinkDto {
  @ApiProperty()
  @IsString()
  @MaxLength(120)
  social_title!: string;

  @ApiProperty()
  @IsUrl({ require_protocol: true })
  @MaxLength(500)
  url!: string;

  @ApiProperty()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(0)
  @Max(9999)
  hierarchy!: number;

  @ApiProperty({ example: 'fab fa-facebook' })
  @IsString()
  @Matches(iconPattern)
  icon!: string;

  @ApiProperty({ enum: [1, 2, 3] })
  @Transform(({ value }) => Number(value))
  @IsIn([1, 2, 3])
  display!: number;

  @ApiProperty({ example: '1877f2' })
  @IsString()
  @Matches(colorPattern)
  color!: string;

  @ApiProperty({ example: '20px' })
  @IsString()
  @Matches(/^\d{1,3}(?:px|rem|em)$/)
  size!: string;

  @ApiProperty({ enum: [0, 1] })
  @Transform(({ value }) => Number(value))
  @IsIn([0, 1])
  status!: number;
}
