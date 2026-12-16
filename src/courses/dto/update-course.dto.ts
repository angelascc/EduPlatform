
import { PartialType } from '@nestjs/mapped-types';
import {
  IsEnum,
  IsOptional,
} from 'class-validator';

import { CreateCourseDto } from './create-course.dto';

enum CourseStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export class UpdateCourseDto extends PartialType(CreateCourseDto) {
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;
}
