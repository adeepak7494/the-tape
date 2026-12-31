import { ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class NewsletterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MaxLength(120)
  source!: string;
}

export class TrialDto {
  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  password?: string;

  @IsString()
  @MaxLength(120)
  source!: string;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  password!: string;
}

export class SavePostDto {
  @IsString()
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  slug!: string;

  @IsString()
  @MaxLength(120)
  title!: string;

  @IsString()
  @MaxLength(200)
  dek!: string;

  @IsString()
  series!: string;

  @IsString()
  author!: string;

  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  tags!: string[];

  @IsIn(['free', 'paid'])
  access!: 'free' | 'paid';

  @IsIn(['draft', 'scheduled', 'published'])
  status!: 'draft' | 'scheduled' | 'published';

  @IsOptional()
  @IsString()
  publishedAt?: string | null;

  @IsOptional()
  @IsString()
  heroImage?: string | null;

  @IsOptional()
  @IsString()
  heroAlt?: string | null;

  @IsBoolean()
  featured!: boolean;

  @IsOptional()
  @IsString()
  seoDescription?: string | null;

  @IsString()
  body!: string;
}

export class ImportDto {
  @IsString()
  markdown!: string;
}

export class ChartDto {
  @IsString()
  id!: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  subtitle?: string;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsString()
  xLabel?: string;

  @IsOptional()
  @IsString()
  yLabel?: string;

  @IsBoolean()
  isSample!: boolean;

  @IsOptional()
  @IsString()
  source?: string;

  @IsArray()
  x!: string[];

  @IsArray()
  series!: { name: string; values: number[] }[];
}

export class CsvChartDto {
  @IsString()
  id!: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  subtitle?: string;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsString()
  xLabel?: string;

  @IsOptional()
  @IsString()
  yLabel?: string;

  @IsBoolean()
  isSample!: boolean;

  @IsOptional()
  @IsString()
  source?: string;

  @IsString()
  csv!: string;
}

export class TokenDto {
  @IsString()
  @MaxLength(2000)
  token!: string;
}

export class SetPasswordDto extends TokenDto {
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  password!: string;
}

export class EmailDto {
  @IsEmail()
  email!: string;
}
