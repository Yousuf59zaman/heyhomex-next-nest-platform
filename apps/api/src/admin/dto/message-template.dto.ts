import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsString, Matches, MaxLength } from 'class-validator';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

class MessageTemplateBaseDto {
  @ApiProperty()
  @IsString()
  @MaxLength(160)
  name!: string;

  @ApiProperty({ example: 'welcome-message' })
  @IsString()
  @Matches(slugPattern)
  @MaxLength(180)
  slug!: string;

  @ApiProperty({ enum: [0, 1] })
  @Transform(({ value }) => Number(value))
  @IsIn([0, 1])
  status!: number;
}

export class EmailTemplateDto extends MessageTemplateBaseDto {
  @ApiProperty()
  @IsString()
  @MaxLength(240)
  email_subject!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(30_000)
  email_body!: string;
}

export class SmsTemplateDto extends MessageTemplateBaseDto {
  @ApiProperty()
  @IsString()
  @MaxLength(1600)
  sms_body!: string;
}
