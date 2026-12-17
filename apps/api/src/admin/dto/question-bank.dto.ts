import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const booleanValue = (value: unknown) =>
  value === true || value === 1 || value === '1' || value === 'true';

const numberArray = (value: unknown) =>
  Array.isArray(value) ? value.map((item) => Number(item)) : value;

export class QuestionBankMutationDto {
  @ApiProperty()
  @IsString()
  @MaxLength(64)
  question_group_id!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(500)
  question_text!: string;

  @ApiProperty({ enum: [0, 1] })
  @Transform(({ value }) => booleanValue(value))
  @IsBoolean()
  is_active!: boolean;

  @ApiProperty({ type: [String], minItems: 1, maxItems: 3 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  answers!: string[];

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @Transform(({ value }) => numberArray(value))
  @IsArray()
  @ArrayMaxSize(3)
  @IsInt({ each: true })
  @Min(1, { each: true })
  user_type_id?: number[];

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @Transform(({ value }) => numberArray(value))
  @IsArray()
  @ArrayMaxSize(3)
  @IsNumber({}, { each: true })
  @Min(0, { each: true })
  minimum_amount?: number[];

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @Transform(({ value }) => numberArray(value))
  @IsArray()
  @ArrayMaxSize(3)
  @IsNumber({}, { each: true })
  @Min(0, { each: true })
  maximum_amount?: number[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @MaxLength(220, { each: true })
  area?: string[];
}

export class QuestionBankOrderDto {
  @ApiProperty()
  @IsString()
  @MaxLength(64)
  question_bank_id!: string;

  @ApiProperty({ minimum: 1, maximum: 3 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3)
  show_order!: number;

  @ApiProperty({ enum: [0, 1] })
  @Transform(({ value }) => booleanValue(value))
  @IsBoolean()
  is_active!: boolean;
}
