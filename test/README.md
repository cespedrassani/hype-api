# Testes

Estrutura organizada de testes do projeto.

## Estrutura

```
test/
└── unit/                    # Testes unitários
    └── transactions/        # Testes do módulo de transações
        ├── transactions.service.spec.ts
        └── transactions.controller.spec.ts
```

## Executar Testes

```bash
# Todos os testes
npm test

# Modo watch
npm run test:watch

# Com cobertura
npm run test:cov
```

## Adicionar Novos Testes

### Teste Unitário
Criar arquivo `test/unit/<modulo>/<nome>.spec.ts`
