import {
  Controller,
  Get,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { FindSalesQueryDto } from './dto/find-sales-query.dto';
import { SalesQueryDto } from './dto/sales-query.dto';
import { ReportsService } from './reports.service';

@Controller('admin/reports')
@UseGuards(RolesGuard)
@Roles('admin')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('sales')
  sales(@Query() query: FindSalesQueryDto) {
    return this.reports.sales(query);
  }

  @Get('sales.csv')
  async exportSales(@Query() query: SalesQueryDto) {
    const stream = await this.reports.exportSales(query);
    return new StreamableFile(stream, {
      type: 'text/csv; charset=utf-8',
      disposition: 'attachment; filename="sales.csv"',
    });
  }
}
