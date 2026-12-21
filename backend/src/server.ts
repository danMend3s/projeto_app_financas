import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { pool } from './bd.js';
import { authRotas } from './rotas/auth.rotas.js';
import { instituicoesRotas } from './rotas/instituicoes.rotas.js';
import { categoriasRotas } from './rotas/categorias.rotas.js';
import { contasRotas } from './rotas/contas.rotas.js';
import { cartoesRotas } from './rotas/cartoes.rotas.js';
import { transacoesRotas } from './rotas/transacoes.rotas.js';
import { faturasRotas } from './rotas/faturas.rotas.js';
import { dashboardRotas } from './rotas/dashboard.rotas.js';
import cors from '@fastify/cors';

const app = Fastify({ logger:true});

const jwtSecret = process.env.JWT_SECRET;
if(!jwtSecret) {
    throw new Error('JWT_SECRET não definido no arquivo .env');
}

app.register(fastifyJwt, {
    secret: jwtSecret,
});

const origensPermitidas = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origem) => origem.trim())
  : true;

app.register(cors, {
  origin: origensPermitidas,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
});


app.register(authRotas);
app.register(instituicoesRotas);
app.register(categoriasRotas);
app.register(contasRotas);
app.register(cartoesRotas);
app.register(transacoesRotas);
app.register(faturasRotas);
app.register(dashboardRotas);

app.get('/health', async () => {
    const resultado = await pool.query('SELECT NOW() AS hora_banco');
    const agora = new Date(resultado.rows[0].hora_banco);
    return {status: 'ok', banco: 'conectado', hora_utc: agora,hora_brasilia:agora.toLocaleString('pt-BR',{ timeZone: 'America/Sao_Paulo'}),};
});

const porta = Number(process.env.PORT ?? 3333);

async function start() {
  try {
    await app.listen({ port: porta, host: '0.0.0.0' });
  } catch (erro) {
    app.log.error(erro);
    process.exit(1);
  }
}

start();