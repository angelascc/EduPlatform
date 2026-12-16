import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { FindAuditLogsQueryDto } from './dto/find-audit-logs-query.dto';
import { AuditService } from './audit.service';

@Controller('admin/audit')
@UseGuards(RolesGuard)
@Roles('admin')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(@Query() query: FindAuditLogsQueryDto) {
    return this.audit.list(query);
  }
}
