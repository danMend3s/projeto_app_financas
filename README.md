# Wallet++

Aplicação full-stack de gestão financeira pessoal com controle de contas bancárias, cartões de crédito, faturas, movimentações, categorização, gráficos analíticos e exportação de extrato em CSV.

## Tecnologias

- **Back-end:** Node.js, TypeScript, Fastify, Zod, JWT (`@fastify/jwt`), bcryptjs, `pg`
- **Front-end:** React, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide React, React Router
- **Banco de dados:** PostgreSQL 16
- **Infraestrutura:** Docker (multi-stage builds + Nginx), Docker Compose, Railway e Vercel

## Funcionalidades

- Autenticação com JWT (cadastro com aceite de política de privacidade, login, edição de perfil, alteração de senha e exclusão de conta)
- Gestão de instituições financeiras, categorias personalizadas, contas bancárias e cartões de crédito
- Lançamento e edição de transações (rendas, gastos, transferências, ajustes e pagamentos de fatura) com filtros avançados
- Acompanhamento de faturas mensais por cartão
- Dashboard com resumo financeiro, gráfico de rosca (gastos por categoria) e gráfico de barras (rendas vs. gastos nos últimos 6 meses)
- Exportação do extrato filtrado em arquivo `.csv` (padrão UTF-8/pt-BR)
- Interface responsiva com barra lateral retrátil, modo claro/escuro e 4 paletas de cores

## Estrutura do projeto

```text
.
├── backend/         # API REST em Fastify + TypeScript
├── frontend/        # SPA em React + Vite + Tailwind CSS
├── database/init/   # Scripts SQL de criação do schema PostgreSQL
├── docker-compose.yml
└── .env.example
```

## Como rodar com Docker (recomendado)

1. Clone o repositório e crie o arquivo `.env` a partir do modelo:

```bash
cp .env.example .env
```

2. Abra o `.env` e defina um valor seguro para `JWT_SECRET` (e a senha do banco, se quiser).

3. Suba os containers (PostgreSQL, API e Front-end com Nginx):

```bash
docker compose up --build -d
```

4. Acesse a aplicação:
   - **Front-end:** `http://localhost:8080`
   - **API (healthcheck):** `http://localhost:3333/health`

Para encerrar os containers:

```bash
docker compose down
```

## Como rodar em modo de desenvolvimento

1. Garanta que o PostgreSQL esteja rodando com o schema de `database/init/` aplicado e o `.env` configurado na raiz.
2. Inicie o back-end:

```bash
cd backend
npm install
npm run dev
```

3. Em outro terminal, inicie o front-end:

```bash
cd frontend
npm install
npm run dev
```

4. Acesse `http://localhost:5173`.