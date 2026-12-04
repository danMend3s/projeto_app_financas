# Diagrama Entidade-Relacionamento (DER)

```mermaid
erDiagram
    USUARIO {
        uuid id PK
        text nome
        text email UK
        text senha_hash
        text versao_politica_privacidade
        timestamptz politica_privacidade_aceita_em
        timestamptz criada_em
        timestamptz atualizada_em
    }

    INSTITUICAO {
        uuid id PK
        uuid id_usuario FK
        text nome
        varchar cor_hex
        timestamptz criada_em
    }

    CONTA {
        uuid id PK
        uuid id_usuario FK
        uuid id_instituicao FK
        text nome
        text tipo
        bigint saldo_inicial_centavos
        boolean incluir_no_total
        boolean esta_arquivada
        timestamptz criada_em
    }

    CARTAO_CREDITO {
        uuid id PK
        uuid id_usuario FK
        uuid id_instituicao FK
        text nome
        bigint limite_centavos
        smallint dia_fechamento
        smallint dia_vencimento
        boolean esta_arquivado
        timestamptz criada_em
    }

    FATURA {
        uuid id PK
        uuid id_cartao_credito FK
        smallint ano_faturamento
        smallint mes_faturamento
        date data_fechamento
        date data_vencimento
        text status
        text fonte_pagamento
        uuid paga_por_id_conta FK
        timestamptz paga_em
    }

    CATEGORIA {
        uuid id PK
        uuid id_usuario FK
        text nome
        text tipo
        varchar cor_hex
        text icone
    }

    GRUPO_PARCELAMENTO {
        uuid id PK
        uuid id_usuario FK
        text descricao
        bigint valor_total_centavos
        smallint total_parcelas
        date data_compra
        timestamptz criada_em
    }

    TRANSACAO {
        uuid id PK
        uuid id_usuario FK
        uuid id_conta FK
        uuid id_fatura FK
        uuid id_categoria FK
        uuid id_grupo_parcelamento FK
        smallint numero_parcela
        uuid id_grupo_transferencia
        text tipo
        text meio_pagamento
        text descricao
        bigint valor_centavos
        date ocorreu_em
        date mes_competencia
        text import_hash
        text notas
        timestamptz criada_em
    }

    USUARIO ||--o{ INSTITUICAO : "possui"
    USUARIO ||--o{ CONTA : "possui"
    USUARIO ||--o{ CARTAO_CREDITO : "possui"
    USUARIO ||--o{ CATEGORIA : "define"
    USUARIO ||--o{ GRUPO_PARCELAMENTO : "cria"
    USUARIO ||--o{ TRANSACAO : "registra"

    INSTITUICAO ||--o{ CONTA : "agrupa"
    INSTITUICAO ||--o{ CARTAO_CREDITO : "emite"

    CARTAO_CREDITO ||--o{ FATURA : "gera"
    CONTA |o--o{ FATURA : "quita"

    CONTA |o--o{ TRANSACAO : "movimenta"
    FATURA |o--o{ TRANSACAO : "compoe"
    CATEGORIA |o--o{ TRANSACAO : "classifica"
    GRUPO_PARCELAMENTO |o--o{ TRANSACAO : "desdobra"
```