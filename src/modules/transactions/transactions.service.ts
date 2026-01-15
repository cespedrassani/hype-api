import { Injectable, ConflictException } from '@nestjs/common';
import { Logger } from '../../common/logger/logger.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { Transaction, TransactionStatus } from './transaction.entity';
import { TransactionsRepository, TransactionFilters } from './transactions.repository';

@Injectable()
export class TransactionsService {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly logger: Logger
  ) {
    this.logger.setContext(TransactionsService.name);
  }

  /**
   * Cria uma nova transação com garantia de idempotência.
   *
   * Estratégia:
   * 1. Fast path: Verifica se externalId já existe
   * 2. Slow path: INSERT no banco (UNIQUE constraint garante atomicidade)
   * 3. Fallback: Captura erro 23505 e retorna transação existente
   */
  async create(
    createTransactionDto: CreateTransactionDto,
    requestId?: string
  ): Promise<Transaction> {
    const { externalId, type, amount, description, sourceId, destinationId, metadata } =
      createTransactionDto;

    this.logger.logTransactionAttempt({
      externalId,
      type,
      amount,
      requestId,
    });

    const existingTransaction = await this.transactionsRepository.findByExternalId(externalId);

    if (existingTransaction) {
      this.logger.logDuplicateDetected({
        externalId,
        existingTransactionId: existingTransaction.id,
        detectedBy: 'fast_path',
        requestId,
      });

      throw new ConflictException({
        message: 'Transação já processada',
        existingTransactionId: existingTransaction.id,
        detectedBy: 'fast_path',
      });
    }

    const transactionData: Partial<Transaction> = {
      externalId,
      type,
      amount,
      description,
      sourceId,
      destinationId,
      metadata,
      status: TransactionStatus.COMPLETED,
      processedAt: new Date(),
    };

    try {
      const savedTransaction = await this.transactionsRepository.create(transactionData);

      this.logger.logTransactionCreated({
        transactionId: savedTransaction.id,
        externalId: savedTransaction.externalId,
        type: savedTransaction.type,
        amount: Number(savedTransaction.amount),
        status: savedTransaction.status,
        requestId,
      });

      return savedTransaction;
    } catch (error) {
      if (this.transactionsRepository.isUniqueConstraintError(error)) {
        const existing = await this.transactionsRepository.findByExternalId(externalId);

        this.logger.logDuplicateDetected({
          externalId,
          existingTransactionId: existing?.id as string,
          detectedBy: 'database_constraint',
          requestId,
        });

        throw new ConflictException({
          message: 'Transação já processada',
          existingTransactionId: existing?.id,
          detectedBy: 'database_constraint',
        });
      }

      this.logger.logTransactionCreateError({
        externalId,
        error: error.message,
        errorCode: error.code,
        requestId,
      });

      throw error;
    }
  }

  async findAll(
    page: number = 1,
    limit: number = 50,
    requestId?: string,
    filters?: TransactionFilters
  ): Promise<{ data: Transaction[]; total: number }> {
    const result = await this.transactionsRepository.findAll(page, limit, filters);

    this.logger.logQueryList({
      count: result.data.length,
      filters,
      requestId,
    });

    return result;
  }

  async findOne(id: string, requestId?: string): Promise<Transaction | null> {
    const transaction = await this.transactionsRepository.findById(id);

    if (transaction) {
      this.logger.logTransactionFound({
        transactionId: transaction.id,
        externalId: transaction.externalId,
        requestId,
      });
    } else {
      this.logger.logTransactionNotFound({
        transactionId: id,
        requestId,
      });
    }

    return transaction;
  }

  async delete(id: string): Promise<void> {
    await this.transactionsRepository.delete(id);
  }

  async findByExternalId(externalId: string): Promise<Transaction | null> {
    return this.transactionsRepository.findByExternalId(externalId);
  }
}
