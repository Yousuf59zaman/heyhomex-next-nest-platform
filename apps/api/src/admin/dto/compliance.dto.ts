import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ComplianceDetailDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  details?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price?: number;

  @Type(() => Number)
  @IsIn([0, 1])
  status!: 0 | 1;
}

export class ComplianceMutationDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(4096)
  images?: string;

  @IsString()
  @MinLength(5)
  @MaxLength(10_000)
  description!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug must contain lowercase letters, numbers, and hyphens only',
  })
  @MaxLength(180)
  slug!: string;

  @Type(() => Number)
  @IsIn([0, 1])
  status!: 0 | 1;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  icon!: string;

  @IsString()
  @Matches(/^[0-9a-fA-F]{6}$/, {
    message: 'Color must be a six-character hexadecimal value',
  })
  color!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  totalPrice!: number;

  @IsArray()
  @ArrayMaxSize(25)
  @ValidateNested({ each: true })
  @Type(() => ComplianceDetailDto)
  details!: ComplianceDetailDto[];
}
