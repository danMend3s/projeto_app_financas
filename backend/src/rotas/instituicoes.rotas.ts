import type { FastifyInstance } from "fastify";
import {z} from 'zod';
import { pool } from '../bd.js';
import { autenticar } from "../middlewares/auth.middleware.js";


const criarInstituicaoSchema = z.object({
    nome: z.string().trim().min(2, 'O nome precisa ter pelo menos 2 caracteres'),
    cor_hex: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Cor inválida. Use o formato #RRGGBB (exemplo : #1A73E8)')
      .default('#1A73E8'),
});

const paramsIdSchema = z.object({
    id: z.uuid('ID inválido'),
});

const atualizarInstituicaoSchema = z.object ({
    nome: z.string().trim().min(2, 'O nome precisa ter pelo menos 2 caracteres').optional(),
    cor_hex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Cor inválida. Use o formato #RRGGBB (exemplo: #1A73E8)')
    .optional(),
})
.refine((dados) => dados.nome !== undefined || dados.cor_hex !== undefined, {
    message: 'Informe ao menos um campo para atualizar (nome ou cor_hex)',
});

export async function instituicoesRotas(app: FastifyInstance) {
    // - protege todas as rotas deste arquivo automaticamente 
    app.addHook('preHandler', autenticar);

    app.post('/instituicoes', async (request, reply) => {
        const validacao = criarInstituicaoSchema.safeParse(request.body);

        if (!validacao.success) {
            return reply.status(400).send({
                erro: 'Dados inválidos',
                detalhes: validacao.error.issues,
            });
        }

        const idUsuario = request.user.sub;
        const { nome, cor_hex } = validacao.data;

        try {
            const resultado = await pool.query('INSERT INTO instituicao (id_usuario, nome, cor_hex) VALUES($1, $2, $3) RETURNING id,nome, cor_hex, criada_em', [idUsuario, nome, cor_hex.toUpperCase()]);

            return reply.status(201).send({
                instituicao: resultado.rows[0],
            });
        } catch (erro: unknown) {
            const erroPg = erro as { code?: string };

            if (erroPg.code === '23505') {
                return reply.status(409).send({
                    erro: 'Você já possui uma instituição cadastrada com esse nome',
                });
            }

            app.log.error(erro);
            return reply.status(500).send({ erro: 'Erro interno no servidor' });
        } 
    });

    app.get('/instituicoes', async (request, reply) => {
        const idUsuario = request.user.sub;

        const resultado = await pool.query('SELECT id, nome, cor_hex, criada_em FROM instituicao WHERE id_usuario = $1 ORDER BY nome ASC', [idUsuario]);

        return reply.status(200).send({
            instituicoes: resultado.rows,
        });
    });

    app.patch('/instituicoes/:id', async (request, reply) => {
        const validacaoParams = paramsIdSchema.safeParse(request.params);

        if(!validacaoParams.success) {
            return reply.status(400).send({
                erro: 'Parâmetro inválido',
                detalhes: validacaoParams.error.issues,
            });
        }

        const validacaoBody = atualizarInstituicaoSchema.safeParse(request.body);
        if (!validacaoBody.success) {
            return reply.status(400).send({
                erro: 'Dados inválidos',
                detalhes: validacaoBody.error.issues,
            });            
        }

        const idUsuario =  request.user.sub;
        const { id } = validacaoParams.data;
        const { nome , cor_hex} = validacaoBody.data;

        try {
            const resultado = await pool.query('UPDATE instituicao SET nome = COALESCE($1,nome), cor_hex = COALESCE($2, cor_hex) WHERE id = $3 AND id_usuario = $4 RETURNING id, nome, cor_hex, criada_em', [nome ?? null, cor_hex? cor_hex.toUpperCase() : null, id, idUsuario]);

            if(!resultado.rows[0]) {
                return reply.status(404).send({ erro: 'Instituição não encontrada'});
            }

            return reply.status(200).send({
                instituicao: resultado.rows[0],
            });
        } catch (erro: unknown) {
            const erroPg = erro as { code?: string};

            if (erroPg.code === '23505') {
                return reply.status(409).send({
                    erro: 'Você já possui uma instituição cadastrada com esse nome',
                });
            }

            app.log.error(erro);
            return reply.status(500).send({ erro: 'Erro interno no servidor'});
        }
    });

    app.delete('/instituicoes/:id', async (request, reply) => {
        const validacaoParams = paramsIdSchema.safeParse(request.params);

        if (!validacaoParams.success) {
            return reply.status(400).send({
                erro: 'Parâmetro inválido',
                detalhes: validacaoParams.error.issues,
            });
        }

        const idUsuario = request.user.sub;
        const {id} = validacaoParams.data;

        try {
            const resultado = await pool.query('DELETE FROM instituicao WHERE id = $1 AND id_usuario = $2', [id, idUsuario]);

            if (!resultado.rowCount) {
                return reply.status(404).send({
                    erro: 'Instituição não encontrada'
                });
            }

            return reply.status(200).send({
                mensagem: 'Instituição excluída com sucesso',
            });
        } catch (erro: unknown) {
            const erroPg = erro as {code?: string};

            if (erroPg.code === '23503') {
                return reply.status(409).send({
                    erro: 'Não é possível excluir essa instituição pois existem contas ou cartões vinculados a ela',
                });
            }

            app.log.error(erro);
            return reply.status(500).send({erro: 'Erro interno no servidor'});
        }
    });
}