/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request } from 'express';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
  Req,
  Query,
  Delete,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import { TransactionResponseDto, TransactionListResponseDto } from './dto/transaction-response.dto';
import { TransactionsService } from './transactions.service';

@ApiTags('transactions')
@ApiTooManyRequestsResponse({
  description: 'Rate limit excedido. Aguarde antes de tentar novamente.',
})
@UseGuards(ThrottlerGuard)
@Controller('transactions')
export class TransactionsController {
  private readonly logger = new Logger(TransactionsController.name);

  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Criar nova transação',
    description: 'Cria uma nova transação financeira com garantia de idempotência via externalId',
  })
  @ApiResponse({
    status: 201,
    description: 'Transação criada com sucesso',
    type: TransactionResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Dados inválidos' })
  @ApiResponse({ status: 409, description: 'Transação já processada (idempotência)' })
  async create(
    @Body() createTransactionDto: CreateTransactionDto,
    @Req() request: Request
  ): Promise<TransactionResponseDto> {
    const requestId = (request as any).id;

    this.logger.log(`POST /transactions - externalId: ${createTransactionDto.externalId}`);

    const transaction = await this.transactionsService.create(createTransactionDto, requestId);

    return new TransactionResponseDto(transaction);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Listar transações',
    description: 'Lista todas as transações com paginação e filtros opcionais por status e tipo',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de transações retornada com sucesso',
    type: TransactionListResponseDto,
  })
  async findAll(
    @Query() query: PaginationQueryDto,
    @Req() request: Request
  ): Promise<TransactionListResponseDto> {
    const requestId = (request as any).id;
    const { page = 1, limit = 50, status, type } = query;

    const filters = { status, type };
    this.logger.log(
      `GET /transactions?page=${page}&limit=${limit}${status ? `&status=${status}` : ''}${type ? `&type=${type}` : ''}`
    );

    const result = await this.transactionsService.findAll(page, limit, requestId, filters);

    return new TransactionListResponseDto(result.data, result.total, page, limit);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Buscar transação por ID',
    description: 'Retorna uma transação específica pelo seu ID',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID da transação',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({ status: 200, description: 'Transação encontrada', type: TransactionResponseDto })
  @ApiResponse({ status: 400, description: 'ID inválido (não é um UUID)' })
  @ApiResponse({ status: 404, description: 'Transação não encontrada' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request
  ): Promise<TransactionResponseDto> {
    const requestId = (request as any).id;

    this.logger.log(`GET /transactions/${id}`);

    const transaction = await this.transactionsService.findOne(id, requestId);

    if (!transaction) {
      this.logger.warn(`Transação não encontrada: ${id}`);
      throw new NotFoundException('Transação não encontrada');
    }

    return new TransactionResponseDto(transaction);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Deletar transação por ID',
    description: 'Deleta uma transação específica pelo seu ID',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID da transação',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Transação deletada com sucesso',
    type: TransactionResponseDto,
  })
  @ApiResponse({ status: 400, description: 'ID inválido (não é um UUID)' })
  @ApiResponse({ status: 404, description: 'Transação não encontrada' })
  async delete(@Param('id', ParseUUIDPipe) id: string, @Req() request: Request): Promise<void> {
    const requestId = (request as any).id;

    this.logger.log(`DELETE /transactions/${id}`);

    const transaction = await this.transactionsService.findOne(id, requestId);

    if (!transaction) {
      this.logger.warn(`Transação não encontrada: ${id}`);
      throw new NotFoundException('Transação não encontrada');
    }

    await this.transactionsService.delete(id);
  }
}
