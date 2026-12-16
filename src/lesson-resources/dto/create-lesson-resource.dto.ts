import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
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

  @IsOptional()
  @IsBoolean()
  downloadable?: boolean;
}