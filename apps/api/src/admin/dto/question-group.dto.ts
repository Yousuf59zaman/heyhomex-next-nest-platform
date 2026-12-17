import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsString, MaxLength } from 'class-validator';

export class QuestionGroupDto {
  @ApiProperty()
  @IsString()
  @MaxLength(120)
  name!: string;

  @ApiProperty()
  @Transform(({ value }) => value === true || value === 1 || value === 'true')
  @IsBoolean()
  is_active!: boolean;
}
