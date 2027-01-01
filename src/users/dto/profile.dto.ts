import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';

function OptionalText(limit: number) {
  return (target: object, key: string) => {
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim() || null : value,
    )(target, key);
    IsOptional()(target, key);
    IsString()(target, key);
    MaxLength(limit)(target, key);
  };
}

const socialUrl = {
  protocols: ['https', 'http'],
  require_protocol: true,
  disallow_auth: true,
};

export class ProfileDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(80)
  name: string;

  @OptionalText(80)
  lastName?: string | null;

  @OptionalText(80)
  maidenName?: string | null;

  @OptionalText(30)
  @Matches(/^[a-zA-Z0-9._-]{3,30}$/)
  username?: string | null;

  @OptionalText(10)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  birthday?: string | null;

  @OptionalText(100)
  jobTitle?: string | null;

  @OptionalText(1000)
  bio?: string | null;

  @OptionalText(500)
  @IsUrl(socialUrl)
  linkedin?: string | null;

  @OptionalText(500)
  @IsUrl(socialUrl)
  instagram?: string | null;

  @OptionalText(500)
  @IsUrl(socialUrl)
  facebook?: string | null;

  @OptionalText(500)
  @IsUrl(socialUrl)
  github?: string | null;
}
