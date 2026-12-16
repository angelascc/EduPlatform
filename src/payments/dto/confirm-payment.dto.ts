import { IsNumber, Matches, Max, Min } from 'class-validator';

export class ConfirmPaymentDto {
  @Matches(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,119}$/)
  transactionReference: string;

  @Matches(/^[A-Z]{3}$/)
  currency: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99_999_999.99)
  amount: number;
}
