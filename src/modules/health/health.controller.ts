import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { HealthService } from './health.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({
    summary: 'Health check',
    description: 'Verifica o status da aplicação e suas dependências',
  })
  @ApiResponse({
    status: 200,
    description: 'Status da aplicação',
    schema: {
      example: {
        status: 'ok',
        timestamp: '2025-01-13T10:00:00.000Z',
        uptime: 123.45,
        database: 'connected',
      },
    },
  })
  async check() {
    return this.healthService.check();
  }
}
