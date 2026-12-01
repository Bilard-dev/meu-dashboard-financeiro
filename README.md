# Painel Financeiro Pessoal (PWA)

Aplicação web progressiva (PWA) para gestão financeira pessoal com controle por competência, faturas de cartão de crédito, assinaturas recorrentes, carteira de investimentos, previsão de fluxo de caixa e central administrativa multiusuário sobre **Supabase** (PostgreSQL + Auth + RLS + Edge Functions).

## Arquitetura do Projeto

```text
├── index.html                  # Estrutura HTML principal (App Shell)
├── styles.css                  # Design system, temas (escuro/claro) e responsividade
├── sw.js                       # Service Worker PWA (Network-First p/ código, cache seguro)
├── manifest.webmanifest        # Manifesto de instalação PWA
├── src/
│   ├── core/                   # Utilitários puros (datas, moeda, segurança, textos/tags)
│   ├── domain/                 # Motores de regras financeiras sem dependência de DOM
│   │   ├── analytics/          # Médias, comparativos e sumários de extrato
│   │   ├── competence/         # Apuração mensal por competência e faturas
│   │   ├── creditCard/         # Consolidação de faturas e parcelamentos
│   │   ├── creditSettlement/   # Quitação antecipada auditável de parcelas
│   │   ├── forecast/           # Projeção financeira de 3/6/12 meses e simulador
│   │   ├── insights/           # Assistente automático de insights e tetos
│   │   └── subscriptions/      # Motor semi-automático de assinaturas recorrentes
│   ├── services/               # Integração desacoplada com Supabase (Auth, CRUD, Admin)
│   ├── store/                  # Estado reativo em memória e preferências de interface
│   └── ui/                     # Controladores de interface, rotas SPA e renderização das abas
├── supabase/
│   ├── functions/              # Edge Functions (ex.: exclusão atômica de conta)
│   └── migrations/             # Histórico de schema, RPCs e políticas RLS
├── docs/technical/             # Documentação técnica detalhada (arquitetura, banco, segurança)
└── tests/
    ├── unit/                   # Testes unitários rápidos (Node Test Runner)
    └── *.spec.js               # Testes E2E de interface (Playwright + Microsoft Edge)
```

## Comandos Principais

```bash
# Executar suíte completa de testes unitários
npm run test:unit

# Executar testes E2E no Playwright
npm test
```

Consulte [`docs/technical/README.md`](./docs/technical/README.md) para detalhes sobre regras contábeis, segurança RLS e fluxo de deploy.
