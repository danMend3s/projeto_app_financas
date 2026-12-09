import type { FastifyInstance } from "fastify";
import {z} from 'zod';
import {pool} from '../bd.js';
import { autenticar } from "../middlewares/auth.middleware.js";

const criarCategoriaSchema = z.object({
    nome: z.string().trim().min(2, 'O nome precisa ter pelo menos 2 caracteres'),
    tipo: z.enum(['renda','gasto'], {
        error: 'O tipo deve ser "renda" ou "gasto"',
    }),
    cor_hex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Cor inválida. Use o formato #RRGGBB (exemplo: #6B7280)')
    .default('#6B7280'),
    icone: z.string().trim().min(1).max(50).nullable().optional(),
});

const listarCategoriasQuerySchema = z.object({
    tipo: z.enum(['renda', 'gasto'], {
        error: 'Filtro inválido. Use "renda" ou "gasto"',
    }).optional(),
});

const paramsIdSchema = z.object({
  id: z.uuid('ID inválido'),
});

const atualizarCategoriaSchema = z
  .object({
    nome: z.string().trim().min(2, 'O nome precisa ter pelo menos 2 caracteres').optional(),
    cor_hex: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Cor inválida. Use o formato #RRGGBB (exemplo: #6B7280)')
      .optional(),
    icone: z.string().trim().min(1).max(50).nullable().optional(),
  })
  .refine(
    (dados) =>
      dados.nome !== undefined ||
      dados.cor_hex !== undefined ||
      dados.icone !== undefined,
    {
      message: 'Informe ao menos um campo para atualizar (nome, cor_hex ou icone)',
    }
  );

export async function categoriasRotas(app: FastifyInstance) {
    app.addHook('preHandler',autenticar);

    app.post('/categorias', async (request, reply) => {
        const validacao = criarCategoriaSchema.safeParse(request.body);

        if(!validacao.success) {
            return reply.status(400).send({
                erro: 'Dados inválidos',
                detalhes: validacao.error.issues,
            });
        }

        const idUsuario = request.user.sub;
        const { nome, tipo, cor_hex, icone} = validacao.data;

        try {
            const resultado = await pool.query('INSERT INTO categoria (id_usuario, nome, tipo, cor_hex, icone) VALUES ($1, $2, $3, $4, $5) RETURNING id, nome, tipo, cor_hex, icone', [idUsuario, nome, tipo, cor_hex.toUpperCase(), icone ?? null]);

            return reply.status(201).send({
                categoria: resultado.rows[0],
            });
        } catch (erro: unknown) {
            const erroPg = erro as { code?: string};

            if (erroPg.code === '23505') {
                return reply.status(409).send({
                    erro: 'Você já possui uma categoria com esse nome para este tipo',
                });
            }

            app.log.error(erro);
            return reply.status(500).send({ erro: 'Erro interno no servidor'});
        }
    });

    app.get('/categorias', async (request, reply) => {
        const validacaoQuery = listarCategoriasQuerySchema.safeParse(request.query);

        if (!validacaoQuery.success) {
            return reply.status(400).send({
                erro: 'Parâmetro de filtro inválido',
                detalhes: validacaoQuery.error.issues,
            });
        }

        const idUsuario = request.user.sub;
        const { tipo } = validacaoQuery.data;

        const resultado = await pool.query('SELECT id, nome, tipo, cor_hex, icone FROM categoria WHERE id_usuario = $1 AND ($2::text IS NULL OR tipo = $2) ORDER BY tipo ASC, nome ASC', [idUsuario, tipo ?? null]);

        return reply.status(200).send({
            categorias: resultado.rows,
        });
    });

    app.patch('/categorias/:id', async (request, reply) => {
    const validacaoParams = paramsIdSchema.safeParse(request.params);
    
    if (!validacaoParams.success) {
      return reply.status(400).send({
        erro: 'Parâmetro inválido',
        detalhes: validacaoParams.error.issues,
      });
    }

    const validacaoBody = atualizarCategoriaSchema.safeParse(request.body);
    if (!validacaoBody.success) {
      return reply.status(400).send({
        erro: 'Dados inválidos',
        detalhes: validacaoBody.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const { id } = validacaoParams.data;
    const { nome, cor_hex, icone } = validacaoBody.data;

    try {
      const resultado = await pool.query(
        `UPDATE categoria
         SET nome = COALESCE($1, nome),
             cor_hex = COALESCE($2, cor_hex),
             icone = CASE WHEN $3::boolean THEN $4::text ELSE icone END
         WHERE id = $5 AND id_usuario = $6
         RETURNING id, nome, tipo, cor_hex, icone`,
        [
          nome ?? null,
          cor_hex ? cor_hex.toUpperCase() : null,
          icone !== undefined,
          icone ?? null,
          id,
          idUsuario,
        ]
      );

      if (!resultado.rows[0]) {
        return reply.status(404).send({ erro: 'Categoria não encontrada' });
      }

      return reply.status(200).send({
        categoria: resultado.rows[0],
      });
    } catch (erro: unknown) {
      const erroPg = erro as { code?: string };

      if (erroPg.code === '23505') {
        return reply.status(409).send({
          erro: 'Você já possui uma categoria com esse nome para este tipo',
        });
      }

      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });

  app.delete('/categorias/:id', async (request, reply) => {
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
        `DELETE FROM categoria
         WHERE id = $1 AND id_usuario = $2`,
        [id, idUsuario]
      );

      if (!resultado.rowCount) {
        return reply.status(404).send({ erro: 'Categoria não encontrada' });
      }

      return reply.status(200).send({
        mensagem: 'Categoria excluída com sucesso',
      });
    } catch (erro: unknown) {
      const erroPg = erro as { code?: string };

      if (erroPg.code === '23503') {
        return reply.status(409).send({
          erro: 'Não é possível excluir esta categoria pois existem transações vinculadas a ela',
        });
      }

      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });
}