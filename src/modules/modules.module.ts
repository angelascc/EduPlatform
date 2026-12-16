
import { Module } from '@nestjs/common';

import { ModulesController } from './modules.controller';
import { ModulesService } from './modules.service';
import { AccessModule } from '../common/access.module';

@Module({
  imports: [AccessModule],
  controllers: [ModulesController],
  providers: [ModulesService],
})
export class ModulesModule {}