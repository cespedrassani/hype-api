import { Request, Response } from 'express';
import { ExceptionFilter, Catch, ArgumentsHost, HttpException, Logger } from '@nestjs/common';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();

    const requestId = (request as unknown as { id: string }).id;
    const exceptionResponse = exception.getResponse();

    const errorResponse = {
      statusCode: status,
      message: this.extractMessage(exceptionResponse),
      error: this.extractError(exceptionResponse, status),
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      ...(requestId && { requestId }),
      ...this.extractExtraFields(exceptionResponse),
    };

    const logContext = {
      requestId,
      method: request.method,
      path: request.url,
      statusCode: status,
      message: exception.message,
      userAgent: request.headers['user-agent'],
      ip: request.ip,
      ...(process.env.NODE_ENV !== 'production' && {
        stack: exception.stack,
      }),
    };

    if (status >= 500) {
      this.logger.error(`HTTP ${status}: ${exception.message}`, logContext);
    } else if (status === 409) {
      this.logger.warn(`HTTP ${status}: ${exception.message}`, logContext);
    } else if (status === 404) {
      this.logger.log(`HTTP ${status}: ${exception.message}`, logContext);
    } else {
      this.logger.log(`HTTP ${status}: ${exception.message}`, logContext);
    }

    response.status(status).json(errorResponse);
  }

  private extractMessage(exceptionResponse: unknown): string | string[] {
    if (typeof exceptionResponse === 'string') {
      return exceptionResponse;
    }

    if (
      exceptionResponse &&
      typeof exceptionResponse === 'object' &&
      'message' in exceptionResponse
    ) {
      return (exceptionResponse as { message?: string | string[] }).message!;
    }

    return 'Erro desconhecido';
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private extractError(exceptionResponse: any, status: number): string {
    if (typeof exceptionResponse === 'object' && exceptionResponse?.error) {
      return exceptionResponse.error;
    }

    return this.getErrorNameFromStatus(status);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private extractExtraFields(exceptionResponse: any): Record<string, any> {
    if (typeof exceptionResponse === 'object') {
      const { message, error, statusCode, ...extraFields } = exceptionResponse;
      console.info(message, error, statusCode);
      return extraFields;
    }

    return {};
  }

  private getErrorNameFromStatus(status: number): string {
    const errorNames: Record<number, string> = {
      400: 'Bad Request',
      401: 'Unauthorized',
      403: 'Forbidden',
      404: 'Not Found',
      409: 'Conflict',
      422: 'Unprocessable Entity',
      429: 'Too Many Requests',
      500: 'Internal Server Error',
      502: 'Bad Gateway',
      503: 'Service Unavailable',
      504: 'Gateway Timeout',
    };

    return errorNames[status] || 'Error';
  }
}
