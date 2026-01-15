/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/unbound-method */
import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { CreateTransactionDto } from '../../../src/modules/transactions/dto/create-transaction.dto';
import {
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../../../src/modules/transactions/transaction.entity';
import { TransactionsController } from '../../../src/modules/transactions/transactions.controller';
import { TransactionsService } from '../../../src/modules/transactions/transactions.service';

describe('TransactionsController', () => {
  let controller: TransactionsController;
  let service: jest.Mocked<TransactionsService>;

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
    const mockService = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [{ ttl: 60000, limit: 100 }],
        }),
      ],
      controllers: [TransactionsController],
      providers: [
        {
          provide: TransactionsService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<TransactionsController>(TransactionsController);
    service = module.get(TransactionsService);
  });

  describe('create', () => {
    it('deve criar uma nova transação', async () => {
      const createDto: CreateTransactionDto = {
        externalId: 'payment-001',
        type: TransactionType.CREDIT,
        amount: 100.5,
        description: 'Test transaction',
      };

      const mockRequest = { id: 'req-123' } as any;

      service.create.mockResolvedValue(mockTransaction);

      const result = await controller.create(createDto, mockRequest);

      expect(result).toBeDefined();
      expect(result.id).toBe(mockTransaction.id);
      expect(result.externalId).toBe(mockTransaction.externalId);

      expect(service.create).toHaveBeenCalledWith(createDto, 'req-123');
    });
  });

  describe('findAll', () => {
    it('deve retornar lista paginada de transações', async () => {
      const mockRequest = { id: 'req-123' } as any;
      const mockResult = {
        data: [mockTransaction],
        total: 1,
      };

      service.findAll.mockResolvedValue(mockResult);

      const result = await controller.findAll({ page: 1, limit: 50 }, mockRequest);

      expect(result).toBeDefined();
      expect(result.data).toHaveLength(1);
      expect(result.pagination.total).toBe(1);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(50);

      expect(service.findAll).toHaveBeenCalledWith(1, 50, 'req-123', {
        status: undefined,
        type: undefined,
      });
    });

    it('deve retornar lista filtrada por status e tipo', async () => {
      const mockRequest = { id: 'req-123' } as any;
      const mockResult = {
        data: [mockTransaction],
        total: 1,
      };

      service.findAll.mockResolvedValue(mockResult);

      const result = await controller.findAll(
        { page: 1, limit: 50, status: TransactionStatus.COMPLETED, type: TransactionType.CREDIT },
        mockRequest
      );

      expect(result).toBeDefined();
      expect(result.data).toHaveLength(1);
      expect(service.findAll).toHaveBeenCalledWith(1, 50, 'req-123', {
        status: TransactionStatus.COMPLETED,
        type: TransactionType.CREDIT,
      });
    });
  });

  describe('findOne', () => {
    it('deve retornar uma transação quando encontrada', async () => {
      const mockRequest = { id: 'req-123' } as any;

      service.findOne.mockResolvedValue(mockTransaction);

      const result = await controller.findOne('123', mockRequest);

      expect(result).toBeDefined();
      expect(result.id).toBe(mockTransaction.id);
      expect(service.findOne).toHaveBeenCalledWith('123', 'req-123');
    });

    it('deve lançar NotFoundException quando transação não existe', async () => {
      const mockRequest = { id: 'req-123' } as any;

      service.findOne.mockResolvedValue(null);

      await expect(controller.findOne('invalid-id', mockRequest)).rejects.toThrow(
        NotFoundException
      );
    });
  });
});
