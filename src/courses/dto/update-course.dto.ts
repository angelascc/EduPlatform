import { PartialType } from '@nestjs/mapped-types';
import { IsEnum, ValidateIf } from 'class-validator';
import { CourseStatus } from '../../generated/enums';
import { CreateCourseDto } from './create-course.dto';

export class UpdateCourseDto extends PartialType(CreateCourseDto, {
  skipNullProperties: false,
}) {
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsEnum(CourseStatus)
  status?: CourseStatus;
}
