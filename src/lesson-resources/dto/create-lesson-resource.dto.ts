import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsString,
  IsUrl,
  MaxLength,
  ValidateIf,
} from 'class-validator';

import { LessonResourceType } from '../../generated/client';

export class CreateLessonResourceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsString()
  @IsNotEmpty()
  @IsUrl()
  url: string;

  @IsEnum(LessonResourceType)
  type: LessonResourceType;

  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsBoolean()
  downloadable?: boolean;
}
