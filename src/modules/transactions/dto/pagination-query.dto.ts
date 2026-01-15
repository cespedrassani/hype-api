import { Type } from 'class-transformer';
import { IsOptional, IsInt, Min, Max, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TransactionStatus, TransactionType } from '../transaction.entity';

export class PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Número da página',
    example: 1,
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Quantidade de itens por página',
    example: 50,
    minimum: 1,
    maximum: 100,
    default: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 50;

  @ApiPropertyOptional({
    description: 'Filtrar por status da transação',
    enum: TransactionStatus,
    example: TransactionStatus.COMPLETED,
  })
  @IsOptional()
  @IsEnum(TransactionStatus, { message: 'Status inválido. Use: pending, completed ou failed' })
  status?: TransactionStatus;

  @ApiPropertyOptional({
    description: 'Filtrar por tipo da transação',
    enum: TransactionType,
    example: TransactionType.CREDIT,
  })
  @IsOptional()
  @IsEnum(TransactionType, { message: 'Tipo inválido. Use: credit ou debit' })
  type?: TransactionType;
}
