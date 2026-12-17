import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateLeadDto {
  @ApiProperty()
  @IsString()
  agent_id!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  property_id?: string;

  @ApiProperty()
  @IsString()
  @MaxLength(180)
  subject!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  message?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601()
  scheduled_at?: string;
}
