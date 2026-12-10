import type { FastifyInstance } from "fastify/types/instance.js";
import {z} from 'zod';
import {pool} from '../bd.js';
import { autenticar } from "../middlewares/auth.middleware.js";
import { randomUUID } from "node:crypto";
import { PoolClient } from "pg";
import { calcularDadosFatura,dividirEmParcelas, type DadosFaturaCalculada } from "../utils/cartao.utils.js";

const tiposTransacaoConta = ['renda', 'gasto', 'ajuste_rendimento'] as const;

const meiosPagamentoConta = ['pix', 'debito', 'dinheiro', 'boleto', 'ted_doc','interno',] as const;

function calcularMesCompetencia(dataIso: string): string {
    return `${dataIso.slice(0, 7)}-01`;
}

const criarTransacaoContaSchema = z
  .object({ 
    id_conta: z.uuid('ID da conta inválido'),
    id_categoria: z.uuid('ID da categoria inválido').nullable().optional(),
    tipo: z.enum(tiposTransacaoConta, {
      error: 'Tipo inválido. Use: renda, gasto ou ajuste_rendimento',
    }),
    meio_pagamento: z.enum(meiosPagamentoConta, {
      error: 'Meio de pagamento inválido para conta (não pode ser crédito)',
    }),
    descricao: z.string().trim().min(2, 'A descrição precisa ter pelo menos 2 caracteres'),
    valor_centavos: z
      .number()
      .int('O valor deve ser um número inteiro em centavos')
      .positive('O valor precisa ser maior que zero'),
    ocorreu_em: z.iso.date('Data inválida. Use o formato AAAA-MM-DD'),
    notas: z.string().trim().max(500).nullable().optional(),
  })
  .refine(
    (dados) => !(dados.tipo === 'ajuste_rendimento' && dados.id_categoria),
    {
      message: 'Lançamentos de ajuste_rendimento não podem ter categoria',
      path: ['id_categoria'],
    }
  );

const atualizarTransacaoSchema = z
  .object({
    descricao: z
      .string()
      .trim()
      .min(2, 'A descrição precisa ter pelo menos 2 caracteres')
      .optional(),
    id_categoria: z.uuid('ID da categoria inválido').nullable().optional(),
    valor_centavos: z
      .number()
      .int('O valor deve ser um número inteiro em centavos')
      .positive('O valor precisa ser maior que zero')
      .optional(),
    ocorreu_em: z.iso
      .date('Data inválida. Use o formato AAAA-MM-DD')
      .optional(),
    notas: z.string().trim().max(500).nullable().optional(),
  })
  .refine((dados) => Object.keys(dados).length > 0, {
    message: 'Envie pelo menos um campo para atualizar',
  });

const todosTiposTransacao = [
  ...tiposTransacaoConta,
  'transferencia_entrada',
  'transferencia_saida',
  'pagamento_fatura',
] as const;

const listarTransacoesQuerySchema = z.object({
  mes: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês inválido. Use o formato AAAA-MM (ex: 2026-12)')
    .optional(),
  id_conta: z.uuid('ID da conta inválido').optional(),
  id_categoria: z.uuid('ID da categoria inválido').optional(),
  tipo: z
    .enum(todosTiposTransacao, {
      error: 'Tipo de transação inválido',
    })
    .optional(),
});

const criarTransferenciaSchema = z
.object ({
    id_conta_origem: z.uuid('ID da conta de origem inválido'),
    id_conta_destino: z.uuid('ID da conta de destino inválido'),
    meio_pagamento: z
    .enum(meiosPagamentoConta , {
        error: 'Meio de pagamento inválido para transferência entre contas'
    })
    .default('interno'),
    descricao: z
    .string()
    .trim()
    .min(2, 'A descrição precisa ter pelo menos 2 caracteres')
    .default('Transferência entre contas'),
    valor_centavos: z
    .number()
    .int('O valor deve ser um número inteiro em centavos')
    .positive('O valor precisa ser maior que zero'),
    ocorreu_em: z.iso.date('Data inválida. Use o formato AAAA-MM-DD'),
    notas: z.string().trim().max(500).nullable().optional(),
})
.refine((dados) => dados.id_conta_origem !== dados.id_conta_destino, {
    message: 'A conta de origem e a conta de destino devem ser diferentes',
    path: ['id_conta_destino'],
});

const paramsIdSchema = z.object({
    id: z.uuid('Id inválido'),
});

const criarTransacaoCartaoSchema = z
  .object({
    id_cartao_credito: z.uuid('ID do cartão inválido'),
    id_categoria: z.uuid('ID da categoria inválido').nullable().optional(),
    descricao: z.string().trim().min(2, 'A descrição precisa ter pelo menos 2 caracteres'),
    valor_centavos: z
      .number()
      .int('O valor deve ser um número inteiro em centavos')
      .positive('O valor precisa ser maior que zero'),
    ocorreu_em: z.iso.date('Data inválida. Use o formato AAAA-MM-DD'),
    total_parcelas: z
      .number()
      .int('O número de parcelas deve ser inteiro')
      .min(1, 'Mínimo de 1 parcela')
      .max(60, 'Máximo de 60 parcelas')
      .default(1),
    notas: z.string().trim().max(500).nullable().optional(),
  })
  .refine((dados) => dados.valor_centavos >= dados.total_parcelas, {
    message: 'O valor total precisa ser de pelo menos 1 centavo por parcela',
    path: ['valor_centavos'],
  });

async function obterOuCriarFatura(
  client: PoolClient,
  idCartaoCredito: string,
  dadosFatura: DadosFaturaCalculada
): Promise<string> {
  await client.query(
    `INSERT INTO fatura (
       id_cartao_credito,
       ano_faturamento,
       mes_faturamento,
       data_fechamento,
       data_vencimento
     )
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (id_cartao_credito, ano_faturamento, mes_faturamento) DO NOTHING`,
    [
      idCartaoCredito,
      dadosFatura.ano_faturamento,
      dadosFatura.mes_faturamento,
      dadosFatura.data_fechamento,
      dadosFatura.data_vencimento,
    ]
  );

  const resultado = await client.query(
    `SELECT id
     FROM fatura
     WHERE id_cartao_credito = $1
       AND ano_faturamento = $2
       AND mes_faturamento = $3`,
    [idCartaoCredito, dadosFatura.ano_faturamento, dadosFatura.mes_faturamento]
  );

  return resultado.rows[0].id;
}


  export async function transacoesRotas(app: FastifyInstance) {
  app.addHook('preHandler', autenticar);

  app.post('/transacoes/conta', async (request, reply) => {
    const validacao = criarTransacaoContaSchema.safeParse(request.body);

    if (!validacao.success) {
      return reply.status(400).send({
        erro: 'Dados inválidos',
        detalhes: validacao.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const {
      id_conta,
      id_categoria,
      tipo,
      meio_pagamento,
      descricao,
      valor_centavos,
      ocorreu_em,
      notas,
    } = validacao.data;

    const mesCompetencia = calcularMesCompetencia(ocorreu_em);

    try {
      const conta = await pool.query(
        `SELECT id, esta_arquivada
         FROM conta
         WHERE id = $1 AND id_usuario = $2`,
        [id_conta, idUsuario]
      );

      if (!conta.rows[0]) {
        return reply.status(404).send({
          erro: 'Conta não encontrada',
        });
      }

      if (conta.rows[0].esta_arquivada) {
        return reply.status(409).send({
          erro: 'Não é possível registrar transações em uma conta arquivada',
        });
      }

      const resultado = await pool.query(
        `INSERT INTO transacao (
           id_usuario,
           id_conta,
           id_categoria,
           tipo,
           meio_pagamento,
           descricao,
           valor_centavos,
           ocorreu_em,
           mes_competencia,
           notas
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING
           id,
           id_conta,
           id_categoria,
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
          id_conta,
          id_categoria ?? null,
          tipo,
          meio_pagamento,
          descricao,
          valor_centavos,
          ocorreu_em,
          mesCompetencia,
          notas ?? null,
        ]
      );

      return reply.status(201).send({
        transacao: resultado.rows[0],
      });
    } catch (erro: unknown) {
      const erroPg = erro as { code?: string; message?: string };

      if (erroPg.code === 'P0001') {
        return reply.status(400).send({
          erro: erroPg.message ?? 'Violação de regra financeira no banco',
        });
      }

      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });

  app.get('/transacoes', async (request, reply) => {
    const validacaoQuery = listarTransacoesQuerySchema.safeParse(request.query);

    if (!validacaoQuery.success) {
      return reply.status(400).send({
        erro: 'Parâmetros de filtro inválidos',
        detalhes: validacaoQuery.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const { mes, id_conta, id_categoria, tipo } = validacaoQuery.data;
    const mesCompetencia = mes ? `${mes}-01` : null;

    try {
      const resultado = await pool.query(
        `SELECT
           t.id,
           t.id_conta,
           c.nome AS conta_nome,
           t.id_fatura,
           t.id_categoria,
           cat.nome AS categoria_nome,
           cat.cor_hex AS categoria_cor_hex,
           t.tipo,
           t.meio_pagamento,
           t.descricao,
           t.valor_centavos,
           t.ocorreu_em,
           t.mes_competencia,
           t.notas,
           t.criada_em
         FROM transacao t
         LEFT JOIN conta c ON c.id = t.id_conta
         LEFT JOIN categoria cat ON cat.id = t.id_categoria
         WHERE t.id_usuario = $1
           AND ($2::date IS NULL OR t.mes_competencia = $2::date)
           AND ($3::uuid IS NULL OR t.id_conta = $3::uuid)
           AND ($4::uuid IS NULL OR t.id_categoria = $4::uuid)
           AND ($5::text IS NULL OR t.tipo = $5::text)
         ORDER BY t.ocorreu_em DESC, t.criada_em DESC`,
        [
          idUsuario,
          mesCompetencia,
          id_conta ?? null,
          id_categoria ?? null,
          tipo ?? null,
        ]
      );

      const resumo = resultado.rows.reduce(
        (acumulador, transacao) => {
          const valor = Number(transacao.valor_centavos);

          if (transacao.tipo === 'renda' || transacao.tipo === 'ajuste_rendimento') {
            acumulador.total_rendas_centavos += valor;
          } else if (transacao.tipo === 'gasto') {
            acumulador.total_gastos_centavos += valor;
          }

          return acumulador;
        },
        {
          total_rendas_centavos: 0,
          total_gastos_centavos: 0,
        }
      );

      return reply.status(200).send({
        resumo: {
          ...resumo,
          saldo_periodo_centavos:
            resumo.total_rendas_centavos - resumo.total_gastos_centavos,
        },
        transacoes: resultado.rows,
      });
    } catch (erro: unknown) {
      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });

  app.post('/transacoes/transferencia', async (request, reply) => {
    const validacao = criarTransferenciaSchema.safeParse(request.body);

    if (!validacao.success) {
      return reply.status(400).send({
        erro: 'Dados inválidos',
        detalhes: validacao.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const {
      id_conta_origem,
      id_conta_destino,
      meio_pagamento,
      descricao,
      valor_centavos,
      ocorreu_em,
      notas,
    } = validacao.data;

    const mesCompetencia = calcularMesCompetencia(ocorreu_em);

    const contas = await pool.query(
      `SELECT id, nome, esta_arquivada
       FROM conta
       WHERE id IN ($1, $2) AND id_usuario = $3`,
      [id_conta_origem, id_conta_destino, idUsuario]
    );

    if (contas.rows.length !== 2) {
      return reply.status(404).send({
        erro: 'Conta de origem ou destino não encontrada',
      });
    }

    const contaArquivada = contas.rows.find((conta) => conta.esta_arquivada);
    if (contaArquivada) {
      return reply.status(409).send({
        erro: `Não é possível transferir usando a conta arquivada "${contaArquivada.nome}"`,
      });
    }

    const idGrupoTransferencia = randomUUID();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const saida = await client.query(
        `INSERT INTO transacao (
           id_usuario,
           id_conta,
           id_grupo_transferencia,
           tipo,
           meio_pagamento,
           descricao,
           valor_centavos,
           ocorreu_em,
           mes_competencia,
           notas
         )
         VALUES ($1, $2, $3, 'transferencia_saida', $4, $5, $6, $7, $8, $9)
         RETURNING
           id,
           id_conta,
           id_grupo_transferencia,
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
          id_conta_origem,
          idGrupoTransferencia,
          meio_pagamento,
          descricao,
          valor_centavos,
          ocorreu_em,
          mesCompetencia,
          notas ?? null,
        ]
      );

      const entrada = await client.query(
        `INSERT INTO transacao (
           id_usuario,
           id_conta,
           id_grupo_transferencia,
           tipo,
           meio_pagamento,
           descricao,
           valor_centavos,
           ocorreu_em,
           mes_competencia,
           notas
         )
         VALUES ($1, $2, $3, 'transferencia_entrada', $4, $5, $6, $7, $8, $9)
         RETURNING
           id,
           id_conta,
           id_grupo_transferencia,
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
          id_conta_destino,
          idGrupoTransferencia,
          meio_pagamento,
          descricao,
          valor_centavos,
          ocorreu_em,
          mesCompetencia,
          notas ?? null,
        ]
      );

      await client.query('COMMIT');

      return reply.status(201).send({
        id_grupo_transferencia: idGrupoTransferencia,
        saida: saida.rows[0],
        entrada: entrada.rows[0],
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

  app.delete('/transacoes/:id', async (request, reply) => {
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
      const consulta = await pool.query(
        `SELECT id, tipo, id_grupo_transferencia, id_grupo_parcelamento
         FROM transacao
         WHERE id = $1 AND id_usuario = $2`,
        [id, idUsuario]
      );

      const transacao = consulta.rows[0];

      if (!transacao) {
        return reply.status(404).send({
          erro: 'Transação não encontrada',
        });
      }

      if (transacao.tipo === 'pagamento_fatura') {
        return reply.status(409).send({
          erro: 'Pagamentos de fatura não podem ser excluídos diretamente. Use a rota de estorno de fatura.',
        });
      }

      if (transacao.id_grupo_transferencia) {
        const resultado = await pool.query(
          `DELETE FROM transacao
           WHERE id_grupo_transferencia = $1 AND id_usuario = $2`,
          [transacao.id_grupo_transferencia, idUsuario]
        );

        return reply.status(200).send({
          mensagem: 'Transferência excluída com sucesso (saída e entrada removidas)',
          removidas: resultado.rowCount,
        });
      }

      if (transacao.id_grupo_parcelamento) {
        await pool.query(
          `DELETE FROM grupo_parcelamento
           WHERE id = $1 AND id_usuario = $2`,
          [transacao.id_grupo_parcelamento, idUsuario]
        );

        return reply.status(200).send({
          mensagem: 'Compra parcelada e todas as suas parcelas foram excluídas com sucesso',
        });
      }

      await pool.query(
        `DELETE FROM transacao
         WHERE id = $1 AND id_usuario = $2`,
        [id, idUsuario]
      );

      return reply.status(200).send({
        mensagem: 'Transação excluída com sucesso',
      });
    } catch (erro: unknown) {
      const erroPg = erro as { code?: string; message?: string };

      if (erroPg.code === 'P0001') {
        return reply.status(409).send({
          erro: erroPg.message ?? 'Operação bloqueada por regra financeira no banco',
        });
      }

      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });

  app.post('/transacoes/cartao', async (request, reply) => {
    const validacao = criarTransacaoCartaoSchema.safeParse(request.body);

    if (!validacao.success) {
      return reply.status(400).send({
        erro: 'Dados inválidos',
        detalhes: validacao.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const {
      id_cartao_credito,
      id_categoria,
      descricao,
      valor_centavos,
      ocorreu_em,
      total_parcelas,
      notas,
    } = validacao.data;

    const consultaCartao = await pool.query(
      `SELECT id, nome, dia_fechamento, dia_vencimento, esta_arquivado
       FROM cartao_credito
       WHERE id = $1 AND id_usuario = $2`,
      [id_cartao_credito, idUsuario]
    );

    const cartao = consultaCartao.rows[0];

    if (!cartao) {
      return reply.status(404).send({
        erro: 'Cartão de crédito não encontrado',
      });
    }

    if (cartao.esta_arquivado) {
      return reply.status(409).send({
        erro: `Não é possível lançar compras no cartão arquivado "${cartao.nome}"`,
      });
    }

    const valoresParcelas = dividirEmParcelas(valor_centavos, total_parcelas);
    const ehParcelada = total_parcelas >= 2;
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      let idGrupoParcelamento: string | null = null;

      if (ehParcelada) {
        const grupo = await client.query(
          `INSERT INTO grupo_parcelamento (
             id_usuario,
             descricao,
             valor_total_centavos,
             total_parcelas,
             data_compra
           )
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id`,
          [idUsuario, descricao, valor_centavos, total_parcelas, ocorreu_em]
        );

        idGrupoParcelamento = grupo.rows[0].id;
      }

      const transacoesCriadas: Record<string, unknown>[] = [];

      for (const [indice, valorParcela] of valoresParcelas.entries()) {
        const numeroParcela = indice + 1;
        const dadosFatura = calcularDadosFatura(
          ocorreu_em,
          cartao.dia_fechamento,
          cartao.dia_vencimento,
          numeroParcela
        );

        const idFatura = await obterOuCriarFatura(
          client,
          id_cartao_credito,
          dadosFatura
        );

        const descricaoLancamento = ehParcelada
          ? `${descricao} (${numeroParcela}/${total_parcelas})`
          : descricao;

        const resultado = await client.query(
          `INSERT INTO transacao (
             id_usuario,
             id_fatura,
             id_categoria,
             id_grupo_parcelamento,
             numero_parcela,
             tipo,
             meio_pagamento,
             descricao,
             valor_centavos,
             ocorreu_em,
             mes_competencia,
             notas
           )
           VALUES ($1, $2, $3, $4, $5, 'gasto', 'credito', $6, $7, $8, $9, $10)
           RETURNING
             id,
             id_fatura,
             id_categoria,
             id_grupo_parcelamento,
             numero_parcela,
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
            idFatura,
            id_categoria ?? null,
            idGrupoParcelamento,
            ehParcelada ? numeroParcela : null,
            descricaoLancamento,
            valorParcela,
            ocorreu_em,
            dadosFatura.mes_competencia,
            notas ?? null,
          ]
        );

        transacoesCriadas.push(resultado.rows[0]);
      }

      await client.query('COMMIT');

      return reply.status(201).send({
        id_grupo_parcelamento: idGrupoParcelamento,
        total_parcelas,
        transacoes: transacoesCriadas,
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

  app.patch('/transacoes/:id', async (request, reply) => {
    const validacaoParams = paramsIdSchema.safeParse(request.params);

    if (!validacaoParams.success) {
      return reply.status(400).send({
        erro: 'Parâmetro inválido',
        detalhes: validacaoParams.error.issues,
      });
    }

    const validacaoBody = atualizarTransacaoSchema.safeParse(request.body);

    if (!validacaoBody.success) {
      return reply.status(400).send({
        erro: 'Dados inválidos',
        detalhes: validacaoBody.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const { id } = validacaoParams.data;
    const dados = validacaoBody.data;

    try {
      const consulta = await pool.query(
        `SELECT
           id,
           id_conta,
           id_fatura,
           id_categoria,
           id_grupo_transferencia,
           id_grupo_parcelamento,
           tipo,
           descricao,
           valor_centavos,
           TO_CHAR(ocorreu_em, 'YYYY-MM-DD') AS ocorreu_em,
           TO_CHAR(mes_competencia, 'YYYY-MM-DD') AS mes_competencia,
           notas
         FROM transacao
         WHERE id = $1 AND id_usuario = $2`,
        [id, idUsuario]
      );

      const transacao = consulta.rows[0];

      if (!transacao) {
        return reply.status(404).send({ erro: 'Transação não encontrada' });
      }

      if (transacao.tipo === 'pagamento_fatura') {
        return reply.status(409).send({
          erro: 'Pagamentos de fatura não podem ser editados diretamente',
        });
      }

      if (
        transacao.id_grupo_parcelamento &&
        (dados.valor_centavos !== undefined || dados.ocorreu_em !== undefined)
      ) {
        return reply.status(409).send({
          erro: 'Para alterar valor ou data de uma compra parcelada, exclua o parcelamento e lance novamente',
        });
      }

      if (transacao.id_grupo_transferencia && dados.id_categoria !== undefined) {
        return reply.status(400).send({
          erro: 'Transferências não podem receber categoria',
        });
      }

      const novaDescricao = dados.descricao ?? transacao.descricao;
      const novaCategoria =
        dados.id_categoria !== undefined
          ? dados.id_categoria
          : transacao.id_categoria;
      const novoValor = dados.valor_centavos ?? Number(transacao.valor_centavos);
      const novaData = dados.ocorreu_em ?? transacao.ocorreu_em;
      const novoMesCompetencia =
        transacao.id_conta && dados.ocorreu_em
          ? calcularMesCompetencia(dados.ocorreu_em)
          : transacao.mes_competencia;
      const novasNotas =
        dados.notas !== undefined ? dados.notas : transacao.notas;

      if (transacao.id_grupo_transferencia) {
        const resultado = await pool.query(
          `UPDATE transacao
           SET
             descricao = $1,
             valor_centavos = $2,
             ocorreu_em = $3,
             mes_competencia = $4,
             notas = $5
           WHERE id_grupo_transferencia = $6 AND id_usuario = $7
           RETURNING
             id,
             id_conta,
             id_grupo_transferencia,
             tipo,
             meio_pagamento,
             descricao,
             valor_centavos,
             ocorreu_em,
             mes_competencia,
             notas,
             criada_em`,
          [
            novaDescricao,
            novoValor,
            novaData,
            novoMesCompetencia,
            novasNotas,
            transacao.id_grupo_transferencia,
            idUsuario,
          ]
        );

        return reply.status(200).send({
          mensagem: 'Transferência atualizada com sucesso',
          transacoes: resultado.rows,
        });
      }

      const resultado = await pool.query(
        `UPDATE transacao
         SET
           descricao = $1,
           id_categoria = $2,
           valor_centavos = $3,
           ocorreu_em = $4,
           mes_competencia = $5,
           notas = $6
         WHERE id = $7 AND id_usuario = $8
         RETURNING
           id,
           id_conta,
           id_fatura,
           id_categoria,
           id_grupo_parcelamento,
           numero_parcela,
           tipo,
           meio_pagamento,
           descricao,
           valor_centavos,
           ocorreu_em,
           mes_competencia,
           notas,
           criada_em`,
        [
          novaDescricao,
          novaCategoria,
          novoValor,
          novaData,
          novoMesCompetencia,
          novasNotas,
          id,
          idUsuario,
        ]
      );

      return reply.status(200).send({
        transacao: resultado.rows[0],
      });
    } catch (erro: unknown) {
      const erroPg = erro as { code?: string; message?: string };

      if (erroPg.code === 'P0001') {
        return reply.status(400).send({
          erro: erroPg.message ?? 'Violação de regra financeira no banco',
        });
      }

      if (erroPg.code === '23503') {
        return reply.status(404).send({
          erro: 'Categoria informada não encontrada',
        });
      }

      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });
}