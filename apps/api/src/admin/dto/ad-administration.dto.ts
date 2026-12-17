import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class AdPlacementListDto {
  @ApiPropertyOptional({ default: 1 })
  @Transform(({ value }) => Number(value ?? 1))
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 10 })
  @Transform(({ value }) => Number(value ?? 10))
  @IsInt()
  @Min(1)
  @Max(100)
  length = 10;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  search?: string;
}

export class AdPlacementDto {
  @ApiProperty()
  @IsString()
  @MaxLength(160)
  name!: string;

  @ApiProperty({ example: 'dashboard-top-banner' })
  @IsString()
  @Matches(slugPattern)
  @MaxLength(180)
  slug!: string;

  @ApiProperty({ enum: [0, 1] })
  @Transform(({ value }) => Number(value))
  @IsIn([0, 1])
  status!: number;

  @ApiPropertyOptional({ enum: ['PATCH'] })
  @IsOptional()
  @IsIn(['PATCH'])
  _method?: 'PATCH';
}

export class AdPlacementDeleteDto {
  @ApiPropertyOptional({ enum: ['DELETE'] })
  @IsOptional()
  @IsIn(['DELETE'])
  _method?: 'DELETE';
}

export class AdSettingsDto {
  @ApiProperty({ example: 0.75 })
  @Transform(({ value }) => Number(value))
  @IsNumber({ maxDecimalPlaces: 5 })
  @Min(0)
  @Max(100000)
  cpc_value!: number;

  @ApiProperty({ example: 8 })
  @Transform(({ value }) => Number(value))
  @IsNumber({ maxDecimalPlaces: 5 })
  @Min(0)
  @Max(100000)
  cpm_value!: number;
}
