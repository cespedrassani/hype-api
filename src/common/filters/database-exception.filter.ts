import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { ExceptionFilter, Catch, ArgumentsHost, HttpStatus, Logger } from '@nestjs/common';

@Catch(QueryFailedError)
export class DatabaseExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DatabaseExceptionFilter.name);

  catch(exception: QueryFailedError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pgError = (exception as any).driverError;
    const errorCode = pgError?.code;
    const constraint = pgError?.constraint;
    const table = pgError?.table;

    const { status, message, errorName } = this.mapDatabaseError(errorCode, constraint);

    const errorResponse = {
      statusCode: status,
      message: message,
      error: errorName,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      ...(errorCode === '23505' && constraint && { constraint }),
    };

    const logContext = {
      requestId: (request as unknown as { id: string }).id,
      method: request.method,
      path: request.url,
      statusCode: status,
      errorCode,
      constraint,
      table,
      message: exception.message,
      ...(process.env.NODE_ENV !== 'production' && {
        query: pgError?.query,
        stack: exception.stack,
      }),
    };

    if (status >= 500) {
      this.logger.error(`Database error: ${errorCode || 'unknown'} - ${message}`, logContext);
    } else if (status === 409) {
      this.logger.warn(`Duplicate entry detected: ${constraint}`, logContext);
    } else {
      this.logger.log(`Database validation error: ${errorCode}`, logContext);
    }

    response.status(status).json(errorResponse);
  }

  private mapDatabaseError(
    errorCode: string,
    constraint?: string
  ): { status: number; message: string; errorName: string } {
    if (errorCode === '23505') {
      return {
        status: HttpStatus.CONFLICT,
        message: this.getUniqueViolationMessage(constraint),
        errorName: 'Conflict',
      };
    }

    if (errorCode === '23503') {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Referência inválida. O registro relacionado não existe.',
        errorName: 'Bad Request',
      };
    }

    if (errorCode === '23502') {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Campo obrigatório não fornecido.',
        errorName: 'Bad Request',
      };
    }

    if (errorCode === '23514') {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Valor inválido para o campo.',
        errorName: 'Bad Request',
      };
    }

    if (errorCode?.startsWith('08')) {
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        message: 'Serviço temporariamente indisponível.',
        errorName: 'Service Unavailable',
      };
    }

    if (errorCode?.startsWith('57')) {
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        message: 'Banco de dados em manutenção.',
        errorName: 'Service Unavailable',
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Erro ao processar a requisição.',
      errorName: 'Internal Server Error',
    };
  }

  private getUniqueViolationMessage(constraint?: string): string {
    if (!constraint) {
      return 'Este registro já existe.';
    }

    const constraintMessages: Record<string, string> = {
      UQ_transactions_externalId: 'Transação já processada',
      idx_external_id: 'Transação já processada',
      transactions_external_id_key: 'Transação já processada',
    };

    return constraintMessages[constraint] || 'Este registro já existe.';
  }
}
