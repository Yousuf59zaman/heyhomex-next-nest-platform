import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoleSlug } from '@prisma/client';
import { Transform, Type, type TransformFnParams } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

const citizenRoles = [
  RoleSlug.KAMAINA,
  RoleSlug.MILITARY,
  RoleSlug.INVESTOR,
] as const;

const normalizeEmail = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class BeginEmailChallengeDto {
  @ApiProperty({ example: 'new.member@example.com' })
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class VerifyEmailChallengeDto extends BeginEmailChallengeDto {
  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;
}

export class RegisterCitizenDto {
  @ApiProperty()
  @IsString()
  @MaxLength(2048)
  registration_token!: string;

  @ApiProperty({ example: 'Avery' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  first_name!: string;

  @ApiProperty({ example: 'Reed' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  last_name!: string;

  @ApiProperty({ example: 'SecurePass123!' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/, {
    message:
      'Password must include uppercase, lowercase, number, and special characters',
  })
  password!: string;

  @ApiProperty({ enum: citizenRoles })
  @IsIn(citizenRoles)
  role!: RoleSlug;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  profession?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(8)
  country_code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;
}

export class OnboardingAnswerDto {
  @ApiProperty()
  @IsString()
  question_id!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  answer_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  answer_text?: string;
}

export class CompleteOnboardingDto {
  @ApiProperty({ type: [OnboardingAnswerDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => OnboardingAnswerDto)
  answers!: OnboardingAnswerDto[];
}

export class CompletePasswordResetDto {
  @ApiProperty()
  @IsString()
  @MaxLength(2048)
  reset_token!: string;

  @ApiProperty({ example: 'SecurePass123!' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/, {
    message:
      'Password must include uppercase, lowercase, number, and special characters',
  })
  password!: string;
}

export class GoogleAuthorizationQueryDto {
  @ApiPropertyOptional({ enum: citizenRoles })
  @IsOptional()
  @IsIn(citizenRoles)
  role: RoleSlug = RoleSlug.KAMAINA;
}
export class GoogleCallbackDto {
  @ApiProperty()
  @IsString()
  @MaxLength(4096)
  code!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(4096)
  state!: string;
}
