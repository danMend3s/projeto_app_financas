# Controle Financeiro Pessoal (Multibanco)

Sistema full-stack para controle e análise de finanças pessoais com suporte a múltiplas instituições bancárias, faturas de cartão de crédito, compras parceladas diluídas mês a mês e automações.

A ideia é criar um sistema que permita o usuário controlar seus gastos, rendas, reservas e até investimentos de uma forma que permita uma ótima rastreabilidade, facilitando e ajudando o usuário a conseguir alcançar uma melhor educação financeira. 

## Etapa 1 — Banco de Dados (PostgreSQL + Docker)
- Valores monetários armazenados em centavos (`BIGINT`) para evitar erros de ponto flutuante.
- Livro-razão central (`transacao`) com arco exclusivo entre conta bancária e fatura de cartão.
- Integridade garantida no banco com `CHECK` constraints e 5 triggers (incluindo triggers diferidos para parcelamento e transferências entre bancos).
- Conformidade LGPD (*Privacy by Design*) com isolamento multiusuário e rotina controlada de exclusão de conta.

> Diagrama Entidade-Relacionamento em [`docs/der.md`](./docs/der.md).

## Como rodar localmente
1. Copie `.env.example` para `.env` e preencha suas credenciais.
2. Execute:
   ```bash
   docker compose up -d