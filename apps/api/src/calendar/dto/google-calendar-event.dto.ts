import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional, IsString, MaxLength } from 'class-validator';

export class GoogleCalendarEventDto {
  @ApiProperty()
  @IsString()
  @MaxLength(180)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string;

  @ApiProperty()
  @IsISO8601()
  start!: string;

  @ApiProperty()
  @IsISO8601()
  end!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(80)
  timezone!: string;

  @ApiProperty()
  @IsString()
  lead_id!: string;
}
