import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { pool } from '../bd.js';
import { autenticar } from '../middlewares/auth.middleware.js';

const dashboardQuerySchema = z.object({
  mes: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês inválido. Use o formato AAAA-MM')
    .optional(),
});

export async function dashboardRotas(app: FastifyInstance) {
  app.addHook('preHandler', autenticar);

  app.get('/dashboard', async (request, reply) => {
    const validacaoQuery = dashboardQuerySchema.safeParse(request.query);

    if (!validacaoQuery.success) {
      return reply.status(400).send({
        erro: 'Parâmetros de filtro inválidos',
        detalhes: validacaoQuery.error.issues,
      });
    }

    const idUsuario = request.user.sub;
    const mesReferencia =
      validacaoQuery.data.mes ?? new Date().toISOString().slice(0, 7);
    const mesCompetencia = `${mesReferencia}-01`;
    const [ano = 0, mesNumero = 1] = mesReferencia.split('-').map(Number);

    try {
      const [
        consultaResumoMes,
        consultaPorCategoria,
        consultaSaldoContas,
        consultaFaturasMes,
        consultaEvolucaoMensal,
      ] = await Promise.all([
        pool.query(
          `SELECT
             COALESCE(SUM(CASE WHEN tipo = 'renda' THEN valor_centavos ELSE 0 END), 0)::BIGINT AS total_rendas_centavos,
             COALESCE(SUM(CASE WHEN tipo = 'gasto' THEN valor_centavos ELSE 0 END), 0)::BIGINT AS total_gastos_centavos
           FROM transacao
           WHERE id_usuario = $1
             AND mes_competencia = $2::date`,
          [idUsuario, mesCompetencia]
        ),
        pool.query(
          `SELECT
             t.id_categoria,
             COALESCE(cat.nome, 'Sem categoria') AS categoria_nome,
             COALESCE(cat.cor_hex, '#94A3B8') AS categoria_cor_hex,
             cat.icone AS categoria_icone,
             COUNT(t.id)::INT AS quantidade_lancamentos,
             SUM(t.valor_centavos)::BIGINT AS total_centavos
           FROM transacao t
           LEFT JOIN categoria cat ON cat.id = t.id_categoria
           WHERE t.id_usuario = $1
             AND t.mes_competencia = $2::date
             AND t.tipo = 'gasto'
           GROUP BY t.id_categoria, cat.nome, cat.cor_hex, cat.icone
           ORDER BY total_centavos DESC`,
          [idUsuario, mesCompetencia]
        ),
        pool.query(
          `SELECT
             COALESCE(SUM(saldo_conta), 0)::BIGINT AS saldo_total_centavos
           FROM (
             SELECT
               c.saldo_inicial_centavos + COALESCE(SUM(
                 CASE
                   WHEN t.tipo IN ('renda', 'transferencia_entrada') THEN t.valor_centavos
                   WHEN t.tipo IN ('gasto', 'transferencia_saida', 'pagamento_fatura') THEN -t.valor_centavos
                   ELSE 0
                 END
               ), 0) AS saldo_conta
             FROM conta c
             LEFT JOIN transacao t ON t.id_conta = c.id
             WHERE c.id_usuario = $1
               AND c.esta_arquivada = FALSE
             GROUP BY c.id
           ) AS saldos`,
          [idUsuario]
        ),
        pool.query(
          `SELECT
             f.id,
             f.id_cartao_credito,
             cc.nome AS cartao_nome,
             f.data_vencimento,
             f.status,
             COALESCE(SUM(t.valor_centavos), 0)::BIGINT AS valor_total_centavos
           FROM fatura f
           INNER JOIN cartao_credito cc ON cc.id = f.id_cartao_credito
           LEFT JOIN transacao t ON t.id_fatura = f.id
           WHERE cc.id_usuario = $1
             AND f.ano_faturamento = $2
             AND f.mes_faturamento = $3
           GROUP BY f.id, cc.nome
           ORDER BY f.data_vencimento ASC, cc.nome ASC`,
          [idUsuario, ano, mesNumero]
        ),
        pool.query(
          `WITH meses AS (
             SELECT generate_series(
               $2::timestamp - INTERVAL '5 months',
               $2::timestamp,
               INTERVAL '1 month'
             )::date AS mes_competencia
           )
           SELECT
             TO_CHAR(m.mes_competencia, 'YYYY-MM') AS mes,
             COALESCE(SUM(CASE WHEN t.tipo = 'renda' THEN t.valor_centavos ELSE 0 END), 0)::BIGINT AS total_rendas_centavos,
             COALESCE(SUM(CASE WHEN t.tipo = 'gasto' THEN t.valor_centavos ELSE 0 END), 0)::BIGINT AS total_gastos_centavos
           FROM meses m
           LEFT JOIN transacao t
             ON t.mes_competencia = m.mes_competencia
            AND t.id_usuario = $1
           GROUP BY m.mes_competencia
           ORDER BY m.mes_competencia ASC`,
          [idUsuario, mesCompetencia]
        ),
      ]);

      const totalRendasCentavos = Number(
        consultaResumoMes.rows[0]?.total_rendas_centavos ?? 0
      );
      const totalGastosCentavos = Number(
        consultaResumoMes.rows[0]?.total_gastos_centavos ?? 0
      );
      const saldoTotalContasCentavos = Number(
        consultaSaldoContas.rows[0]?.saldo_total_centavos ?? 0
      );

      const gastosPorCategoria = consultaPorCategoria.rows.map((item) => {
        const totalCentavos = Number(item.total_centavos);
        const percentual =
          totalGastosCentavos > 0
            ? Number(((totalCentavos / totalGastosCentavos) * 100).toFixed(1))
            : 0;

        return {
          id_categoria: item.id_categoria,
          categoria_nome: item.categoria_nome,
          categoria_cor_hex: item.categoria_cor_hex,
          categoria_icone: item.categoria_icone,
          quantidade_lancamentos: item.quantidade_lancamentos,
          total_centavos: totalCentavos,
          percentual,
        };
      });

      const faturasDoMes = consultaFaturasMes.rows.map((fatura) => ({
        ...fatura,
        valor_total_centavos: Number(fatura.valor_total_centavos),
      }));

      const evolucaoMensal = consultaEvolucaoMensal.rows.map((item) => {
        const totalRendas = Number(item.total_rendas_centavos);
        const totalGastos = Number(item.total_gastos_centavos);

        return {
          mes: item.mes as string,
          total_rendas_centavos: totalRendas,
          total_gastos_centavos: totalGastos,
          balanco_centavos: totalRendas - totalGastos,
        };
      });

      return reply.status(200).send({
        mes: mesReferencia,
        resumo: {
          saldo_total_contas_centavos: saldoTotalContasCentavos,
          total_rendas_centavos: totalRendasCentavos,
          total_gastos_centavos: totalGastosCentavos,
          balanco_mes_centavos: totalRendasCentavos - totalGastosCentavos,
        },
        gastos_por_categoria: gastosPorCategoria,
        faturas_do_mes: faturasDoMes,
        evolucao_mensal: evolucaoMensal,
      });
    } catch (erro: unknown) {
      app.log.error(erro);
      return reply.status(500).send({ erro: 'Erro interno no servidor' });
    }
  });
}