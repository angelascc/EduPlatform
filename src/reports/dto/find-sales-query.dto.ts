import { IntersectionType } from '@nestjs/mapped-types';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { SalesQueryDto } from './sales-query.dto';

export class FindSalesQueryDto extends IntersectionType(
  PaginationQueryDto,
  SalesQueryDto,
) {}
