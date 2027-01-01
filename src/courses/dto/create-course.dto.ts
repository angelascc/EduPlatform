import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsArray,
  IsInt,
  Min,
  MaxLength,
  Matches,
  ArrayUnique,
  ValidateIf,
} from 'class-validator';

export class CreateCourseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  @Matches(/^(?!new$)(?!\d+$)(?!\.{1,2}$)[^/\\?#\s]+$/i)
  slug: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price: number;

  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  categoryIds?: number[];
}
