-- 001_init.sql — Esquema base do sistema de controle financeiro pessoal
-- Banco: PostgreSQL | Valores monetários sempre em centavos (BIGINT)


-- tabela do usuario 
CREATE TABLE usuario (
    id                             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome                           TEXT NOT NULL,
    email                          TEXT UNIQUE NOT NULL,
    senha_hash                     TEXT NOT NULL,
    versao_politica_privacidade    TEXT NOT NULL DEFAULT '1.0',
    politica_privacidade_aceita_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizada_em                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    criada_em                      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- tabela da instituição (cria a "área" de cada banco)
CREATE TABLE instituicao (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    nome       TEXT NOT NULL,
    cor_hex    VARCHAR(7) DEFAULT '#1A73E8',
    criada_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id_usuario, nome)
);

-- tabela da conta (corrente, reserva, carteira, benefícios(ex:vale alimentação/transporte), investimento)
CREATE TABLE conta (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario             UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    id_instituicao         UUID NOT NULL REFERENCES instituicao(id) ON DELETE RESTRICT,
    nome                   TEXT NOT NULL,
    tipo                   TEXT NOT NULL CHECK (
        tipo IN ('corrente', 'reserva', 'carteira', 'investimento', 'beneficios')
    ),
    saldo_inicial_centavos BIGINT NOT NULL DEFAULT 0,
    incluir_no_total       BOOLEAN NOT NULL DEFAULT TRUE,
    esta_arquivada         BOOLEAN NOT NULL DEFAULT FALSE,
    criada_em              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- tabela do cartão de crédito
CREATE TABLE cartao_credito (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario      UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    id_instituicao  UUID NOT NULL REFERENCES instituicao(id) ON DELETE RESTRICT,
    nome            TEXT NOT NULL,
    limite_centavos BIGINT NOT NULL CHECK (limite_centavos >= 0),
    dia_fechamento  SMALLINT NOT NULL CHECK (dia_fechamento BETWEEN 1 AND 31),
    dia_vencimento  SMALLINT NOT NULL CHECK (dia_vencimento BETWEEN 1 AND 31),
    esta_arquivado  BOOLEAN NOT NULL DEFAULT FALSE,
    criada_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- tabela da fatura (suporta pagamento por conta própria OU por terceiros)
CREATE TABLE fatura (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_cartao_credito UUID NOT NULL REFERENCES cartao_credito(id) ON DELETE CASCADE,
    ano_faturamento   SMALLINT NOT NULL,
    mes_faturamento   SMALLINT NOT NULL CHECK (mes_faturamento BETWEEN 1 AND 12),
    data_fechamento   DATE NOT NULL,
    data_vencimento   DATE NOT NULL,
    status            TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'fechada', 'paga')),
    fonte_pagamento   TEXT CHECK (fonte_pagamento IN ('conta', 'externo')),
    paga_por_id_conta UUID REFERENCES conta(id) ON DELETE SET NULL,
    paga_em           TIMESTAMPTZ,
    UNIQUE (id_cartao_credito, ano_faturamento, mes_faturamento),
    CHECK (
        (status <> 'paga' AND fonte_pagamento IS NULL AND paga_por_id_conta IS NULL) OR
        (status = 'paga' AND fonte_pagamento = 'externo' AND paga_por_id_conta IS NULL) OR
        (status = 'paga' AND fonte_pagamento = 'conta' AND paga_por_id_conta IS NOT NULL)
    )
);

-- tabela categoria criada para nomear gastos/rendas e gerar gráficos a partir dela, melhorando a rastreabilidade dos gastos e ganhos para o usuario
CREATE TABLE categoria (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    nome       TEXT NOT NULL,
    tipo       TEXT NOT NULL CHECK (tipo IN ('renda', 'gasto')),
    cor_hex    VARCHAR(7) DEFAULT '#6B7280',
    icone      TEXT,
    UNIQUE (id_usuario, nome, tipo)
);

-- tabela para o cabeçalho de compras parceladas
CREATE TABLE grupo_parcelamento (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario           UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    descricao            TEXT NOT NULL,
    valor_total_centavos BIGINT NOT NULL CHECK (valor_total_centavos > 0),
    total_parcelas       SMALLINT NOT NULL CHECK (total_parcelas >= 2),
    data_compra          DATE NOT NULL,
    criada_em            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- livro-razão de movimentações
CREATE TABLE transacao (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario             UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    id_conta               UUID REFERENCES conta(id) ON DELETE RESTRICT,
    id_fatura              UUID REFERENCES fatura(id) ON DELETE RESTRICT,
    id_categoria           UUID REFERENCES categoria(id) ON DELETE SET NULL,
    id_grupo_parcelamento  UUID REFERENCES grupo_parcelamento(id) ON DELETE CASCADE,
    numero_parcela         SMALLINT,
    id_grupo_transferencia UUID,
    tipo                   TEXT NOT NULL CHECK (
        tipo IN ('renda', 'gasto', 'transferencia_entrada', 'transferencia_saida', 'pagamento_fatura', 'ajuste_rendimento')
    ),
    meio_pagamento         TEXT NOT NULL CHECK (
        meio_pagamento IN ('pix', 'debito', 'credito', 'dinheiro', 'boleto', 'ted_doc', 'interno')
    ),
    descricao              TEXT NOT NULL,
    valor_centavos         BIGINT NOT NULL CHECK (valor_centavos > 0),
    ocorreu_em             DATE NOT NULL,
    mes_competencia        DATE NOT NULL, -- sempre dia 01 do mês
    import_hash            TEXT,          -- deduplicação de extratos, pensando já na etapa 04 do desenvolvimento 
    notas                  TEXT,
    criada_em              TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- arco exclusivo (XOR): pertence OU a uma conta OU a uma fatura, nunca ambos
    CONSTRAINT chk_conta_ou_fatura CHECK (
        (id_conta IS NOT NULL)::INT + (id_fatura IS NOT NULL)::INT = 1
    ),

    -- impede duplicar linha importada do mesmo usuário
    UNIQUE (id_usuario, import_hash),

    -- parcelamento: ou os dois campos estão preenchidos, ou ambos são NULL
    CONSTRAINT chk_campos_parcelamento CHECK (
        (id_grupo_parcelamento IS NULL AND numero_parcela IS NULL) OR
        (id_grupo_parcelamento IS NOT NULL AND numero_parcela IS NOT NULL AND numero_parcela >= 1)
    ),

    -- transferência: somente em conta bancária, sem categoria e com grupo preenchido
    CONSTRAINT chk_campos_transferencia CHECK (
        (tipo IN ('transferencia_entrada', 'transferencia_saida')
            AND id_grupo_transferencia IS NOT NULL
            AND id_conta IS NOT NULL
            AND id_categoria IS NULL)
        OR
        (tipo NOT IN ('transferencia_entrada', 'transferencia_saida')
            AND id_grupo_transferencia IS NULL)
    ),

    -- coerência de meio de pagamento: fatura só aceita crédito, conta nunca aceita crédito
    CONSTRAINT chk_meio_pagamento_coerente CHECK (
        (id_fatura IS NOT NULL AND meio_pagamento = 'credito') OR
        (id_conta IS NOT NULL AND meio_pagamento <> 'credito')
    )
);


-- Índices para uma melhor performance de dashboard, extratos e gráficos
CREATE INDEX idx_transacao_usuario_competencia ON transacao (id_usuario, mes_competencia, tipo);
CREATE INDEX idx_transacao_conta               ON transacao (id_conta, ocorreu_em);
CREATE INDEX idx_transacao_fatura              ON transacao (id_fatura);
CREATE INDEX idx_transacao_categoria           ON transacao (id_usuario, id_categoria, mes_competencia);




-- triggers de integridade financeira e isolamento LGPD


-- 1. bloqueia alteração em fatura já paga (com exceção controlada para exclusão LGPD Art. 18, VI)
CREATE OR REPLACE FUNCTION impede_mudanca_fatura_paga()
RETURNS TRIGGER AS $$
DECLARE
    v_status TEXT;
BEGIN
    IF TG_OP = 'DELETE'
       AND COALESCE(current_setting('app.allow_account_erasure', true), 'off') = 'on' THEN
        RETURN OLD;
    END IF;

    IF TG_OP IN ('INSERT', 'UPDATE') AND NEW.id_fatura IS NOT NULL THEN
        SELECT status INTO v_status FROM fatura WHERE id = NEW.id_fatura;
        IF v_status = 'paga' THEN
            RAISE EXCEPTION 'Operação bloqueada: não é permitido alterar lançamentos de uma fatura já paga (id_fatura=%).', NEW.id_fatura;
        END IF;
    END IF;

    IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.id_fatura IS NOT NULL THEN
        SELECT status INTO v_status FROM fatura WHERE id = OLD.id_fatura;
        IF v_status = 'paga' THEN
            RAISE EXCEPTION 'Operação bloqueada: não é permitido alterar lançamentos de uma fatura já paga (id_fatura=%).', OLD.id_fatura;
        END IF;
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_impede_mudanca_fatura_paga
BEFORE INSERT OR UPDATE OR DELETE ON transacao
FOR EACH ROW
EXECUTE FUNCTION impede_mudanca_fatura_paga();

-- 2. valida soma e quantidade exata das parcelas no COMMIT
CREATE OR REPLACE FUNCTION valida_grupo_parcelamento()
RETURNS TRIGGER AS $$
DECLARE
    v_id_grupo           UUID;
    v_total_esperado     BIGINT;
    v_parcelas_esperadas SMALLINT;
    v_total_atual        BIGINT;
    v_parcelas_atuais    BIGINT;
BEGIN
    v_id_grupo := COALESCE(NEW.id_grupo_parcelamento, OLD.id_grupo_parcelamento);
    IF v_id_grupo IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT valor_total_centavos, total_parcelas
      INTO v_total_esperado, v_parcelas_esperadas
      FROM grupo_parcelamento
     WHERE id = v_id_grupo;

    -- se o grupo foi deletado em cascata, não há o que validar
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    SELECT COALESCE(SUM(valor_centavos), 0), COUNT(*)
      INTO v_total_atual, v_parcelas_atuais
      FROM transacao
     WHERE id_grupo_parcelamento = v_id_grupo;

    IF v_parcelas_atuais <> v_parcelas_esperadas OR v_total_atual <> v_total_esperado THEN
        RAISE EXCEPTION 'Parcelamento inconsistente (grupo %): esperado %x totalizando % centavos, encontrado %x totalizando % centavos.',
            v_id_grupo, v_parcelas_esperadas, v_total_esperado, v_parcelas_atuais, v_total_atual;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER trg_valida_parcelas
AFTER INSERT OR UPDATE OR DELETE ON transacao
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION valida_grupo_parcelamento();

-- 3. valida par de transferência (saída e entrada balanceadas no COMMIT)
CREATE OR REPLACE FUNCTION valida_par_transferencia()
RETURNS TRIGGER AS $$
DECLARE
    v_ids_grupo          UUID[] := ARRAY[]::UUID[];
    v_id_grupo           UUID;
    v_linhas_totais      BIGINT;
    v_out_count          BIGINT;
    v_in_count           BIGINT;
    v_out_amount         BIGINT;
    v_in_amount          BIGINT;
    v_contas_distintas   BIGINT;
    v_usuarios_distintos BIGINT;
BEGIN
    IF TG_OP IN ('INSERT', 'UPDATE') AND NEW.id_grupo_transferencia IS NOT NULL THEN
        v_ids_grupo := array_append(v_ids_grupo, NEW.id_grupo_transferencia);
    END IF;

    IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.id_grupo_transferencia IS NOT NULL
       AND (TG_OP = 'DELETE' OR OLD.id_grupo_transferencia IS DISTINCT FROM NEW.id_grupo_transferencia) THEN
        v_ids_grupo := array_append(v_ids_grupo, OLD.id_grupo_transferencia);
    END IF;

    FOREACH v_id_grupo IN ARRAY v_ids_grupo LOOP
        SELECT
            COUNT(*),
            COUNT(*) FILTER (WHERE tipo = 'transferencia_saida'),
            COUNT(*) FILTER (WHERE tipo = 'transferencia_entrada'),
            COALESCE(SUM(valor_centavos) FILTER (WHERE tipo = 'transferencia_saida'), 0),
            COALESCE(SUM(valor_centavos) FILTER (WHERE tipo = 'transferencia_entrada'), 0),
            COUNT(DISTINCT id_conta),
            COUNT(DISTINCT id_usuario)
        INTO
            v_linhas_totais,
            v_out_count,
            v_in_count,
            v_out_amount,
            v_in_amount,
            v_contas_distintas,
            v_usuarios_distintos
        FROM transacao
        WHERE id_grupo_transferencia = v_id_grupo;

        IF v_linhas_totais = 0 THEN
            CONTINUE;
        END IF;

        IF v_linhas_totais <> 2 OR v_out_count <> 1 OR v_in_count <> 1 THEN
            RAISE EXCEPTION 'Transferência inválida (grupo %): é obrigatório existir exatamente 1 saída e 1 entrada.',
                v_id_grupo;
        END IF;

        IF v_out_amount <> v_in_amount THEN
            RAISE EXCEPTION 'Transferência desbalanceada (grupo %): saída de % centavos difere da entrada de % centavos.',
                v_id_grupo, v_out_amount, v_in_amount;
        END IF;

        IF v_contas_distintas <> 2 THEN
            RAISE EXCEPTION 'Transferência inválida (grupo %): conta de origem e destino devem ser diferentes.',
                v_id_grupo;
        END IF;

        IF v_usuarios_distintos <> 1 THEN
            RAISE EXCEPTION 'Transferência inválida (grupo %): ambas as contas devem pertencer ao mesmo usuário.',
                v_id_grupo;
        END IF;
    END LOOP;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER trg_valida_par_transferencia
AFTER INSERT OR UPDATE OR DELETE ON transacao
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION valida_par_transferencia();

-- 4. valida compatibilidade e posse da categoria
CREATE OR REPLACE FUNCTION valida_transacao_categoria()
RETURNS TRIGGER AS $$
DECLARE
    v_tipo_categoria       TEXT;
    v_categoria_id_usuario UUID;
BEGIN
    IF NEW.id_categoria IS NULL THEN
        RETURN NEW;
    END IF;

    IF NEW.tipo NOT IN ('renda', 'gasto') THEN
        RAISE EXCEPTION 'Lançamentos do tipo "%" não podem receber categoria.', NEW.tipo;
    END IF;

    SELECT tipo, id_usuario
      INTO v_tipo_categoria, v_categoria_id_usuario
      FROM categoria
     WHERE id = NEW.id_categoria;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Categoria inexistente (%).', NEW.id_categoria;
    END IF;

    IF v_categoria_id_usuario <> NEW.id_usuario THEN
        RAISE EXCEPTION 'Categoria inválida: a categoria (%) pertence a outro usuário.', NEW.id_categoria;
    END IF;

    IF v_tipo_categoria <> NEW.tipo THEN
        RAISE EXCEPTION 'Categoria incompatível: lançamento "%" não pode usar categoria de "%".',
            NEW.tipo, v_tipo_categoria;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_valida_transacao_categoria
BEFORE INSERT OR UPDATE ON transacao
FOR EACH ROW
EXECUTE FUNCTION valida_transacao_categoria();

-- 5. garante isolamento multiusuário em conta, fatura e parcelamento
CREATE OR REPLACE FUNCTION valida_titularidade_transacao()
RETURNS TRIGGER AS $$
DECLARE
    v_id_dono UUID;
BEGIN
    IF NEW.id_conta IS NOT NULL THEN
        SELECT id_usuario INTO v_id_dono FROM conta WHERE id = NEW.id_conta;
        IF v_id_dono IS DISTINCT FROM NEW.id_usuario THEN
            RAISE EXCEPTION 'Violação de isolamento: conta (%) não pertence ao usuário.', NEW.id_conta;
        END IF;
    END IF;

    IF NEW.id_fatura IS NOT NULL THEN
        SELECT cc.id_usuario INTO v_id_dono
          FROM fatura f
          JOIN cartao_credito cc ON cc.id = f.id_cartao_credito
         WHERE f.id = NEW.id_fatura;
        IF v_id_dono IS DISTINCT FROM NEW.id_usuario THEN
            RAISE EXCEPTION 'Violação de isolamento: fatura (%) não pertence ao usuário.', NEW.id_fatura;
        END IF;
    END IF;

    IF NEW.id_grupo_parcelamento IS NOT NULL THEN
        SELECT id_usuario INTO v_id_dono FROM grupo_parcelamento WHERE id = NEW.id_grupo_parcelamento;
        IF v_id_dono IS DISTINCT FROM NEW.id_usuario THEN
            RAISE EXCEPTION 'Violação de isolamento: parcelamento (%) não pertence ao usuário.', NEW.id_grupo_parcelamento;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_valida_titularidade_transacao
BEFORE INSERT OR UPDATE ON transacao
FOR EACH ROW
EXECUTE FUNCTION valida_titularidade_transacao();



