import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { PaymentStatus } from '../../generated/enums';

export class AdminPaymentsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @IsEnum(PaymentStatus)
  status?: PaymentStatus;

  @IsOptional()
  @IsString()
  provider?: string;

  @IsIn([
    'id',
    'name',
    'email',
    'purchaseId',
    'amount',
    'status',
    'provider',
    'createdAt',
    'paidAt',
  ])
  sort = 'id';

  @IsIn(['asc', 'desc'])
  direction: 'asc' | 'desc' = 'desc';
}
