import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const toBoolean = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return value;
  return typeof value === 'boolean'
    ? value
    : value === 'true' || value === 1 || value === '1';
};

const imageSourcePattern =
  /^(?:\/\S+|https?:\/\/\S+|data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+)$/i;

export class MenuOrderNodeDto {
  @ApiProperty()
  @IsString()
  @MaxLength(120)
  id!: string;

  @ApiPropertyOptional({ type: () => [MenuOrderNodeDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MenuOrderNodeDto)
  children?: MenuOrderNodeDto[];
}

export class MenuOrderDto {
  @ApiProperty({ type: () => [MenuOrderNodeDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MenuOrderNodeDto)
  items!: MenuOrderNodeDto[];
}

export class MenuStatusDto {
  @ApiProperty()
  @IsString()
  @MaxLength(120)
  id!: string;

  @ApiProperty()
  @Transform(toBoolean)
  @IsBoolean()
  status!: boolean;
}

export class AdminMenuMutationDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @Matches(/\S/, { message: 'node_name must contain visible text' })
  @MaxLength(160)
  node_name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  route_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(240)
  route_location?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  pid?: string | null;

  @ApiPropertyOptional({ default: 'fas fa-upload' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  icon?: string;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000)
  serials?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  status?: boolean;
}

export class FrontendMenuBuildDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  position_id!: string;
}

export class FrontendMenuOrderDto extends MenuOrderDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  position_id!: string;
}

export class FrontendMenuMutationDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  position_id!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @Matches(/\S/, { message: 'menu_name must contain visible text' })
  @MaxLength(160)
  menu_name!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @Matches(/\S/, { message: 'path must contain visible text' })
  @MaxLength(500)
  path!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  external_url?: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @Matches(/\S/, { message: 'sgv_icon must contain visible text' })
  @MaxLength(500)
  sgv_icon!: string;

  @ApiProperty({ enum: ['internal', 'external'] })
  @IsIn(['internal', 'external'])
  linktype!: 'internal' | 'external';

  @ApiPropertyOptional({ default: 'fas fa-upload' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  icon?: string;

  @ApiPropertyOptional({ description: 'Local, HTTP(S), or image data URL' })
  @IsOptional()
  @IsString()
  @Matches(imageSourcePattern)
  @MaxLength(2_500_000)
  img?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  pid?: string | null;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000)
  serials?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  status?: boolean;
}
