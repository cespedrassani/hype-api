import { Repository, QueryFailedError, FindOptionsWhere } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Logger } from '../../common/logger/logger.service';
import { Transaction, TransactionStatus, TransactionType } from './transaction.entity';

export interface TransactionFilters {
  status?: TransactionStatus;
  type?: TransactionType;
}

@Injectable()
export class TransactionsRepository {
  constructor(
    @InjectRepository(Transaction)
    private readonly repository: Repository<Transaction>,
    private readonly logger: Logger
  ) {
    this.logger.setContext(TransactionsRepository.name);
  }

  async findByExternalId(externalId: string): Promise<Transaction | null> {
    const transaction = await this.repository.findOne({
      where: { externalId },
    });

    this.logger.logQueryByExternalId({
      externalId,
      found: transaction !== null,
    });

    return transaction;
  }

  async findById(id: string): Promise<Transaction | null> {
    const transaction = await this.repository.findOne({
      where: { id },
    });

    this.logger.logQueryById({
      transactionId: id,
      found: transaction !== null,
    });

    return transaction;
  }

  async findAll(
    page: number = 1,
    limit: number = 50,
    filters?: TransactionFilters
  ): Promise<{ data: Transaction[]; total: number }> {
    const skip = (page - 1) * limit;

    const where: FindOptionsWhere<Transaction> = {};

    if (filters?.status) {
      where.status = filters.status;
    }

    if (filters?.type) {
      where.type = filters.type;
    }

    const [data, total] = await this.repository.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip,
      take: limit,
    });

    return { data, total };
  }

  async create(transactionData: Partial<Transaction>): Promise<Transaction> {
    try {
      const transaction = this.repository.create(transactionData);
      return this.repository.save(transaction);
    } catch (error) {
      if (!this.isUniqueConstraintError(error)) {
        this.logger.logDatabaseConstraintError({
          errorCode: error.driverError?.code || error.code,
          constraint: error.driverError?.constraint,
          table: error.driverError?.table,
          externalId: transactionData.externalId,
        });
      }
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    const transaction = await this.repository.findOne({ where: { id } });

    if (!transaction) {
      throw new Error(`Transação ${id} não encontrada`);
    }

    await this.repository.softDelete(id);

    this.logger.logSoftDelete({
      transactionId: id,
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  isUniqueConstraintError(error: any): boolean {
    return error instanceof QueryFailedError && error.driverError?.code === '23505';
  }
}
