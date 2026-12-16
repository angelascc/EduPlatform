import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUser as AuthUser } from '../auth/interfaces/current-user.interface';
import { FindCommercialHistoryQueryDto } from './dto/find-commercial-history-query.dto';
import { CommercialHistoryService } from './commercial-history.service';

@Controller('commercial-history')
export class CommercialHistoryController {
  constructor(private readonly history: CommercialHistoryService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: FindCommercialHistoryQueryDto,
  ) {
    return this.history.list(query, user.id);
  }
}
