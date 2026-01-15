import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transaction, TransactionStatus, TransactionType } from '../transaction.entity';

export class TransactionResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: 'payment-123-20250113' })
  externalId: string;

  @ApiProperty({ enum: TransactionType, example: TransactionType.CREDIT })
  type: TransactionType;

  @ApiProperty({ example: '100.50' })
  amount: string;

  @ApiProperty({ example: 'Pagamento de compra' })
  description: string;

  @ApiProperty({ enum: TransactionStatus, example: TransactionStatus.COMPLETED })
  status: TransactionStatus;

  @ApiPropertyOptional({ example: 'account-456' })
  sourceId?: string;

  @ApiPropertyOptional({ example: 'merchant-789' })
  destinationId?: string;

  @ApiPropertyOptional({ example: { orderId: '123' } })
  metadata?: Record<string, unknown>;

  @ApiProperty({ example: '2025-01-13T10:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2025-01-13T10:00:00.000Z' })
  updatedAt: Date;

  @ApiPropertyOptional({ example: '2025-01-13T10:00:00.000Z' })
  processedAt?: Date;

  constructor(transaction: Transaction) {
    this.id = transaction.id;
    this.externalId = transaction.externalId;
    this.type = transaction.type;
    this.amount = transaction.amount.toString();
    this.description = transaction.description;
    this.status = transaction.status;
    this.sourceId = transaction.sourceId;
    this.destinationId = transaction.destinationId;
    this.metadata = transaction.metadata;
    this.createdAt = transaction.createdAt;
    this.updatedAt = transaction.updatedAt;
    this.processedAt = transaction.processedAt;
  }
}

export class TransactionListResponseDto {
  @ApiProperty({ type: [TransactionResponseDto] })
  data: TransactionResponseDto[];

  @ApiProperty({
    example: {
      page: 1,
      limit: 50,
      total: 100,
      totalPages: 2,
    },
  })
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };

  constructor(transactions: Transaction[], total: number, page: number, limit: number) {
    this.data = transactions.map((t) => new TransactionResponseDto(t));
    this.pagination = {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }
}

export class ConflictResponseDto {
  statusCode: number;
  message: string;
  existingTransactionId?: string;
  detectedBy?: string;
  timestamp: string;

  constructor(message: string, existingTransactionId?: string, detectedBy?: string) {
    this.statusCode = 409;
    this.message = message;
    this.existingTransactionId = existingTransactionId;
    this.detectedBy = detectedBy;
    this.timestamp = new Date().toISOString();
  }
}

export class ErrorResponseDto {
  statusCode: number;
  message: string | string[];
  error?: string;
  timestamp: string;
  path?: string;

  constructor(statusCode: number, message: string | string[], error?: string, path?: string) {
    this.statusCode = statusCode;
    this.message = message;
    this.error = error;
    this.timestamp = new Date().toISOString();
    this.path = path;
  }
}
