import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class FindCategoriesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['true', 'false'])
  includeInactive?: string;
}
