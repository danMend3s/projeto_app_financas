import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { pool } from '../bd.js';
import { autenticar } from '../middlewares/auth.middleware.js';

const criarCartaoSchema = z.object({
  id_instituicao: z.uuid('ID da instituição inválido'),
  nome: z.string().trim().min(2, 'O nome precisa ter pelo menos 2 caracteres'),
  limite_centavos: z
    .number()
    .int('O limite deve ser um número inteiro em centavos')
    .min(0, 'O limite não pode ser negativo'),
  dia_fechamento: z
    .number()
    .int('O dia de fechamento deve ser um número inteiro')
    .min(1, 'O dia de fechamento deve estar entre 1 e 31')
    .max(31, 'O dia de fechamento deve estar entre 1 e 31'),
  dia_vencimento: z
    .number()
    .int('O dia de vencimento deve ser um número inteiro')
    .min(1, 'O dia de vencimento deve estar entre 1 e 31')
    .max(31, 'O dia de vencimento deve estar entre 1 e 31'),
});

const listarCartoesQuerySchema = z.object({
  incluir_arquivados: z.enum(['true', 'false']).optional(),
});

const paramsIdSchema = z.object({
  id: z.uuid('ID inválido'),
});

const atualizarCartaoSchema = z
  .object({
    id_instituicao: z.uuid('ID da instituição inválido').optional(),
    nome: z.string().trim().min(2, 'O nome precisa ter pelo menos 2 caracteres').optional(),
    limite_centavos: z
      .number()
      .int('O limite deve ser um número inteiro em centavos')
      .min(0, 'O limite não pode ser negativo')
      .optional(),
    dia_fechamento: z
      .number()
      .int('O dia de fechamento deve ser um número inteiro')
      .min(1, 'O dia de fechamento deve estar entre 1 e 31')
      .max(31, 'O dia de fechamento deve estar entre 1 e 31')
      .optional(),
    dia_vencimento: z
      .number()
      .int('O dia de vencimento deve ser um número inteiro')
      .min(1, 'O dia de vencimento deve estar entre 1 e 31')
      .max(31, 'O dia de vencimento deve estar entre 1 e 31')
      .optional(),
    esta_arquivado: z.boolean().optional(),
  })
  .refine(
    (dados) => Object.values(dados).some((valor) => valor !== undefined),
    {
      message: 'Informe ao menos um campo para atualizar',
    }
  );

export async function cartoesRotas(app: FastifyInstance) {
  app.addHook('preHandler', autenticar);

  app.post('/cartoes', async (request, reply) => {
    const validacao = criarCartaoSchema.safeParse(request.body);

    if (!validacao.success) {
      return reply.status(400).send({
        erro: 'Dados inválidos',
        detalhes: validacao.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const {
      id_instituicao,
      nome,
      limite_centavos,
      dia_fechamento,
      dia_vencimento,
    } = validacao.data;

    try {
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

      const resultado = await pool.query(
        `INSERT INTO cartao_credito (
           id_usuario,
           id_instituicao,
           nome,
           limite_centavos,
           dia_fechamento,
           dia_vencimento
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING
           id,
           id_instituicao,
           nome,
           limite_centavos,
           dia_fechamento,
           dia_vencimento,
           esta_arquivado,
           criada_em`,
        [
          idUsuario,
          id_instituicao,
          nome,
          limite_centavos,
          dia_fechamento,
          dia_vencimento,
        ]
      );

      return reply.status(201).send({
        cartao: resultado.rows[0],
      });
    } catch (erro: unknown) {
      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });

  app.get('/cartoes', async (request, reply) => {
    const validacaoQuery = listarCartoesQuerySchema.safeParse(request.query);

    if (!validacaoQuery.success) {
      return reply.status(400).send({
        erro: 'Parâmetro de filtro inválido',
        detalhes: validacaoQuery.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const incluirArquivados = validacaoQuery.data.incluir_arquivados === 'true';

    const resultado = await pool.query(
      `SELECT
         cc.id,
         cc.id_instituicao,
         i.nome AS instituicao_nome,
         i.cor_hex AS instituicao_cor_hex,
         cc.nome,
         cc.limite_centavos,
         cc.dia_fechamento,
         cc.dia_vencimento,
         cc.esta_arquivado,
         cc.criada_em
       FROM cartao_credito cc
       INNER JOIN instituicao i ON i.id = cc.id_instituicao
       WHERE cc.id_usuario = $1
         AND ($2::boolean OR cc.esta_arquivado = FALSE)
       ORDER BY cc.esta_arquivado ASC, cc.nome ASC`,
      [idUsuario, incluirArquivados]
    );

    return reply.status(200).send({
      cartoes: resultado.rows,
    });
  });

  app.patch('/cartoes/:id', async (request, reply) => {
    const validacaoParams = paramsIdSchema.safeParse(request.params);
    if (!validacaoParams.success) {
      return reply.status(400).send({
        erro: 'Parâmetro inválido',
        detalhes: validacaoParams.error.issues,
      });
    }

    const validacaoBody = atualizarCartaoSchema.safeParse(request.body);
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
      limite_centavos,
      dia_fechamento,
      dia_vencimento,
      esta_arquivado,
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
        `UPDATE cartao_credito
         SET id_instituicao = COALESCE($1, id_instituicao),
             nome = COALESCE($2, nome),
             limite_centavos = COALESCE($3, limite_centavos),
             dia_fechamento = COALESCE($4, dia_fechamento),
             dia_vencimento = COALESCE($5, dia_vencimento),
             esta_arquivado = COALESCE($6, esta_arquivado)
         WHERE id = $7 AND id_usuario = $8
         RETURNING
           id,
           id_instituicao,
           nome,
           limite_centavos,
           dia_fechamento,
           dia_vencimento,
           esta_arquivado,
           criada_em`,
        [
          id_instituicao ?? null,
          nome ?? null,
          limite_centavos ?? null,
          dia_fechamento ?? null,
          dia_vencimento ?? null,
          esta_arquivado ?? null,
          id,
          idUsuario,
        ]
      );

      if (!resultado.rows[0]) {
        return reply.status(404).send({ erro: 'Cartão não encontrado' });
      }

      return reply.status(200).send({
        cartao: resultado.rows[0],
      });
    } catch (erro: unknown) {
      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });

  app.delete('/cartoes/:id', async (request, reply) => {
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
        `DELETE FROM cartao_credito
         WHERE id = $1 AND id_usuario = $2`,
        [id, idUsuario]
      );

      if (!resultado.rowCount) {
        return reply.status(404).send({ erro: 'Cartão não encontrado' });
      }

      return reply.status(200).send({
        mensagem: 'Cartão excluído com sucesso',
      });
    } catch (erro: unknown) {
      const erroPg = erro as { code?: string };

      if (erroPg.code === '23503') {
        return reply.status(409).send({
          erro: 'Não é possível excluir este cartão pois existem faturas ou transações vinculadas a ele. Considere arquivá-lo.',
        });
      }

      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });
}