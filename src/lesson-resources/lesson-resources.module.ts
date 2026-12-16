import { Module } from '@nestjs/common';

import { LessonResourcesController } from './lesson-resources.controller';
import { LessonResourcesService } from './lesson-resources.service';
import { AccessModule } from '../common/access.module';

@Module({
  imports: [AccessModule],
  controllers: [LessonResourcesController],
  providers: [LessonResourcesService],
})
export class LessonResourcesModule {}