import { autenticar } from '../middlewares/auth.middleware.js';
import type { FastifyInstance } from "fastify";
import {z} from 'zod';
import bcrypt from "bcryptjs";
import {pool} from '../bd.js';

// - molde de validação do JSON de entrada
const cadastroSchema = z.object({
    nome: z.string().min(2, 'O nome precisa ter pelo menos 2 caracteres'),
    email: z.email('E-mail inválido'),
    senha: z.string().min(6, 'A senha precisa ter no mínimo 6 caracteres'),
    aceitou_politica: z.boolean().refine((valor) => valor == true, {
        message: 'É obrigatório aceitar a política de privacidade',
    }),
});

const loginSchema = z.object({
  email: z.email('E-mail inválido'),
  senha: z.string().min(1,'A senha é obrigatória'),
});

// - plugin de rotas de autenticação 
export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/register', async (request, reply) => {
    const validacao = cadastroSchema.safeParse(request.body);

    if (!validacao.success) {
      return reply.status(400).send({
        erro: 'Dados inválidos',
        detalhes: validacao.error.issues,
      });
    }

    const { nome, email, senha } = validacao.data;
    const emailNormalizado = email.trim().toLowerCase();
    const senhaHash = await bcrypt.hash(senha, 10);

    try {
      const resultado = await pool.query(
        `INSERT INTO usuario (nome, email, senha_hash, versao_politica_privacidade)
         VALUES ($1, $2, $3, $4)
         RETURNING id, nome, email, versao_politica_privacidade, criada_em`,
        [nome.trim(), emailNormalizado, senhaHash, '1.0']
      );

      return reply.status(201).send({
        mensagem: 'Usuário cadastrado com sucesso',
        usuario: resultado.rows[0],
      });
    } catch (erro: unknown) {
      const erroPg = erro as { code?: string };

      if (erroPg.code === '23505') {
        return reply.status(409).send({
          erro: 'Este e-mail já está cadastrado',
        });
      }

      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });

  app.post('/auth/login', async(request, reply) => {
    const validacao = loginSchema.safeParse(request.body);

    if (!validacao.success) {
      return reply.status(400).send({
        erro: 'Dados inválidos',
        detalhes: validacao.error.issues,
      });
    }
    const { email, senha} = validacao.data;
    const emailNormalizado = email.trim().toLowerCase();

    const resultado = await pool.query(
      `SELECT id, nome, email, senha_hash FROM usuario WHERE email = $1`,[emailNormalizado]);

    const usuario = resultado.rows[0];

    if (!usuario) {
      return reply.status(401).send({ erro: 'E-mail ou senha inválidos' });
    }

    const senhaCorreta = await bcrypt.compare(senha, usuario.senha_hash);

    if(!senhaCorreta) {
      return reply.status(401).send({ erro: 'E-mail ou senha inválidos'});
    }

    const token = app.jwt.sign(
      { nome : usuario.nome, email: usuario.email},
      { sub: usuario.id, expiresIn: '7d'}
    );

    return reply.status(200).send({
      token,
      usuario:{
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
      },
    });


  });

  app.post('/auth/me', async (request, reply) => {
    const validacao = loginSchema.safeParse(request.body);

    if (!validacao.success) {
      return reply.status(400).send({
        erro: 'Dados inválidos',
        detalhes: validacao.error.issues,
      });
    }

    const {email,senha} = validacao.data;
    const emailNormalizado = email.trim().toLowerCase();

    const resultado = await pool.query('SELECT id, nome, email, senha_hash FROM usuario WHERE email = $1', [emailNormalizado]);

    const usuario = resultado.rows[0];

    if (!usuario) {
      return reply.status(401).send({ erro: 'E-mail ou senha inválidos'});
    }

    const senhaCorreta = await bcrypt.compare(senha, usuario.senha_hash);

    if (!senhaCorreta) {
      return reply.status(401).send({ erro : 'E-mail ou senha inválidos'})
    }

    const token = app.jwt.sign(
      {nome: usuario.nome, email: usuario.email},
      {sub: usuario.id, expiresIn:'7d' }
    );

    return reply.status(200).send({
      token, 
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
      },
    });
  });

  app.get('/auth/me', {preHandler: [autenticar]}, async (request, reply) => {
    const idUsuario = request.user.sub;

    const resultado = await pool.query('SELECT id, nome, email, versao_politica_privacidade, criada_em FROM usuario WHERE id = $1', [idUsuario]);

    const usuario = resultado.rows[0];

    if (!usuario) {
      return reply.status(404).send({erro: 'Usuário não encontrado'});
    }

    return reply.status(200).send({usuario});
  });

  app.delete('/usuarios/me', {preHandler: [autenticar]}, async (request, reply) => {
    const idUsuario = request.user.sub;
    const client = await pool.connect();

    try {
      await client.query('BEGIN');
      await client.query("SET LOCAL app.allow_account_erasure = 'on'");

      const resultado = await client.query('DELETE FROM usuario WHERE id = $1', [idUsuario]);

      if (!resultado.rowCount) {
        await client.query('ROLLBACK');
        return reply.status(404).send({erro: 'Usuário não encontrado'});
      }

      await client.query('COMMIT');

      return reply.status(200).send({
        mensagem: 'Conta e todos os dados vinculados foram excluídos com sucesso'
      });
    } catch(erro) {
      await client.query('ROLLBACK');
      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro ao excluir conta'});
    } finally {
      client.release();
    }
  });
}
