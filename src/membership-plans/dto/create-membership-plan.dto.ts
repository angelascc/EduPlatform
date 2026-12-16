import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { MembershipPlanStatus } from '../../generated/enums';

export class CreateMembershipPlanDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(160)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99_999_999.99)
  price: number;

  @IsInt()
  @Min(1)
  @Max(3650)
  durationDays: number;

  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsEnum(MembershipPlanStatus)
  status?: MembershipPlanStatus;

  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(2147483647, { each: true })
  courseIds: number[];
}
