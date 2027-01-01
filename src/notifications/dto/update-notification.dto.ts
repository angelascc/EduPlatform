import {
  IsArray,
  ArrayUnique,
  ArrayMaxSize,
  IsIn,
  ValidateIf,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class UpdateNotificationDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(160)
  title!: string;

  @IsString()
  @MaxLength(2000)
  message!: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['PLATFORM', 'EMAIL', 'SMS'])
  channel?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(3)
  @IsIn(['admin', 'teacher', 'user'], { each: true })
  roles?: string[];

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  userId?: string;
}
