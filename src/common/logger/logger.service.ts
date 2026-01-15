/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable, Logger as NestLogger, Scope } from '@nestjs/common';

@Injectable({ scope: Scope.TRANSIENT })
export class Logger {
  private logger: NestLogger;

  constructor() {
    this.logger = new NestLogger();
  }

  setContext(context: string) {
    this.logger = new NestLogger(context);
  }

  logTransactionAttempt(data: {
    externalId: string;
    type: string;
    amount: number;
    requestId?: string;
  }) {
    this.logger.log({
      event: 'transaction_create_attempt',
      externalId: data.externalId,
      type: data.type,
      amount: data.amount,
      requestId: data.requestId,
      timestamp: new Date().toISOString(),
    });
  }

  logTransactionCreated(data: {
    transactionId: string;
    externalId: string;
    type: string;
    amount: number;
    status: string;
    requestId?: string;
  }) {
    this.logger.log({
      event: 'transaction_created',
      transactionId: data.transactionId,
      externalId: data.externalId,
      type: data.type,
      amount: data.amount,
      status: data.status,
      requestId: data.requestId,
      timestamp: new Date().toISOString(),
    });
  }

  logDuplicateDetected(data: {
    externalId: string;
    existingTransactionId: string;
    detectedBy: 'fast_path' | 'database_constraint';
    requestId?: string;
  }) {
    this.logger.warn({
      event: 'duplicate_transaction_detected',
      externalId: data.externalId,
      existingTransactionId: data.existingTransactionId,
      detectedBy: data.detectedBy,
      requestId: data.requestId,
      timestamp: new Date().toISOString(),
    });
  }

  logTransactionFound(data: { transactionId: string; externalId: string; requestId?: string }) {
    this.logger.log({
      event: 'transaction_found',
      transactionId: data.transactionId,
      externalId: data.externalId,
      requestId: data.requestId,
      timestamp: new Date().toISOString(),
    });
  }

  logTransactionNotFound(data: { transactionId: string; requestId?: string }) {
    this.logger.log({
      event: 'transaction_not_found',
      transactionId: data.transactionId,
      requestId: data.requestId,
      timestamp: new Date().toISOString(),
    });
  }

  logQueryByExternalId(data: { externalId: string; found: boolean; requestId?: string }) {
    this.logger.log({
      event: 'query_by_external_id',
      externalId: data.externalId,
      found: data.found,
      requestId: data.requestId,
      timestamp: new Date().toISOString(),
    });
  }

  logQueryById(data: { transactionId: string; found: boolean; requestId?: string }) {
    this.logger.log({
      event: 'query_by_id',
      transactionId: data.transactionId,
      found: data.found,
      requestId: data.requestId,
      timestamp: new Date().toISOString(),
    });
  }

  logQueryList(data: {
    count: number;
    filters?: { status?: string; type?: string };
    requestId?: string;
  }) {
    this.logger.log({
      event: 'query_list',
      count: data.count,
      filters: data.filters,
      requestId: data.requestId,
      timestamp: new Date().toISOString(),
    });
  }

  logSoftDelete(data: { transactionId: string }) {
    this.logger.log({
      event: 'transaction_soft_deleted',
      transactionId: data.transactionId,
      timestamp: new Date().toISOString(),
    });
  }

  logTransactionCreateError(data: {
    externalId: string;
    error: string;
    errorCode?: string;
    requestId?: string;
  }) {
    this.logger.error({
      event: 'transaction_create_error',
      externalId: data.externalId,
      error: data.error,
      errorCode: data.errorCode,
      requestId: data.requestId,
      timestamp: new Date().toISOString(),
    });
  }

  logDatabaseConstraintError(data: {
    errorCode: string;
    constraint?: string;
    table?: string;
    externalId?: string;
    requestId?: string;
  }) {
    this.logger.error({
      event: 'database_constraint_error',
      errorCode: data.errorCode,
      constraint: data.constraint,
      table: data.table,
      externalId: data.externalId,
      requestId: data.requestId,
      timestamp: new Date().toISOString(),
    });
  }

  logUnexpectedError(data: { error: string; stack?: string; context?: any; requestId?: string }) {
    this.logger.error({
      event: 'unexpected_error',
      error: data.error,
      stack: process.env.NODE_ENV !== 'production' ? data.stack : undefined,
      context: data.context,
      requestId: data.requestId,
      timestamp: new Date().toISOString(),
    });
  }

  log(message: string, context?: Record<string, any>) {
    this.logger.log({
      message,
      ...context,
      timestamp: new Date().toISOString(),
    });
  }

  warn(message: string, context?: Record<string, any>) {
    this.logger.warn({
      message,
      ...context,
      timestamp: new Date().toISOString(),
    });
  }

  error(message: string, context?: Record<string, any>) {
    this.logger.error({
      message,
      ...context,
      timestamp: new Date().toISOString(),
    });
  }
}
