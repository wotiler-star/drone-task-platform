import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateReviewDto {
  @IsString() @IsNotEmpty() taskId: string;
  @IsString() @IsNotEmpty() pilotId: string;
  @IsString() @IsNotEmpty() authorName: string;
  @IsNumber() @Min(0) @Max(5) rating: number;
  @IsString() @IsNotEmpty() comment: string;
  @IsOptional() @IsInt() @Min(0) @Max(5) quality?: number;
  @IsOptional() @IsInt() @Min(0) @Max(5) punctuality?: number;
  @IsOptional() @IsInt() @Min(0) @Max(5) communication?: number;
}
