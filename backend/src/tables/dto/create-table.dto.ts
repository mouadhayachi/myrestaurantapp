import { IsNotEmpty, IsNumber, IsMongoId, IsBoolean, IsOptional } from 'class-validator';

export class CreateTableDto {
  @IsMongoId()
  @IsNotEmpty()
  branchId!: string; // Added '!'

  @IsNumber()
  @IsNotEmpty()
  tableNumber!: number; // Added '!'

  @IsNumber()
  @IsNotEmpty()
  capacity!: number; // Added '!'

  @IsBoolean()
  @IsOptional()
  isActive: boolean = true; // Default value fixes the error
}