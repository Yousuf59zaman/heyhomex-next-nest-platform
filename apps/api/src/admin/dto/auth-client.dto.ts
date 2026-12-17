import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/;

export class AuthClientMutationDto {
  @ApiProperty({ example: 'Taylor Content' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @ApiProperty({ example: 'taylor@example.com' })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'StrongPass9' })
  @IsString()
  @Matches(strongPassword, {
    message:
      'Password must be 8-72 characters and include uppercase, lowercase, and a number',
  })
  password!: string;

  @ApiProperty({ example: 'StrongPass9' })
  @IsString()
  @MaxLength(72)
  password_confirmation!: string;
}
