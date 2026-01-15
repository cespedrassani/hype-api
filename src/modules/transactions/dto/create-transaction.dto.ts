import {
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  IsEnum,
  IsOptional,
  IsObject,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TransactionType } from '../transaction.entity';

export class CreateTransactionDto {
  @ApiProperty({
    description: 'Identificador único da transação (chave de idempotência)',
    example: 'payment-123-20250113',
    maxLength: 255,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  externalId: string;

  @ApiProperty({
    description: 'Tipo da transação',
    enum: TransactionType,
    example: TransactionType.CREDIT,
  })
  @IsNotEmpty()
  @IsEnum(TransactionType)
  type: TransactionType;

  @ApiProperty({
    description: 'Valor da transação em reais',
    example: 100.5,
    minimum: 0.01,
  })
  @IsNotEmpty()
  @IsNumber()
  @IsPositive()
  amount: number;

  @ApiProperty({
    description: 'Descrição ou motivo da transação',
    example: 'Pagamento de compra',
    maxLength: 500,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(500)
  description: string;

  @ApiPropertyOptional({
    description: 'ID da origem da transação (conta, cartão, etc)',
    example: 'account-456',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  sourceId?: string;

  @ApiPropertyOptional({
    description: 'ID do destino da transação (beneficiário, conta, etc)',
    example: 'merchant-789',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  destinationId?: string;

  @ApiPropertyOptional({
    description: 'Metadados adicionais em formato JSON',
    example: { orderId: '123', customerId: '456' },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
