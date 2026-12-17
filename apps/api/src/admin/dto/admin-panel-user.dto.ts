import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const toBoolean = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value === 'true' || value === '1' : value;

export class AdminPanelUserDuplicateDto {
  @ApiProperty()
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @ApiProperty({ enum: ['4', '5'] })
  @Transform(({ value }) => String(value))
  @IsIn(['4', '5'])
  user_type!: '4' | '5';
}

export class AdminPanelUserMutationDto {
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

  @ApiProperty()
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @ApiPropertyOptional({ example: '+1' })
  @IsOptional()
  @IsString()
  @Matches(/^\+[1-9][0-9]{0,3}$/)
  ccode?: string;

  @ApiPropertyOptional({ example: '8085550142' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{6,18}$/)
  mobile?: string;

  @ApiProperty({ enum: ['agent', 'advertisers'] })
  @Transform(({ value }) => String(value).toLowerCase())
  @IsIn(['agent', 'advertisers'])
  user_type!: 'agent' | 'advertisers';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  profession_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(180)
  occupation?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/[a-z]/, { message: 'password needs a lowercase letter' })
  @Matches(/[A-Z]/, { message: 'password needs an uppercase letter' })
  @Matches(/[0-9]/, { message: 'password needs a number' })
  @Matches(/[^a-zA-Z0-9]/, {
    message: 'password needs a special character',
  })
  password?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  password_confirmation?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  update_existing?: boolean;
}
