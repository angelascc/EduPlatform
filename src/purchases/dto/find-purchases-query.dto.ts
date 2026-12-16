import { IsEnum, ValidateIf } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { PurchaseStatus } from '../../generated/enums';

export class FindPurchasesQueryDto extends PaginationQueryDto {
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsEnum(PurchaseStatus)
  status?: PurchaseStatus;
}
