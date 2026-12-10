import type { FastifyInstance } from "fastify";
import {z} from 'zod';
import {pool} from '../bd.js';
import { autenticar } from "../middlewares/auth.middleware.js";
import { request } from "node:http";

const tiposConta = ['corrente', 'reserva','carteira','investimento','beneficios',] as const;

const criarContaSchema = z.object({
    id_instituicao: z.uuid('Id da instituição inválido'),
    nome: z.string().trim().min(2, 'O nome precisa ter pelo menos 2 caracteres'),
    tipo: z.enum(tiposConta, {
        error: 'Tipo inválido. Use: corrente, reserva, carteira, investimento ou beneficios'
    }),
    saldo_inicial_centavos: z
    .number()
    .int('O saldo inicial deve ser um número inteiro em centavos')
    .default(0),
    incluir_no_total: z.boolean().default(true),
});

const listarContasQuerySchema = z.object({
    incluir_arquivadas: z.enum(['true', 'false']).optional(),
});

const paramsIdSchema = z.object({
  id: z.uuid('ID inválido'),
});

const atualizarContaSchema = z
  .object({
    id_instituicao: z.uuid('ID da instituição inválido').optional(),
    nome: z.string().trim().min(2, 'O nome precisa ter pelo menos 2 caracteres').optional(),
    tipo: z
      .enum(tiposConta, {
        error: 'Tipo inválido. Use: corrente, reserva, carteira, investimento ou beneficios',
      })
      .optional(),
    saldo_inicial_centavos: z
      .number()
      .int('O saldo inicial deve ser um número inteiro em centavos')
      .optional(),
    incluir_no_total: z.boolean().optional(),
    esta_arquivada: z.boolean().optional(),
  })
  .refine(
    (dados) => Object.values(dados).some((valor) => valor !== undefined),
    {
      message: 'Informe ao menos um campo para atualizar',
    }
  );

export async function contasRotas(app:FastifyInstance) {
    app.addHook('preHandler', autenticar);

    app.post('/contas', async (request, reply) => {
        const validacao = criarContaSchema.safeParse(request.body);

        if(!validacao.success) {
            return reply.status(400).send({
                erro: 'Dados inválidos',
                detalhes: validacao.error.issues,
            });
        }

        const idUsuario = request.user.sub;
        const {
            id_instituicao,
            nome,
            tipo,
            saldo_inicial_centavos,
            incluir_no_total,
        } = validacao.data;

        try {
            const instituicao = await pool.query('SELECT id FROM instituicao WHERE id = $1 AND id_usuario = $2',[id_instituicao,idUsuario]);

            if (!instituicao.rows[0]) {
                return reply.status(404).send({
                    erro: 'Instituição não encontrada',
                });
            }

            const resultado = await pool.query('INSERT INTO conta (id_usuario,id_instituicao, nome, tipo, saldo_inicial_centavos, incluir_no_total) VALUES ($1,$2, $3, $4, $5, $6) RETURNING id, id_instituicao, nome, tipo, saldo_inicial_centavos, incluir_no_total,esta_arquivada, criada_em', [idUsuario,id_instituicao,nome, tipo, saldo_inicial_centavos, incluir_no_total]);

            return reply.status(201).send({
                conta: resultado.rows[0],
            });
        } catch (erro: unknown) {
            app.log.error(erro);
            return reply.status(500).send({erro: 'Erro interno no servidor'});
        }
    });

    app.get('/contas', async (request, reply) => {
        const validacaoQuery = listarContasQuerySchema.safeParse(request.query);

        if (!validacaoQuery.success) {
            return reply.status(400).send({
                erro: 'Parâmetro de filtro inválido',
                detalhes: validacaoQuery.error.issues,
            });
        }

        const idUsuario = request.user.sub;
        const incluirArquivadas = validacaoQuery.data.incluir_arquivadas === 'true';

        const resultado = await pool.query(
          `SELECT
            c.id,
            c.id_instituicao,
            i.nome AS instituicao_nome,
            i.cor_hex AS instituicao_cor_hex,
            c.nome,
            c.tipo,
            c.saldo_inicial_centavos,
            c.saldo_inicial_centavos + COALESCE(
              SUM(
                CASE
                  WHEN t.tipo IN ('renda', 'transferencia_entrada', 'ajuste_rendimento') THEN t.valor_centavos
                  WHEN t.tipo IN ('gasto', 'transferencia_saida', 'pagamento_fatura') THEN -t.valor_centavos
                  ELSE 0
                END
              ),
              0
            )::BIGINT AS saldo_atual_centavos,
            c.incluir_no_total,
            c.esta_arquivada,
            c.criada_em
          FROM conta c
          INNER JOIN instituicao i ON i.id = c.id_instituicao
          LEFT JOIN transacao t ON t.id_conta = c.id
          WHERE c.id_usuario = $1
            AND ($2::boolean OR c.esta_arquivada = FALSE)
          GROUP BY c.id, i.nome, i.cor_hex
          ORDER BY c.esta_arquivada ASC, c.nome ASC`,
          [idUsuario, incluirArquivadas]
        );

        const saldoTotalCentavos = resultado.rows
        .filter((conta) => !conta.esta_arquivada && conta.incluir_no_total)
        .reduce(
          (acumulador, conta) => acumulador + Number(conta.saldo_atual_centavos),
          0
        );

      return reply.status(200).send({
        saldo_total_centavos: saldoTotalCentavos,
        contas: resultado.rows
      });
    });

    app.patch('/contas/:id', async (request, reply) => {
    const validacaoParams = paramsIdSchema.safeParse(request.params);
    if (!validacaoParams.success) {
      return reply.status(400).send({
        erro: 'Parâmetro inválido',
        detalhes: validacaoParams.error.issues,
      });
    }

    const validacaoBody = atualizarContaSchema.safeParse(request.body);
    if (!validacaoBody.success) {
      return reply.status(400).send({
        erro: 'Dados inválidos',
        detalhes: validacaoBody.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const { id } = validacaoParams.data;
    const {
      id_instituicao,
      nome,
      tipo,
      saldo_inicial_centavos,
      incluir_no_total,
      esta_arquivada,
    } = validacaoBody.data;

    try {
      if (id_instituicao !== undefined) {
        const instituicao = await pool.query(
          `SELECT id
           FROM instituicao
           WHERE id = $1 AND id_usuario = $2`,
          [id_instituicao, idUsuario]
        );

        if (!instituicao.rows[0]) {
          return reply.status(404).send({
            erro: 'Instituição não encontrada',
          });
        }
      }

      const resultado = await pool.query(
        `UPDATE conta
         SET id_instituicao = COALESCE($1, id_instituicao),
             nome = COALESCE($2, nome),
             tipo = COALESCE($3, tipo),
             saldo_inicial_centavos = COALESCE($4, saldo_inicial_centavos),
             incluir_no_total = COALESCE($5, incluir_no_total),
             esta_arquivada = COALESCE($6, esta_arquivada)
         WHERE id = $7 AND id_usuario = $8
         RETURNING
           id,
           id_instituicao,
           nome,
           tipo,
           saldo_inicial_centavos,
           incluir_no_total,
           esta_arquivada,
           criada_em`,
        [
          id_instituicao ?? null,
          nome ?? null,
          tipo ?? null,
          saldo_inicial_centavos ?? null,
          incluir_no_total ?? null,
          esta_arquivada ?? null,
          id,
          idUsuario,
        ]
      );

      if (!resultado.rows[0]) {
        return reply.status(404).send({ erro: 'Conta não encontrada' });
      }

      return reply.status(200).send({
        conta: resultado.rows[0],
      });
    } catch (erro: unknown) {
      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });

  app.delete('/contas/:id', async (request, reply) => {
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
      const resultado = await pool.query(
        `DELETE FROM conta
         WHERE id = $1 AND id_usuario = $2`,
        [id, idUsuario]
      );

      if (!resultado.rowCount) {
        return reply.status(404).send({ erro: 'Conta não encontrada' });
      }

      return reply.status(200).send({
        mensagem: 'Conta excluída com sucesso',
      });
    } catch (erro: unknown) {
      const erroPg = erro as { code?: string };

      if (erroPg.code === '23503') {
        return reply.status(409).send({
          erro: 'Não é possível excluir esta conta pois existem transações vinculadas a ela. Considere arquivá-la.',
        });
      }

      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });
}