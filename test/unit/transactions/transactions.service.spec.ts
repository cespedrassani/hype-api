/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/unbound-method */

import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '../../../src/common/logger/logger.service';
import {
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../../../src/modules/transactions/transaction.entity';
import { TransactionsRepository } from '../../../src/modules/transactions/transactions.repository';
import { TransactionsService } from '../../../src/modules/transactions/transactions.service';

describe('TransactionsService', () => {
  let service: TransactionsService;
  let repository: jest.Mocked<TransactionsRepository>;
  let logger: jest.Mocked<Logger>;

  const mockTransaction: Transaction = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    externalId: 'payment-001',
    type: TransactionType.CREDIT,
    amount: 100.5,
    status: TransactionStatus.COMPLETED,
    description: 'Test transaction',
    createdAt: new Date(),
    updatedAt: new Date(),
    processedAt: new Date(),
  } as Transaction;

  beforeEach(async () => {
    const mockRepository = {
      findByExternalId: jest.fn(),
      create: jest.fn(),
      isUniqueConstraintError: jest.fn(),
      findById: jest.fn(),
      findAll: jest.fn(),
    };

    const mockLogger = {
      setContext: jest.fn(),
      logTransactionAttempt: jest.fn(),
      logTransactionCreated: jest.fn(),
      logDuplicateDetected: jest.fn(),
      logTransactionCreateError: jest.fn(),
      logQueryList: jest.fn(),
      logTransactionFound: jest.fn(),
      logTransactionNotFound: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransactionsService,
        {
          provide: TransactionsRepository,
          useValue: mockRepository,
        },
        {
          provide: Logger,
          useValue: mockLogger,
        },
      ],
    }).compile();

    service = module.get<TransactionsService>(TransactionsService);
    repository = module.get(TransactionsRepository);
    logger = module.get(Logger);
  });

  describe('create', () => {
    const createDto = {
      externalId: 'payment-001',
      type: TransactionType.CREDIT,
      amount: 100.5,
      description: 'Test transaction',
    };

    it('deve criar uma nova transação com sucesso', async () => {
      repository.findByExternalId.mockResolvedValue(null);
      repository.create.mockResolvedValue(mockTransaction);

      const result = await service.create(createDto);

      expect(result).toEqual(mockTransaction);
      expect(repository.findByExternalId).toHaveBeenCalledWith('payment-001');
      expect(repository.create).toHaveBeenCalled();
      expect(logger.logTransactionCreated).toHaveBeenCalled();
    });

    it('deve retornar ConflictException se transação já existe (fast path)', async () => {
      repository.findByExternalId.mockResolvedValue(mockTransaction);

      await expect(service.create(createDto)).rejects.toThrow(ConflictException);
      expect(logger.logDuplicateDetected).toHaveBeenCalledWith(
        expect.objectContaining({ detectedBy: 'fast_path' })
      );
    });

    it('deve retornar ConflictException se houver erro de constraint no banco', async () => {
      const uniqueError = new Error('unique violation');
      (uniqueError as any).code = '23505';

      repository.findByExternalId.mockResolvedValueOnce(null);
      repository.create.mockRejectedValue(uniqueError);
      repository.isUniqueConstraintError.mockReturnValue(true);
      repository.findByExternalId.mockResolvedValueOnce(mockTransaction);

      await expect(service.create(createDto)).rejects.toThrow(ConflictException);
      expect(logger.logDuplicateDetected).toHaveBeenCalledWith(
        expect.objectContaining({ detectedBy: 'database_constraint' })
      );
    });
  });

  describe('findAll', () => {
    it('deve retornar lista de transações com paginação', async () => {
      const mockData = [mockTransaction];
      const mockResult = { data: mockData, total: 1 };

      repository.findAll.mockResolvedValue(mockResult);

      const result = await service.findAll(1, 50);

      expect(result).toEqual(mockResult);
      expect(repository.findAll).toHaveBeenCalledWith(1, 50, undefined);
      expect(logger.logQueryList).toHaveBeenCalled();
    });

    it('deve retornar lista de transações com filtros', async () => {
      const mockData = [mockTransaction];
      const mockResult = { data: mockData, total: 1 };
      const filters = { status: TransactionStatus.COMPLETED, type: TransactionType.CREDIT };

      repository.findAll.mockResolvedValue(mockResult);

      const result = await service.findAll(1, 50, 'req-123', filters);

      expect(result).toEqual(mockResult);
      expect(repository.findAll).toHaveBeenCalledWith(1, 50, filters);
      expect(logger.logQueryList).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('deve retornar transação quando encontrada', async () => {
      repository.findById.mockResolvedValue(mockTransaction);

      const result = await service.findOne('123');

      expect(result).toEqual(mockTransaction);
      expect(logger.logTransactionFound).toHaveBeenCalled();
    });

    it('deve retornar null quando transação não existe', async () => {
      repository.findById.mockResolvedValue(null);

      const result = await service.findOne('invalid-id');

      expect(result).toBeNull();
      expect(logger.logTransactionNotFound).toHaveBeenCalled();
    });
  });
});
