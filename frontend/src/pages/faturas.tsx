import { useEffect, useState, type SyntheticEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  Receipt,
  RotateCcw,
  Wallet,
  X,
} from 'lucide-react';
import { requisicaoAPI } from '../services/api';
import {
  formatarData,
  formatarMoeda,
  obterDataHoje,
} from '../utils/formatadores';

type StatusFatura = 'aberta' | 'fechada' | 'paga';
type FontePagamento = 'conta' | 'externo';
type MeioPagamentoFatura = 'pix' | 'debito' | 'boleto' | 'interno';

interface CartaoOpcao {
  id: string;
  nome: string;
}

interface ContaOpcao {
  id: string;
  nome: string;
}

interface FaturaResumo {
  id: string;
  id_cartao_credito: string;
  cartao_nome: string;
  ano_faturamento: number;
  mes_faturamento: number;
  data_fechamento: string;
  data_vencimento: string;
  status: StatusFatura;
  fonte_pagamento: FontePagamento | null;
  paga_por_id_conta: string | null;
  conta_pagamento_nome: string | null;
  paga_em: string | null;
  quantidade_lancamentos: number;
  valor_total_centavos: number | string;
}

interface LancamentoFatura {
  id: string;
  id_categoria: string | null;
  categoria_nome: string | null;
  categoria_cor_hex: string | null;
  id_grupo_parcelamento: string | null;
  numero_parcela: number | null;
  total_parcelas: number | null;
  descricao: string;
  valor_centavos: number | string;
  ocorreu_em: string;
  mes_competencia: string;
  notas: string | null;
  criada_em: string;
}

interface RespostaListarFaturas {
  faturas: FaturaResumo[];
}

interface RespostaDetalheFatura {
  fatura: FaturaResumo;
  lancamentos: LancamentoFatura[];
}

type CorpoPagamentoFatura =
  | {
      fonte_pagamento: 'conta';
      id_conta_pagamento: string;
      meio_pagamento: MeioPagamentoFatura;
      data_pagamento: string;
      notas: string | null;
    }
  | {
      fonte_pagamento: 'externo';
      data_pagamento: string;
    };

const seloStatus: Record<StatusFatura, { texto: string; classe: string }> = {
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

const meiosPagamentoLista: Array<{ id: MeioPagamentoFatura; rotulo: string }> = [
  { id: 'pix', rotulo: 'Pix' },
  { id: 'debito', rotulo: 'Débito' },
  { id: 'boleto', rotulo: 'Boleto' },
  { id: 'interno', rotulo: 'Interno' },
];

function formatarCompetencia(mes: number, ano: number): string {
  return `${String(mes).padStart(2, '0')}/${ano}`;
}

export function Faturas() {
  // Dados carregados da API
  const [faturas, setFaturas] = useState<FaturaResumo[]>([]);
  const [cartoes, setCartoes] = useState<CartaoOpcao[]>([]);
  const [contas, setContas] = useState<ContaOpcao[]>([]);

  // Filtros da listagem
  const [cartaoFiltro, setCartaoFiltro] = useState('');
  const [statusFiltro, setStatusFiltro] = useState('');
  const [mesAnoFiltro, setMesAnoFiltro] = useState('');

  // Fatura selecionada e seu detalhe
  const [idFaturaSelecionada, setIdFaturaSelecionada] = useState<string | null>(
    null
  );
  const [detalhe, setDetalhe] = useState<RespostaDetalheFatura | null>(null);

  // Estados de carregamento e feedback
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [processandoAcao, setProcessandoAcao] = useState(false);

  // Estados do formulário de pagamento
  const [fontePagamento, setFontePagamento] = useState<FontePagamento>('conta');
  const [idContaPagamento, setIdContaPagamento] = useState('');
  const [meioPagamento, setMeioPagamento] =
    useState<MeioPagamentoFatura>('pix');
  const [dataPagamento, setDataPagamento] = useState<string>(obterDataHoje);
  const [notasPagamento, setNotasPagamento] = useState('');

  // 1. Carrega cartões e contas ativas uma única vez
  useEffect(() => {
    let ativo = true;

    async function carregarAuxiliares() {
      try {
        const [respCartoes, respContas] = await Promise.all([
          requisicaoAPI<{ cartoes: CartaoOpcao[] }>('/cartoes'),
          requisicaoAPI<{ contas: ContaOpcao[] }>('/contas'),
        ]);

        if (!ativo) return;

        setCartoes(respCartoes.cartoes);
        setContas(respContas.contas);
      } catch (err: unknown) {
        if (ativo) {
          setErroLista(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar cartões e contas'
          );
        }
      }
    }

    carregarAuxiliares();

    return () => {
      ativo = false;
    };
  }, []);

  function montarCaminhoLista(): string {
    const params = new URLSearchParams();

    if (cartaoFiltro) params.set('id_cartao_credito', cartaoFiltro);
    if (statusFiltro) params.set('status', statusFiltro);

    if (mesAnoFiltro) {
      const [ano, mes] = mesAnoFiltro.split('-');
      if (ano && mes) {
        params.set('ano', String(Number(ano)));
        params.set('mes', String(Number(mes)));
      }
    }

    const query = params.toString();
    return query ? `/faturas?${query}` : '/faturas';
  }

  // 2. Carrega a lista de faturas sempre que qualquer filtro mudar
  useEffect(() => {
    let ativo = true;

    async function carregarFaturas() {
      setCarregandoLista(true);
      setErroLista(null);

      try {
        const resposta =
          await requisicaoAPI<RespostaListarFaturas>(montarCaminhoLista());

        if (!ativo) return;

        setFaturas(resposta.faturas);

        // Mantém a fatura atual se ainda estiver na lista; caso contrário, seleciona a primeira
        setIdFaturaSelecionada((idAtual) => {
          if (
            idAtual &&
            resposta.faturas.some((fatura) => fatura.id === idAtual)
          ) {
            return idAtual;
          }
          return resposta.faturas[0]?.id ?? null;
        });
      } catch (err: unknown) {
        if (ativo) {
          setErroLista(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar as faturas'
          );
        }
      } finally {
        if (ativo) {
          setCarregandoLista(false);
        }
      }
    }

    carregarFaturas();

    return () => {
      ativo = false;
    };
  }, [cartaoFiltro, statusFiltro, mesAnoFiltro]);

  // 3. Carrega os lançamentos da fatura selecionada sempre que a seleção mudar
  useEffect(() => {
    if (!idFaturaSelecionada) {
      setDetalhe(null);
      return;
    }

    let ativo = true;

    async function carregarDetalhe() {
      setCarregandoDetalhe(true);
      setErroAcao(null);

      try {
        const resposta = await requisicaoAPI<RespostaDetalheFatura>(
          `/faturas/${idFaturaSelecionada}`
        );

        if (ativo) {
          setDetalhe(resposta);
        }
      } catch (err: unknown) {
        if (ativo) {
          setErroAcao(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar os detalhes da fatura'
          );
        }
      } finally {
        if (ativo) {
          setCarregandoDetalhe(false);
        }
      }
    }

    carregarDetalhe();

    return () => {
      ativo = false;
    };
  }, [idFaturaSelecionada]);

  // Estados derivados para os cards de resumo
  const totalPendenteCentavos = faturas
    .filter((fatura) => fatura.status !== 'paga')
    .reduce(
      (acumulador, fatura) => acumulador + Number(fatura.valor_total_centavos),
      0
    );

  const totalPagoCentavos = faturas
    .filter((fatura) => fatura.status === 'paga')
    .reduce(
      (acumulador, fatura) => acumulador + Number(fatura.valor_total_centavos),
      0
    );

  const temFiltroAtivo = Boolean(cartaoFiltro || statusFiltro || mesAnoFiltro);

  async function recarregarListaEDetalhe(idFatura: string) {
    const [respLista, respDetalhe] = await Promise.all([
      requisicaoAPI<RespostaListarFaturas>(montarCaminhoLista()),
      requisicaoAPI<RespostaDetalheFatura>(`/faturas/${idFatura}`),
    ]);

    setFaturas(respLista.faturas);
    setDetalhe(respDetalhe);

    // Caso um filtro de status (ex.: "aberta") tire a fatura recém-paga da lista, atualiza a seleção
    if (!respLista.faturas.some((fatura) => fatura.id === idFatura)) {
      setIdFaturaSelecionada(respLista.faturas[0]?.id ?? null);
    }
  }

  function selecionarFatura(id: string) {
    setIdFaturaSelecionada(id);
    setErroAcao(null);
    setMensagemSucesso(null);
  }

  async function aoPagar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!detalhe) return;

    setErroAcao(null);
    setMensagemSucesso(null);
    setProcessandoAcao(true);

    const corpo: CorpoPagamentoFatura =
      fontePagamento === 'conta'
        ? {
            fonte_pagamento: 'conta',
            id_conta_pagamento: idContaPagamento,
            meio_pagamento: meioPagamento,
            data_pagamento: dataPagamento,
            notas: notasPagamento.trim() || null,
          }
        : {
            fonte_pagamento: 'externo',
            data_pagamento: dataPagamento,
          };

    try {
      await requisicaoAPI(`/faturas/${detalhe.fatura.id}/pagar`, {
        method: 'POST',
        body: JSON.stringify(corpo),
      });

      setNotasPagamento('');
      setMensagemSucesso(
        fontePagamento === 'conta'
          ? 'Fatura paga e débito lançado na conta com sucesso!'
          : 'Fatura marcada como paga externamente!'
      );

      await recarregarListaEDetalhe(detalhe.fatura.id);
    } catch (err: unknown) {
      setErroAcao(
        err instanceof Error
          ? err.message
          : 'Não foi possível pagar a fatura'
      );
    } finally {
      setProcessandoAcao(false);
    }
  }

  async function aoEstornar() {
    if (!detalhe) return;

    const confirmou = window.confirm(
      `Deseja estornar o pagamento da fatura ${detalhe.fatura.cartao_nome} (${formatarCompetencia(
        detalhe.fatura.mes_faturamento,
        detalhe.fatura.ano_faturamento
      )})?`
    );

    if (!confirmou) return;

    setErroAcao(null);
    setMensagemSucesso(null);
    setProcessandoAcao(true);

    try {
      await requisicaoAPI(`/faturas/${detalhe.fatura.id}/estornar`, {
        method: 'POST',
      });

      setMensagemSucesso('Pagamento estornado com sucesso!');
      await recarregarListaEDetalhe(detalhe.fatura.id);
    } catch (err: unknown) {
      setErroAcao(
        err instanceof Error
          ? err.message
          : 'Não foi possível estornar a fatura'
      );
    } finally {
      setProcessandoAcao(false);
    }
  }

  const faturaAtual = detalhe?.fatura ?? null;
  const lancamentosAtuais = detalhe?.lancamentos ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Faturas</h1>
        <p className="text-sm text-slate-400">
          Acompanhe o ciclo dos seus cartões, confira cada compra e realize
          pagamentos ou estornos
        </p>
      </div>

      {/* 3 Cards de resumo */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-slate-400 text-sm">
            <span>Em aberto / fechadas</span>
            <CreditCard className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-xl font-bold text-amber-300">
            {formatarMoeda(totalPendenteCentavos)}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-slate-400 text-sm">
            <span>Total pago no filtro</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-xl font-bold text-emerald-400">
            {formatarMoeda(totalPagoCentavos)}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-slate-400 text-sm">
            <span>Faturas listadas</span>
            <Receipt className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-xl font-bold text-slate-100">{faturas.length}</p>
        </div>
      </section>

      {/* Barra de filtros */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
          <select
            value={cartaoFiltro}
            onChange={(e) => setCartaoFiltro(e.target.value)}
            aria-label="Filtrar por cartão"
            className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
          >
            <option value="">Todos os cartões</option>
            {cartoes.map((cartao) => (
              <option key={cartao.id} value={cartao.id}>
                {cartao.nome}
              </option>
            ))}
          </select>

          <select
            value={statusFiltro}
            onChange={(e) => setStatusFiltro(e.target.value)}
            aria-label="Filtrar por status"
            className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
          >
            <option value="">Todos os status</option>
            <option value="aberta">Aberta</option>
            <option value="fechada">Fechada</option>
            <option value="paga">Paga</option>
          </select>

          <input
            type="month"
            value={mesAnoFiltro}
            onChange={(e) => setMesAnoFiltro(e.target.value)}
            aria-label="Filtrar por mês e ano"
            className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {temFiltroAtivo && (
          <button
            type="button"
            onClick={() => {
              setCartaoFiltro('');
              setStatusFiltro('');
              setMesAnoFiltro('');
            }}
            className="text-xs text-emerald-400 hover:underline self-end sm:self-center shrink-0 cursor-pointer"
          >
            Limpar filtros
          </button>
        )}
      </section>

      {erroLista && (
        <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300 flex items-center justify-between gap-3">
          <span>{erroLista}</span>
          <button
            type="button"
            onClick={() => setErroLista(null)}
            className="text-red-300/80 hover:text-red-100 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Layout Mestre-Detalhe */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Coluna esquerda: Lista de faturas */}
        <section className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3">
          <h2 className="font-semibold text-base">Selecione uma fatura</h2>

          {carregandoLista ? (
            <div className="space-y-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-24 rounded-xl bg-slate-950/70 border border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : faturas.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Receipt className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-400">
                Nenhuma fatura encontrada. Lance compras no cartão na aba
                Extrato para gerar faturas automaticamente.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {faturas.map((fatura) => {
                const selo = seloStatus[fatura.status];
                const selecionada = idFaturaSelecionada === fatura.id;

                return (
                  <button
                    key={fatura.id}
                    type="button"
                    onClick={() => selecionarFatura(fatura.id)}
                    className={`w-full text-left rounded-xl p-4 border transition cursor-pointer space-y-2 ${
                      selecionada
                        ? 'bg-emerald-500/10 border-emerald-500/60'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-sm text-slate-100 truncate">
                        {fatura.cartao_nome}
                      </p>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${selo.classe}`}
                      >
                        {selo.texto}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>
                        Ref.{' '}
                        {formatarCompetencia(
                          fatura.mes_faturamento,
                          fatura.ano_faturamento
                        )}
                      </span>
                      <span>
                        {fatura.quantidade_lancamentos}{' '}
                        {fatura.quantidade_lancamentos === 1 ? 'item' : 'itens'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                      <span className="text-xs text-slate-500">
                        Venc. {formatarData(fatura.data_vencimento)}
                      </span>
                      <span className="font-semibold text-sm text-slate-100">
                        {formatarMoeda(fatura.valor_total_centavos)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Coluna direita: Detalhe + Pagamento / Estorno + Lançamentos */}
        <section className="lg:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-6">
          {carregandoDetalhe && !faturaAtual ? (
            <div className="space-y-4">
              <div className="h-24 rounded-xl bg-slate-950/70 border border-slate-800 animate-pulse" />
              <div className="h-44 rounded-xl bg-slate-950/70 border border-slate-800 animate-pulse" />
            </div>
          ) : !faturaAtual ? (
            <div className="py-16 text-center space-y-2">
              <CreditCard className="w-9 h-9 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-400">
                Selecione uma fatura à esquerda para visualizar os lançamentos e
                opções de pagamento.
              </p>
            </div>
          ) : (
            <>
              {/* Cabeçalho da fatura selecionada */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-800">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-xl font-bold tracking-tight">
                      {faturaAtual.cartao_nome} —{' '}
                      {formatarCompetencia(
                        faturaAtual.mes_faturamento,
                        faturaAtual.ano_faturamento
                      )}
                    </h2>
                    <span
                      className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${
                        seloStatus[faturaAtual.status].classe
                      }`}
                    >
                      {seloStatus[faturaAtual.status].texto}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 flex items-center gap-1.5 flex-wrap">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    <span>
                      Fechamento: {formatarData(faturaAtual.data_fechamento)}
                    </span>
                    <span>•</span>
                    <span>
                      Vencimento: {formatarData(faturaAtual.data_vencimento)}
                    </span>
                  </p>
                </div>

                <div className="sm:text-right">
                  <p className="text-xs text-slate-400">Valor total</p>
                  <p className="text-2xl font-bold text-slate-100">
                    {formatarMoeda(faturaAtual.valor_total_centavos)}
                  </p>
                </div>
              </div>

              {erroAcao && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-sm text-red-300 flex items-center justify-between gap-3">
                  <span>{erroAcao}</span>
                  <button
                    type="button"
                    onClick={() => setErroAcao(null)}
                    className="text-red-300/80 hover:text-red-100 shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {mensagemSucesso && (
                <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-sm text-emerald-300 flex items-center justify-between gap-3">
                  <span>{mensagemSucesso}</span>
                  <button
                    type="button"
                    onClick={() => setMensagemSucesso(null)}
                    className="text-emerald-300/80 hover:text-emerald-100 shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Área de Pagamento ou Estorno */}
              {faturaAtual.status === 'paga' ? (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-emerald-300 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      Fatura quitada
                    </p>
                    <p className="text-xs text-slate-300">
                      {faturaAtual.paga_em
                        ? `Paga em ${formatarData(faturaAtual.paga_em)}`
                        : 'Pagamento registrado'}{' '}
                      •{' '}
                      {faturaAtual.fonte_pagamento === 'conta'
                        ? `Via conta: ${faturaAtual.conta_pagamento_nome ?? 'Conta vinculada'}`
                        : 'Pagamento externo (sem débito em conta)'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={aoEstornar}
                    disabled={processandoAcao}
                    className="flex items-center justify-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-rose-300 transition cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {processandoAcao ? 'Estornando...' : 'Estornar pagamento'}
                  </button>
                </div>
              ) : Number(faturaAtual.valor_total_centavos) <= 0 ? (
                <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 text-sm text-slate-400">
                  Esta fatura não possui lançamentos, portanto não há valor a
                  pagar.
                </div>
              ) : (
                <form
                  onSubmit={aoPagar}
                  className="rounded-xl bg-slate-950/70 border border-slate-800 p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h3 className="font-semibold text-sm text-slate-100 flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-emerald-400" />
                      Registrar pagamento da fatura
                    </h3>

                    <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
                      <button
                        type="button"
                        onClick={() => setFontePagamento('conta')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                          fontePagamento === 'conta'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Pagar com conta
                      </button>
                      <button
                        type="button"
                        onClick={() => setFontePagamento('externo')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                          fontePagamento === 'externo'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Pagamento externo
                      </button>
                    </div>
                  </div>

                  {fontePagamento === 'conta' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="conta-pagamento"
                          className="block text-xs font-medium text-slate-300"
                        >
                          Conta de pagamento
                        </label>
                        <select
                          id="conta-pagamento"
                          required
                          value={idContaPagamento}
                          onChange={(e) => setIdContaPagamento(e.target.value)}
                          className="w-full rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                        >
                          <option value="">Selecione uma conta...</option>
                          {contas.map((conta) => (
                            <option key={conta.id} value={conta.id}>
                              {conta.nome}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="meio-pagamento-fatura"
                          className="block text-xs font-medium text-slate-300"
                        >
                          Meio de pagamento
                        </label>
                        <select
                          id="meio-pagamento-fatura"
                          value={meioPagamento}
                          onChange={(e) =>
                            setMeioPagamento(
                              e.target.value as MeioPagamentoFatura
                            )
                          }
                          className="w-full rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                        >
                          {meiosPagamentoLista.map((meio) => (
                            <option key={meio.id} value={meio.id}>
                              {meio.rotulo}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="data-pagamento-fatura"
                          className="block text-xs font-medium text-slate-300"
                        >
                          Data do pagamento
                        </label>
                        <input
                          id="data-pagamento-fatura"
                          type="date"
                          required
                          value={dataPagamento}
                          onChange={(e) => setDataPagamento(e.target.value)}
                          className="w-full rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div className="sm:col-span-3 space-y-1.5">
                        <label
                          htmlFor="notas-pagamento-fatura"
                          className="block text-xs font-medium text-slate-300"
                        >
                          Notas (opcional)
                        </label>
                        <input
                          id="notas-pagamento-fatura"
                          type="text"
                          maxLength={500}
                          value={notasPagamento}
                          onChange={(e) => setNotasPagamento(e.target.value)}
                          placeholder="Observação do pagamento..."
                          className="w-full rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="data-pagamento-externo"
                          className="block text-xs font-medium text-slate-300"
                        >
                          Data do pagamento
                        </label>
                        <input
                          id="data-pagamento-externo"
                          type="date"
                          required
                          value={dataPagamento}
                          onChange={(e) => setDataPagamento(e.target.value)}
                          className="w-full rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <p className="text-xs text-slate-400">
                        Marca a fatura como paga sem descontar saldo de nenhuma
                        conta cadastrada.
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={processandoAcao}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition cursor-pointer"
                  >
                    {processandoAcao
                      ? 'Processando...'
                      : `Confirmar pagamento (${formatarMoeda(
                          faturaAtual.valor_total_centavos
                        )})`}
                  </button>
                </form>
              )}

              {/* Lista de lançamentos desta fatura */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm text-slate-200">
                    Lançamentos na fatura ({lancamentosAtuais.length})
                  </h3>
                  {carregandoDetalhe && (
                    <span className="text-xs text-slate-400 animate-pulse">
                      Atualizando...
                    </span>
                  )}
                </div>

                {lancamentosAtuais.length === 0 ? (
                  <p className="text-sm text-slate-400 py-8 text-center">
                    Nenhum lançamento nesta fatura.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {lancamentosAtuais.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {item.categoria_cor_hex && (
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor: item.categoria_cor_hex,
                                }}
                              />
                            )}
                            <p className="font-medium text-sm text-slate-100 truncate">
                              {item.descricao}
                            </p>
                            {item.numero_parcela && item.total_parcelas && (
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30">
                                Parcela {item.numero_parcela}/
                                {item.total_parcelas}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 flex-wrap text-xs text-slate-400">
                            <span>Compra em {formatarData(item.ocorreu_em)}</span>
                            {item.categoria_nome && (
                              <>
                                <span>•</span>
                                <span className="text-slate-300">
                                  {item.categoria_nome}
                                </span>
                              </>
                            )}
                          </div>

                          {item.notas && (
                            <p className="text-xs text-slate-500 italic truncate">
                              “{item.notas}”
                            </p>
                          )}
                        </div>

                        <span className="font-semibold text-sm text-rose-400 shrink-0">
                          {formatarMoeda(item.valor_centavos)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}