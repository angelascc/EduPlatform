import { IsUrl, Matches, MaxLength } from 'class-validator';

export class CreateReceiptDto {
  @Matches(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/)
  documentNumber: string;

  @IsUrl({ protocols: ['https'], require_protocol: true, disallow_auth: true })
  @MaxLength(2048)
  documentUrl: string;
}
