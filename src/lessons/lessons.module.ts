import { Module } from '@nestjs/common';

import { LessonsController } from './lessons.controller';
import { LessonsService } from './lessons.service';
import { AccessModule } from '../common/access.module';

@Module({
  imports: [AccessModule],
  controllers: [LessonsController],
  providers: [LessonsService],
})
export class LessonsModule {}