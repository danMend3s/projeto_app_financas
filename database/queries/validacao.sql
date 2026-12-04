-- 002_seed.sql carga de dados ficticios para teste do banco de dados e tambem testes em cima dos dados e das restrições criadas

BEGIN;

-- 1. Usuário
INSERT INTO usuario (id, nome, email, senha_hash) VALUES
('00000000-0000-0000-0000-000000000001', 'Daniel Teste', 'daniel@teste.com', 'hash_fake_argon2');

-- 2. Instituições (áreas dos bancos)
INSERT INTO instituicao (id, id_usuario, nome, cor_hex) VALUES
('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000001', 'Nubank', '#820AD1'),
('00000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000001', 'Itaú',   '#EC7000');

-- 3. Contas (Nubank inicia com R$ 1.000,00 | Itaú inicia com R$ 500,00)
INSERT INTO conta (id, id_usuario, id_instituicao, nome, tipo, saldo_inicial_centavos) VALUES
('00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000010', 'Conta Nubank', 'corrente', 100000),
('00000000-0000-0000-0000-000000000200', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000020', 'Conta Itaú',   'corrente',  50000);

-- 4. Cartão de Crédito Nubank (limite R$ 3.000,00)
INSERT INTO cartao_credito (id, id_usuario, id_instituicao, nome, limite_centavos, dia_fechamento, dia_vencimento) VALUES
('00000000-0000-0000-0000-000000001000', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000010', 'Roxinho', 300000, 5, 12);

-- 5. Faturas (Nov/26 paga por responsável externo; Dez/26, Jan/27 e Fev/27 abertas)
INSERT INTO fatura (id, id_cartao_credito, ano_faturamento, mes_faturamento, data_fechamento, data_vencimento, status, fonte_pagamento, paga_em) VALUES
('00000000-0000-0000-0000-000000010001', '00000000-0000-0000-0000-000000001000', 2026, 11, '2026-11-05', '2026-11-12', 'paga',   'externo', NOW()),
('00000000-0000-0000-0000-000000010002', '00000000-0000-0000-0000-000000001000', 2026, 12, '2026-12-05', '2026-12-12', 'aberta', NULL,      NULL),
('00000000-0000-0000-0000-000000010003', '00000000-0000-0000-0000-000000001000', 2027,  1, '2027-01-05', '2027-01-12', 'aberta', NULL,      NULL),
('00000000-0000-0000-0000-000000010004', '00000000-0000-0000-0000-000000001000', 2027,  2, '2027-02-05', '2027-02-12', 'aberta', NULL,      NULL);

-- 6. Categorias
INSERT INTO categoria (id, id_usuario, nome, tipo, cor_hex) VALUES
('00000000-0000-0000-0000-000000100001', '00000000-0000-0000-0000-000000000001', 'Salário',     'renda', '#10B981'),
('00000000-0000-0000-0000-000000100002', '00000000-0000-0000-0000-000000000001', 'Alimentação', 'gasto', '#EF4444'),
('00000000-0000-0000-0000-000000100003', '00000000-0000-0000-0000-000000000001', 'Eletrônicos', 'gasto', '#3B82F6');

-- 7. Salário (+R$ 2.500,00) e Almoço no PIX (-R$ 45,50) na Conta Nubank
INSERT INTO transacao (id_usuario, id_conta, id_categoria, tipo, meio_pagamento, descricao, valor_centavos, ocorreu_em, mes_competencia) VALUES
('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-000000100001', 'renda', 'ted_doc', 'Bolsa Estágio', 250000, '2026-12-01', '2026-12-01'),
('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-000000100002', 'gasto', 'pix',     'Almoço',         4550, '2026-12-02', '2026-12-01');

-- 8. Transferência de R$ 300,00 do Nubank para o Itaú (par balanceado)
INSERT INTO transacao (id_usuario, id_conta, id_grupo_transferencia, tipo, meio_pagamento, descricao, valor_centavos, ocorreu_em, mes_competencia) VALUES
('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-000009999999', 'transferencia_saida',   'pix', 'PIX para Itaú',   30000, '2026-12-03', '2026-12-01'),
('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000200', '00000000-0000-0000-0000-000009999999', 'transferencia_entrada', 'pix', 'PIX do Nubank',   30000, '2026-12-03', '2026-12-01');

-- 9. Compra parcelada: Mouse R$ 100,00 em 3x no cartão Nubank (33,34 + 33,33 + 33,33)
INSERT INTO grupo_parcelamento (id, id_usuario, descricao, valor_total_centavos, total_parcelas, data_compra) VALUES
('00000000-0000-0000-0000-000008888888', '00000000-0000-0000-0000-000000000001', 'Mouse sem fio', 10000, 3, '2026-12-03');

INSERT INTO transacao (id_usuario, id_fatura, id_categoria, id_grupo_parcelamento, numero_parcela, tipo, meio_pagamento, descricao, valor_centavos, ocorreu_em, mes_competencia) VALUES
('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000010002', '00000000-0000-0000-0000-000000100003', '00000000-0000-0000-0000-000008888888', 1, 'gasto', 'credito', 'Mouse sem fio (1/3)', 3334, '2026-12-03', '2026-12-01'),
('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000010003', '00000000-0000-0000-0000-000000100003', '00000000-0000-0000-0000-000008888888', 2, 'gasto', 'credito', 'Mouse sem fio (2/3)', 3333, '2026-12-03', '2027-01-01'),
('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000010004', '00000000-0000-0000-0000-000000100003', '00000000-0000-0000-0000-000008888888', 3, 'gasto', 'credito', 'Mouse sem fio (3/3)', 3333, '2026-12-03', '2027-02-01');

COMMIT;

-- A) Saldo atual por banco/conta (Esperado: Nubank = 3154.50 | Itaú = 800.00)
SELECT
    i.nome AS banco,
    c.nome AS conta,
    ROUND((
        c.saldo_inicial_centavos + COALESCE(SUM(
            CASE
                WHEN t.tipo IN ('renda', 'transferencia_entrada', 'ajuste_rendimento') THEN  t.valor_centavos
                WHEN t.tipo IN ('gasto', 'transferencia_saida', 'pagamento_fatura')    THEN -t.valor_centavos
                ELSE 0
            END
        ), 0)
    ) / 100.0, 2) AS saldo_reais
FROM conta c
JOIN instituicao i ON i.id = c.id_instituicao
LEFT JOIN transacao t ON t.id_conta = c.id
GROUP BY i.nome, c.nome, c.saldo_inicial_centavos
ORDER BY i.nome;

-- B) Gráfico de gastos de Dez/2026 por categoria
-- Esperado: Alimentação = 45.50 | Eletrônicos = 33.34 (diluído!) | Transferência de 300 NÃO entra
SELECT
    cat.nome AS categoria,
    cat.cor_hex,
    ROUND(SUM(t.valor_centavos) / 100.0, 2) AS total_reais
FROM transacao t
JOIN categoria cat ON cat.id = t.id_categoria
WHERE t.tipo = 'gasto'
  AND t.mes_competencia = '2026-12-01'
GROUP BY cat.nome, cat.cor_hex
ORDER BY total_reais DESC;

-- C) Projeção das faturas do cartão Nubank (mostrando parcelas futuras já alocadas)
-- Esperado: 2026/11 = 0.00 (paga/externo) | 2026/12 = 33.34 | 2027/01 = 33.33 | 2027/02 = 33.33
SELECT
    cc.nome AS cartao,
    f.ano_faturamento || '/' || LPAD(f.mes_faturamento::TEXT, 2, '0') AS competencia,
    f.status,
    COALESCE(f.fonte_pagamento, '-') AS pago_por,
    ROUND(COALESCE(SUM(t.valor_centavos), 0) / 100.0, 2) AS valor_fatura_reais
FROM fatura f
JOIN cartao_credito cc ON cc.id = f.id_cartao_credito
LEFT JOIN transacao t ON t.id_fatura = f.id
GROUP BY cc.nome, f.ano_faturamento, f.mes_faturamento, f.status, f.fonte_pagamento
ORDER BY f.ano_faturamento, f.mes_faturamento;

ROLLBACK;

-- TESTE 1: Tentar lançar gasto na fatura de Nov/2026 que já está PAGA
-- Deve falhar em: trg_impede_mudanca_fatura_paga
INSERT INTO transacao (id_usuario, id_fatura, id_categoria, tipo, meio_pagamento, descricao, valor_centavos, ocorreu_em, mes_competencia)
VALUES ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000010001', '00000000-0000-0000-0000-000000100002', 'gasto', 'credito', 'Tentativa em fatura paga', 5000, '2026-11-01', '2026-11-01');

-- TESTE 2: Transferência quebrada (só saída, sem a ponta de entrada)
-- Deve falhar no COMMIT em: trg_valida_par_transferencia
BEGIN;
INSERT INTO transacao (id_usuario, id_conta, id_grupo_transferencia, tipo, meio_pagamento, descricao, valor_centavos, ocorreu_em, mes_competencia)
VALUES ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', gen_random_uuid(), 'transferencia_saida', 'pix', 'PIX incompleto', 10000, '2026-12-04', '2026-12-01');
COMMIT;


-- TESTE 3: Parcelamento de R$ 100,00 em 3x de R$ 33,33 (somando R$ 99,99 — falta 1 centavo)
-- Deve falhar no COMMIT em: trg_valida_parcelas
BEGIN;
INSERT INTO grupo_parcelamento (id, id_usuario, descricao, valor_total_centavos, total_parcelas, data_compra)
VALUES ('00000000-0000-0000-0000-000007777777', '00000000-0000-0000-0000-000000000001', 'Erro 1 centavo', 10000, 3, '2026-12-04');

INSERT INTO transacao (id_usuario, id_fatura, id_categoria, id_grupo_parcelamento, numero_parcela, tipo, meio_pagamento, descricao, valor_centavos, ocorreu_em, mes_competencia) VALUES
('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000010002', '00000000-0000-0000-0000-000000100003', '00000000-0000-0000-0000-000007777777', 1, 'gasto', 'credito', 'Teste 1/3', 3333, '2026-12-04', '2026-12-01'),
('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000010003', '00000000-0000-0000-0000-000000100003', '00000000-0000-0000-0000-000007777777', 2, 'gasto', 'credito', 'Teste 2/3', 3333, '2026-12-04', '2027-01-01'),
('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000010004', '00000000-0000-0000-0000-000000100003', '00000000-0000-0000-0000-000007777777', 3, 'gasto', 'credito', 'Teste 3/3', 3333, '2026-12-04', '2027-02-01');
COMMIT;


-- TESTE 4: Usar categoria de renda ("Salário") em um gasto
-- Deve falhar em: trg_valida_transacao_categoria
INSERT INTO transacao (id_usuario, id_conta, id_categoria, tipo, meio_pagamento, descricao, valor_centavos, ocorreu_em, mes_competencia)
VALUES ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-000000100001', 'gasto', 'debito', 'Categoria errada', 2000, '2026-12-04', '2026-12-01');






