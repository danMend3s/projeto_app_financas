import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { pool } from '../bd.js';
import { autenticar } from '../middlewares/auth.middleware.js';

const statusFatura = ['aberta', 'fechada', 'paga'] as const;

const listarFaturasQuerySchema = z.object({
  id_cartao_credito: z.uuid('ID do cartão inválido').optional(),
  ano: z.coerce
    .number()
    .int('O ano deve ser um número inteiro')
    .min(2000, 'Ano mínimo: 2000')
    .max(2100, 'Ano máximo: 2100')
    .optional(),
  mes: z.coerce
    .number()
    .int('O mês deve ser um número inteiro')
    .min(1, 'O mês deve estar entre 1 e 12')
    .max(12, 'O mês deve estar entre 1 e 12')
    .optional(),
  status: z
    .enum(statusFatura, {
      error: 'Status inválido. Use: aberta, fechada ou paga',
    })
    .optional(),
});

const paramsIdSchema = z.object({
    id: z.uuid('ID da fatura inválido')
});

const pagarFaturaSchema = z.discriminatedUnion('fonte_pagamento', [
  z.object({
    fonte_pagamento: z.literal('conta'),
    id_conta_pagamento: z.uuid('ID da conta de pagamento inválido'),
    meio_pagamento: z
      .enum(['pix', 'debito', 'boleto', 'interno'], {
        error: 'Meio de pagamento inválido',
      })
      .default('pix'),
    data_pagamento: z.iso
      .date('Data inválida. Use o formato AAAA-MM-DD')
      .optional(),
    notas: z.string().trim().max(500).nullable().optional(),
  }),
  z.object({
    fonte_pagamento: z.literal('externo'),
    data_pagamento: z.iso
      .date('Data inválida. Use o formato AAAA-MM-DD')
      .optional(),
  }),
]);


export async function faturasRotas(app: FastifyInstance) {
  app.addHook('preHandler', autenticar);

  app.get('/faturas', async (request, reply) => {
    const validacaoQuery = listarFaturasQuerySchema.safeParse(request.query);

    if (!validacaoQuery.success) {
      return reply.status(400).send({
        erro: 'Parâmetros de filtro inválidos',
        detalhes: validacaoQuery.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const { id_cartao_credito, ano, mes, status } = validacaoQuery.data;

    try {
      const resultado = await pool.query(
        `SELECT
           f.id,
           f.id_cartao_credito,
           cc.nome AS cartao_nome,
           f.ano_faturamento,
           f.mes_faturamento,
           f.data_fechamento,
           f.data_vencimento,
           f.status,
           f.fonte_pagamento,
           f.paga_por_id_conta,
           c_pag.nome AS conta_pagamento_nome,
           f.paga_em,
           COUNT(t.id)::INT AS quantidade_lancamentos,
           COALESCE(SUM(t.valor_centavos), 0)::BIGINT AS valor_total_centavos
         FROM fatura f
         INNER JOIN cartao_credito cc ON cc.id = f.id_cartao_credito
         LEFT JOIN conta c_pag ON c_pag.id = f.paga_por_id_conta
         LEFT JOIN transacao t ON t.id_fatura = f.id
         WHERE cc.id_usuario = $1
           AND ($2::uuid IS NULL OR f.id_cartao_credito = $2::uuid)
           AND ($3::int IS NULL OR f.ano_faturamento = $3::int)
           AND ($4::int IS NULL OR f.mes_faturamento = $4::int)
           AND ($5::text IS NULL OR f.status = $5::text)
         GROUP BY f.id, cc.nome, c_pag.nome
         ORDER BY f.ano_faturamento DESC, f.mes_faturamento DESC, cc.nome ASC`,
        [
          idUsuario,
          id_cartao_credito ?? null,
          ano ?? null,
          mes ?? null,
          status ?? null,
        ]
      );

      return reply.status(200).send({
        faturas: resultado.rows,
      });
    } catch (erro: unknown) {
      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });

  app.get('/faturas/:id', async (request, reply) => {
    const validacaoParams = paramsIdSchema.safeParse(request.params);

    if (!validacaoParams.success) {
      return reply.status(400).send({
        erro: 'Parâmetro inválido',
        detalhes: validacaoParams.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const { id } = validacaoParams.data;

    try {
      const consultaFatura = await pool.query(
        `SELECT
           f.id,
           f.id_cartao_credito,
           cc.nome AS cartao_nome,
           f.ano_faturamento,
           f.mes_faturamento,
           f.data_fechamento,
           f.data_vencimento,
           f.status,
           f.fonte_pagamento,
           f.paga_por_id_conta,
           c_pag.nome AS conta_pagamento_nome,
           f.paga_em
         FROM fatura f
         INNER JOIN cartao_credito cc ON cc.id = f.id_cartao_credito
         LEFT JOIN conta c_pag ON c_pag.id = f.paga_por_id_conta
         WHERE f.id = $1 AND cc.id_usuario = $2`,
        [id, idUsuario]
      );

      const fatura = consultaFatura.rows[0];

      if (!fatura) {
        return reply.status(404).send({
          erro: 'Fatura não encontrada',
        });
      }

      const consultaLancamentos = await pool.query(
        `SELECT
           t.id,
           t.id_categoria,
           cat.nome AS categoria_nome,
           cat.cor_hex AS categoria_cor_hex,
           t.id_grupo_parcelamento,
           t.numero_parcela,
           gp.total_parcelas,
           t.descricao,
           t.valor_centavos,
           t.ocorreu_em,
           t.mes_competencia,
           t.notas,
           t.criada_em
         FROM transacao t
         LEFT JOIN categoria cat ON cat.id = t.id_categoria
         LEFT JOIN grupo_parcelamento gp ON gp.id = t.id_grupo_parcelamento
         WHERE t.id_fatura = $1 AND t.id_usuario = $2
         ORDER BY t.ocorreu_em DESC, t.criada_em DESC`,
        [id, idUsuario]
      );

      const lancamentos = consultaLancamentos.rows;
      const valorTotalCentavos = lancamentos.reduce(
        (acumulador, item) => acumulador + Number(item.valor_centavos),
        0
      );

      return reply.status(200).send({
        fatura: {
          ...fatura,
          quantidade_lancamentos: lancamentos.length,
          valor_total_centavos: valorTotalCentavos,
        },
        lancamentos,
      });
    } catch (erro: unknown) {
      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });

  app.post('/faturas/:id/pagar', async (request, reply) => {
    const validacaoParams = paramsIdSchema.safeParse(request.params);

    if (!validacaoParams.success) {
      return reply.status(400).send({
        erro: 'Parâmetro inválido',
        detalhes: validacaoParams.error.issues,
      });
    }

    const validacaoBody = pagarFaturaSchema.safeParse(request.body);

    if (!validacaoBody.success) {
      return reply.status(400).send({
        erro: 'Dados inválidos',
        detalhes: validacaoBody.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const { id } = validacaoParams.data;
    const dados = validacaoBody.data;

    const consultaFatura = await pool.query(
      `SELECT
         f.id,
         f.ano_faturamento,
         f.mes_faturamento,
         f.status,
         cc.nome AS cartao_nome,
         COALESCE(SUM(t.valor_centavos), 0)::BIGINT AS valor_total_centavos
       FROM fatura f
       INNER JOIN cartao_credito cc ON cc.id = f.id_cartao_credito
       LEFT JOIN transacao t ON t.id_fatura = f.id
       WHERE f.id = $1 AND cc.id_usuario = $2
       GROUP BY f.id, cc.nome`,
      [id, idUsuario]
    );

    const fatura = consultaFatura.rows[0];

    if (!fatura) {
      return reply.status(404).send({ erro: 'Fatura não encontrada' });
    }

    if (fatura.status === 'paga') {
      return reply.status(409).send({ erro: 'Esta fatura já está paga' });
    }

    const valorTotalCentavos = Number(fatura.valor_total_centavos);

    if (valorTotalCentavos <= 0) {
      return reply.status(409).send({
        erro: 'Não é possível pagar uma fatura sem lançamentos',
      });
    }

    if (dados.fonte_pagamento === 'conta') {
      const consultaConta = await pool.query(
        `SELECT id, nome, esta_arquivada
         FROM conta
         WHERE id = $1 AND id_usuario = $2`,
        [dados.id_conta_pagamento, idUsuario]
      );

      const conta = consultaConta.rows[0];

      if (!conta) {
        return reply.status(404).send({
          erro: 'Conta de pagamento não encontrada',
        });
      }

      if (conta.esta_arquivada) {
        return reply.status(409).send({
          erro: `Não é possível pagar usando a conta arquivada "${conta.nome}"`,
        });
      }
    }

    const dataPagamento =
      dados.data_pagamento ?? new Date().toISOString().slice(0, 10);
    const mesCompetencia = `${dataPagamento.slice(0, 7)}-01`;
    const mesFormatado = String(fatura.mes_faturamento).padStart(2, '0');
    const descricaoPagamento = `Pagamento fatura ${fatura.cartao_nome} (${mesFormatado}/${fatura.ano_faturamento})`;

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      let transacaoPagamento: Record<string, unknown> | null = null;

      if (dados.fonte_pagamento === 'conta') {
        const resultadoTransacao = await client.query(
          `INSERT INTO transacao (
             id_usuario,
             id_conta,
             tipo,
             meio_pagamento,
             descricao,
             valor_centavos,
             ocorreu_em,
             mes_competencia,
             import_hash,
             notas
           )
           VALUES ($1, $2, 'pagamento_fatura', $3, $4, $5, $6, $7, $8, $9)
           RETURNING
             id,
             id_conta,
             tipo,
             meio_pagamento,
             descricao,
             valor_centavos,
             ocorreu_em,
             mes_competencia,
             notas,
             criada_em`,
          [
            idUsuario,
            dados.id_conta_pagamento,
            dados.meio_pagamento,
            descricaoPagamento,
            valorTotalCentavos,
            dataPagamento,
            mesCompetencia,
            `pagamento_fatura:${id}`,
            dados.notas ?? null,
          ]
        );

        transacaoPagamento = resultadoTransacao.rows[0];
      }

      const resultadoFatura = await client.query(
        `UPDATE fatura
         SET
           status = 'paga',
           fonte_pagamento = $2,
           paga_por_id_conta = $3,
           paga_em = $4
         WHERE id = $1
         RETURNING
           id,
           id_cartao_credito,
           ano_faturamento,
           mes_faturamento,
           data_fechamento,
           data_vencimento,
           status,
           fonte_pagamento,
           paga_por_id_conta,
           paga_em`,
        [
          id,
          dados.fonte_pagamento,
          dados.fonte_pagamento === 'conta' ? dados.id_conta_pagamento : null,
          dataPagamento,
        ]
      );

      await client.query('COMMIT');

      return reply.status(200).send({
        fatura: resultadoFatura.rows[0],
        transacao_pagamento: transacaoPagamento,
      });
    } catch (erro: unknown) {
      await client.query('ROLLBACK');

      const erroPg = erro as { code?: string; message?: string };

      if (erroPg.code === 'P0001') {
        return reply.status(400).send({
          erro: erroPg.message ?? 'Violação de regra financeira no banco',
        });
      }

      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    } finally {
      client.release();
    }
  });


  app.post('/faturas/:id/estornar', async (request, reply) => {
    const validacaoParams = paramsIdSchema.safeParse(request.params);

    if (!validacaoParams.success) {
      return reply.status(400).send({
        erro: 'Parâmetro inválido',
        detalhes: validacaoParams.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const { id } = validacaoParams.data;

    const consultaFatura = await pool.query(
      `SELECT f.id, f.status, f.fonte_pagamento
       FROM fatura f
       INNER JOIN cartao_credito cc ON cc.id = f.id_cartao_credito
       WHERE f.id = $1 AND cc.id_usuario = $2`,
      [id, idUsuario]
    );

    const fatura = consultaFatura.rows[0];

    if (!fatura) {
      return reply.status(404).send({ erro: 'Fatura não encontrada' });
    }

    if (fatura.status !== 'paga') {
      return reply.status(409).send({
        erro: 'Apenas faturas pagas podem ser estornadas',
      });
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      let transacaoEstornada = false;

      if (fatura.fonte_pagamento === 'conta') {
        const resultadoDelete = await client.query(
          `DELETE FROM transacao
           WHERE id_usuario = $1
             AND tipo = 'pagamento_fatura'
             AND import_hash = $2`,
          [idUsuario, `pagamento_fatura:${id}`]
        );

        transacaoEstornada = (resultadoDelete.rowCount ?? 0) > 0;
      }

      const resultadoFatura = await client.query(
        `UPDATE fatura
         SET
           status = CASE
             WHEN CURRENT_DATE >= data_fechamento THEN 'fechada'
             ELSE 'aberta'
           END,
           fonte_pagamento = NULL,
           paga_por_id_conta = NULL,
           paga_em = NULL
         WHERE id = $1
         RETURNING
           id,
           id_cartao_credito,
           ano_faturamento,
           mes_faturamento,
           data_fechamento,
           data_vencimento,
           status,
           fonte_pagamento,
           paga_por_id_conta,
           paga_em`,
        [id]
      );

      await client.query('COMMIT');

      return reply.status(200).send({
        mensagem: 'Pagamento da fatura estornado com sucesso',
        transacao_pagamento_removida: transacaoEstornada,
        fatura: resultadoFatura.rows[0],
      });
    } catch (erro: unknown) {
      await client.query('ROLLBACK');

      const erroPg = erro as { code?: string; message?: string };

      if (erroPg.code === 'P0001') {
        return reply.status(400).send({
          erro: erroPg.message ?? 'Violação de regra financeira no banco',
        });
      }

      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    } finally {
      client.release();
    }
  });
}