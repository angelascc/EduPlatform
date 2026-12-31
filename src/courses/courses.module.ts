import { Module } from '@nestjs/common';
import { CourseMediaController } from './course-media.controller';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';

@Module({
  controllers: [CoursesController, CourseMediaController],
  providers: [CoursesService]
})
export class CoursesModule {}
