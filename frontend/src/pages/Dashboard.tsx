import { useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CreditCard,
  Landmark,
  Scale,
} from 'lucide-react';
import { requisicaoAPI } from '../services/api';
import {
  formatarData,
  formatarMoeda,
  obterMesAtual,
} from '../utils/formatadores';

type StatusFatura = 'aberta' | 'fechada' | 'paga';

interface ResumoDashboard {
  saldo_total_contas_centavos: number;
  total_rendas_centavos: number;
  total_gastos_centavos: number;
  balanco_mes_centavos: number;
}

interface GastoPorCategoria {
  id_categoria: string | null;
  categoria_nome: string;
  categoria_cor_hex: string;
  categoria_icone: string | null;
  quantidade_lancamentos: number;
  total_centavos: number;
  percentual: number;
}

interface FaturaResumoMes {
  id: string;
  id_cartao_credito: string;
  cartao_nome: string;
  data_vencimento: string;
  status: StatusFatura;
  valor_total_centavos: number;
}

interface RespostaDashboard {
  mes: string;
  resumo: ResumoDashboard;
  gastos_por_categoria: GastoPorCategoria[];
  faturas_do_mes: FaturaResumoMes[];
}

const seloStatusFatura: Record<StatusFatura, { texto: string; classe: string }> = {
  aberta: {
    texto: 'Aberta',
    classe: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  fechada: {
    texto: 'Fechada',
    classe: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  paga: {
    texto: 'Paga',
    classe: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
};

export function Dashboard() {
  const [mes, setMes] = useState<string>(obterMesAtual);
  const [dados, setDados] = useState<RespostaDashboard | null>(null);
  const [carregando, setCarregando] = useState<boolean>(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;

    async function carregarDashboard() {
      setCarregando(true);
      setErro(null);

      try {
        const resposta = await requisicaoAPI<RespostaDashboard>(
          `/dashboard?mes=${mes}`
        );

        if (ativo) {
          setDados(resposta);
        }
      } catch (err: unknown) {
        if (ativo) {
          setErro(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar o dashboard'
          );
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregarDashboard();

    return () => {
      ativo = false;
    };
  }, [mes]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho com seletor de mês */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-400">
            Visão consolidada do seu saldo, gastos e faturas do mês
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="mes-dashboard" className="text-sm text-slate-400">
            Mês:
          </label>
          <input
            id="mes-dashboard"
            type="month"
            value={mes}
            onChange={(e) => setMes(e.target.value)}
            className="rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {erro && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">
          {erro}
        </div>
      )}

      {carregando && !dados ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-28 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : dados ? (
        <>
          {/* 4 Cards de resumo */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-2">
              <div className="flex items-center justify-between text-slate-400 text-sm">
                <span>Saldo em contas</span>
                <Landmark className="w-4 h-4 text-sky-400" />
              </div>
              <p className="text-2xl font-bold tracking-tight">
                {formatarMoeda(dados.resumo.saldo_total_contas_centavos)}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-2">
              <div className="flex items-center justify-between text-slate-400 text-sm">
                <span>Rendas do mês</span>
                <ArrowUpCircle className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold tracking-tight text-emerald-400">
                {formatarMoeda(dados.resumo.total_rendas_centavos)}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-2">
              <div className="flex items-center justify-between text-slate-400 text-sm">
                <span>Gastos do mês</span>
                <ArrowDownCircle className="w-4 h-4 text-rose-400" />
              </div>
              <p className="text-2xl font-bold tracking-tight text-rose-400">
                {formatarMoeda(dados.resumo.total_gastos_centavos)}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-2">
              <div className="flex items-center justify-between text-slate-400 text-sm">
                <span>Balanço do mês</span>
                <Scale className="w-4 h-4 text-slate-300" />
              </div>
              <p
                className={`text-2xl font-bold tracking-tight ${
                  dados.resumo.balanco_mes_centavos >= 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {formatarMoeda(dados.resumo.balanco_mes_centavos)}
              </p>
            </div>
          </section>

          {/* Gastos por categoria + Faturas do mês */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Bloco 1: Gastos por categoria */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-base">Gastos por categoria</h2>
                <span className="text-xs text-slate-400">
                  {carregando ? 'Atualizando...' : dados.mes}
                </span>
              </div>

              {dados.gastos_por_categoria.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">
                  Nenhum gasto registrado neste mês.
                </p>
              ) : (
                <div className="space-y-4">
                  {dados.gastos_por_categoria.map((categoria) => (
                    <div
                      key={categoria.id_categoria ?? 'sem-categoria'}
                      className="space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: categoria.categoria_cor_hex,
                            }}
                          />
                          <span className="font-medium text-slate-200 truncate">
                            {categoria.categoria_nome}
                          </span>
                          <span className="text-xs text-slate-500">
                            ({categoria.quantidade_lancamentos})
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-medium text-slate-100">
                            {formatarMoeda(categoria.total_centavos)}
                          </span>
                          <span className="text-xs text-slate-400 w-11 text-right">
                            {categoria.percentual}%
                          </span>
                        </div>
                      </div>

                      <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(categoria.percentual, 100)}%`,
                            backgroundColor: categoria.categoria_cor_hex,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bloco 2: Faturas do mês */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-base">Faturas do mês</h2>
                <CreditCard className="w-4 h-4 text-slate-400" />
              </div>

              {dados.faturas_do_mes.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">
                  Nenhuma fatura encontrada para este mês.
                </p>
              ) : (
                <div className="space-y-3">
                  {dados.faturas_do_mes.map((fatura) => {
                    const selo = seloStatusFatura[fatura.status];

                    return (
                      <div
                        key={fatura.id}
                        className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 flex items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <p className="font-medium text-slate-100 truncate">
                            {fatura.cartao_nome}
                          </p>
                          <p className="text-xs text-slate-400">
                            Vencimento: {formatarData(fatura.data_vencimento)}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={`text-xs font-medium px-2.5 py-1 rounded-full border ${selo.classe}`}
                          >
                            {selo.texto}
                          </span>
                          <span className="font-semibold text-sm text-slate-100">
                            {formatarMoeda(fatura.valor_total_centavos)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}