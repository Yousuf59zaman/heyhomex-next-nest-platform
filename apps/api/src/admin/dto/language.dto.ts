import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class LanguageDto {
  @ApiProperty()
  @IsString()
  @MaxLength(80)
  language_name!: string;

  @ApiPropertyOptional({ enum: [0, 1], default: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsIn([0, 1])
  status = 1;
}
