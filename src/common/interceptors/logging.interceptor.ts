import { Request, Response } from 'express';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const { method, url, ip, headers } = request;
    const userAgent = headers['user-agent'] || 'unknown';

    const requestId = this.getOrGenerateRequestId(request);
    (request as unknown as { id: string }).id = requestId;

    const startTime = Date.now();

    this.logger.log(`→ ${method} ${url}`, {
      requestId,
      method,
      path: url,
      ip,
      userAgent,
    });

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - startTime;
        const statusCode = response.statusCode;

        this.logger.log(`← ${method} ${url} ${statusCode} ${duration}ms`, {
          requestId,
          method,
          path: url,
          statusCode,
          duration: `${duration}ms`,
          success: true,
        });
      }),
      catchError((error) => {
        const duration = Date.now() - startTime;
        const statusCode = error?.status || 500;

        this.logger.error(
          `← ${method} ${url} ${statusCode} ${duration}ms - ${error?.message || 'Unknown error'}`,
          {
            requestId,
            method,
            path: url,
            statusCode,
            duration: `${duration}ms`,
            success: false,
            error: error?.message,
          }
        );

        throw error;
      })
    );
  }

  private getOrGenerateRequestId(request: Request): string {
    const requestIdHeader = request.headers['x-request-id'] as string;
    const correlationIdHeader = request.headers['x-correlation-id'] as string;

    return requestIdHeader || correlationIdHeader || this.generateRequestId();
  }

  private generateRequestId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(7)}`;
  }
}
