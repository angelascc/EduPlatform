import { Module } from '@nestjs/common';
import { CommercialHistoryController } from './commercial-history.controller';
import { CommercialHistoryService } from './commercial-history.service';

@Module({
  controllers: [CommercialHistoryController],
  providers: [CommercialHistoryService],
})
export class CommercialHistoryModule {}
