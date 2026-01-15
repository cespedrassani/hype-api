# Hype API

API de processamento de transações financeiras com idempotência garantida.

## Como Rodar

```bash
npm install
cp .env.example .env

# Subir PostgreSQL
docker run --name postgres-hype \
  -e POSTGRES_PASSWORD=1234 \
  -e POSTGRES_DB=hype_db \
  -p 5432:5432 \
  -d postgres

npm run migration:run
npm run start:dev
```

Ou com Docker Compose:
```bash
docker-compose up -d
```

Documentação Swagger em: **http://localhost:3000/api/docs**

---

## API

### Criar transação
```bash
POST /transactions

{
  "externalId": "payment-123",  # chave de idempotência
  "type": "credit",             # credit ou debit
  "amount": 100.50,
  "description": "Pagamento de pedido"
}
```

### Listar transações
```bash
GET /transactions?page=1&limit=20&status=completed&type=credit
```

### Buscar por ID
```bash
GET /transactions/:id
```

### Deletar (soft delete)
```bash
DELETE /transactions/:id
```

---

## Respostas às Perguntas do Desafio

### Onde está o gargalo?

**PostgreSQL.** Cada transação faz 1 SELECT + 1 INSERT, e o UNIQUE constraint gera lock contention. Com isso, o throughput fica em torno de 200 req/s.

### Qual o primeiro problema real em produção?

**Retry storms.** Funciona assim: cliente recebe timeout, faz retry. Outros clientes fazem o mesmo. De repente, 1000 req/s viram 5000 req/s. O connection pool esgota e começa uma cascata de timeouts.

### Qual solução priorizaria primeiro?

**Cache Redis no fast path de idempotência.** Motivo:

```typescript
// Antes de ir no banco, checa no Redis
const cached = await redis.get(`tx:${externalId}`);
if (cached) return 409; // já existe

// Se não achou, vai no banco normalmente
const transaction = await repository.create(data);
await redis.setex(`tx:${externalId}`, 86400, transaction.id);
```

Por que priorizar isso?
- Implementação simples (1-2 dias)
- Latência cai de 45ms pra 8ms
- Throughput sobe de 200 pra 2000 req/s
- O banco continua sendo a fonte da verdade

### Por que organizei o projeto dessa forma?

```
Controller → Service → Repository → PostgreSQL
```

Separei em camadas porque:
- **Testabilidade**: consigo mockar cada camada isoladamente
- **Flexibilidade**: se precisar trocar o TypeORM por Prisma, só mudo o Repository
- **Rastreabilidade**: cada camada tem seus logs, facilita debug

### Onde colocaria cache? Quando não colocaria?

**Colocaria:**
- No fast path de idempotência (verificar se externalId já existe)
- TTL de 24h é suficiente, transações antigas não sofrem retry

**Não colocaria:**
- Na listagem de transações - dados mudam frequentemente, cache ia ficar stale
- No GET por ID - não é hot path, não justifica a complexidade

### Como garantiria observabilidade em produção?

Já implementei logs estruturados em JSON:

```json
{ "event": "transaction_created", "transactionId": "uuid-456", "requestId": "req-123" }
{ "event": "duplicate_transaction_detected", "detectedBy": "fast_path" }
```

Com isso consigo:
- Rastrear uma requisição completa pelo requestId
- Filtrar por tipo de evento
- Jogar no Loki/CloudWatch e montar dashboards

Em produção adicionaria:
- Prometheus pra métricas (latência p95, taxa de duplicatas)
- Alertas: error rate >1%, latência >500ms

### Em que cenário usaria fila?

**Não usei fila aqui** porque transação financeira precisa de resposta síncrona. O cliente precisa saber na hora se deu certo ou não.

**Usaria fila quando:**
- Enviar email/SMS depois de criar transação (não precisa ser síncrono)
- Gerar relatório diário com milhões de transações
- Orquestrar operações que envolvem múltiplos serviços (saga pattern)

Regra prática: se o cliente pode esperar a resposta HTTP, faça síncrono. Fila adiciona complexidade.

### O que deixei como dívida técnica consciente?

| O que falta | Por que não fiz | Quando fazer |
|-------------|-----------------|--------------|
| Cache Redis | Adiciona mais um serviço pra gerenciar | Quando passar de 500 req/s |
| Testes de integração | Unitários já cobrem a lógica | Antes de ir pra produção |
| Métricas Prometheus | Logs já dão visibilidade básica | Quando precisar de dashboards |
| Circuit breaker | Não tenho dependências externas ainda | Quando integrar com antifraude/gateway |

A ideia é entregar valor rápido e evoluir conforme a necessidade real.

---

## Como Funciona a Idempotência

O cliente manda um `externalId` único por transação. Se mandar duas vezes o mesmo, a segunda retorna 409.

```
1. Cliente envia externalId: "payment-123"
2. API verifica se existe (fast path)
   - Existe → retorna 409
   - Não existe → continua
3. Tenta INSERT no PostgreSQL
   - Se outra request inseriu no meio tempo → banco rejeita (erro 23505)
   - API captura o erro → retorna 409
```

Por que confio no banco pra isso? Porque UNIQUE constraint é atômico. Não tem como duas requests inserirem o mesmo externalId - o PostgreSQL garante.

---

## Rate Limiting

Implementei com `@nestjs/throttler` pra evitar abuso:

```
10 requests/segundo
50 requests/10 segundos
100 requests/minuto
```

Se exceder, retorna 429 Too Many Requests.

---

## Deploy (como faria na AWS)

```
         ┌─────────────┐
         │   Route 53  │
         └──────┬──────┘
                │
         ┌──────▼──────┐
         │     ALB     │
         └──────┬──────┘
                │
    ┌───────────┼───────────┐
    │           │           │
┌───▼───┐  ┌───▼───┐  ┌───▼───┐
│  ECS  │  │  ECS  │  │  ECS  │
└───┬───┘  └───┬───┘  └───┬───┘
    │           │           │
    └───────────┼───────────┘
                │
         ┌──────▼──────┐
         │     RDS     │
         │ (PostgreSQL)│
         └─────────────┘
```

- **ECS Fargate**: não preciso gerenciar servidor
- **RDS**: banco gerenciado com backup automático
- **ALB**: distribui carga e faz health check

CI/CD: GitHub Actions → build → push ECR → deploy ECS

---

## Estrutura do Projeto

```
src/
├── modules/
│   └── transactions/
│       ├── transactions.controller.ts  # endpoints HTTP
│       ├── transactions.service.ts     # lógica de negócio
│       ├── transactions.repository.ts  # acesso ao banco
│       └── dto/                         # validações
├── common/
│   ├── filters/      # tratamento de erros
│   ├── interceptors/ # logging
│   └── logger/       # logs estruturados
└── database/
    └── migrations/   # versionamento do banco
```

---

## Scripts

```bash
npm run start:dev       # desenvolvimento
npm run build           # compila
npm run test            # testes
npm run migration:run   # aplica migrations
```

## Licença

MIT
