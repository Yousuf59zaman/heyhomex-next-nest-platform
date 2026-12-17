import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type, type TransformFnParams } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { AdminListDto } from '../../admin/dto/admin-list.dto';

const toNumber = ({ value }: TransformFnParams) => Number(value);

export class AdminBillingListDto extends AdminListDto {
  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  paginate = true;
}

export class PlanFeatureDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  feature!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(600)
  description!: string;

  @ApiProperty({ enum: [0, 1] })
  @Transform(toNumber)
  @IsIn([0, 1])
  is_included!: number;
}

export class PlanPriceDto {
  @ApiProperty({ enum: ['monthly', 'yearly'] })
  @IsIn(['monthly', 'yearly'])
  billing_cycle!: 'monthly' | 'yearly';

  @ApiProperty()
  @Transform(toNumber)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  price!: number;

  @ApiProperty()
  @Transform(toNumber)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  discount!: number;

  @ApiProperty()
  @Transform(toNumber)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  final_price!: number;
}

export class PlanDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug must contain lowercase letters, numbers, and hyphens only',
  })
  slug!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  description!: string;

  @ApiProperty({ enum: [0, 1] })
  @Transform(toNumber)
  @IsIn([0, 1])
  status!: number;

  @ApiProperty({ type: [PlanFeatureDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PlanFeatureDto)
  features!: PlanFeatureDto[];

  @ApiProperty({ type: [PlanPriceDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PlanPriceDto)
  prices!: PlanPriceDto[];
}

const parseGatewayParams = ({ value }: TransformFnParams) => {
  const rawValue: unknown = value;
  if (typeof rawValue !== 'string') return rawValue;
  try {
    const parsed: unknown = JSON.parse(rawValue);
    return parsed;
  } catch {
    return rawValue;
  }
};

export class PaymentGatewayDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ type: 'object', additionalProperties: { type: 'string' } })
  @Transform(parseGatewayParams)
  @IsObject()
  param!: Record<string, unknown>;

  @ApiProperty({ enum: [0, 1] })
  @Transform(toNumber)
  @IsIn([0, 1])
  status!: number;
}
