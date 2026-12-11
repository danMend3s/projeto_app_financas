import { useEffect, useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  Calendar,
  CreditCard,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { requisicaoAPI } from '../services/api';
import {
  centavosParaInput,
  formatarMoeda,
  reaisParaCentavos,
} from '../utils/formatadores';

interface InstituicaoResumo {
  id: string;
  nome: string;
  cor_hex: string | null;
}

interface CartaoCredito {
  id: string;
  id_instituicao: string;
  instituicao_nome?: string;
  instituicao_cor_hex?: string | null;
  nome: string;
  limite_centavos: number | string;
  dia_fechamento: number;
  dia_vencimento: number;
  esta_arquivado: boolean;
  criada_em?: string;
}

interface RespostaListarCartoes {
  cartoes: CartaoCredito[];
}

interface RespostaListarInstituicoes {
  instituicoes: InstituicaoResumo[];
}

const diasDoMes = Array.from({ length: 31 }, (_, indice) => indice + 1);

function formatarDia(dia: number): string {
  return String(dia).padStart(2, '0');
}

export function Cartoes() {
  const [cartoes, setCartoes] = useState<CartaoCredito[]>([]);
  const [instituicoes, setInstituicoes] = useState<InstituicaoResumo[]>([]);
  const [mostrarArquivados, setMostrarArquivados] = useState(false);

  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState<string | null>(null);

  // Estados do formulário
  const [idEmEdicao, setIdEmEdicao] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [idInstituicao, setIdInstituicao] = useState('');
  const [limiteTexto, setLimiteTexto] = useState('');
  const [diaFechamento, setDiaFechamento] = useState<number>(1);
  const [diaVencimento, setDiaVencimento] = useState<number>(10);
  const [salvando, setSalvando] = useState(false);
  const [erroFormulario, setErroFormulario] = useState<string | null>(null);
  const [idProcessando, setIdProcessando] = useState<string | null>(null);

  async function buscarCartoes(incluirArquivados: boolean) {
    const caminho = incluirArquivados
      ? '/cartoes?incluir_arquivados=true'
      : '/cartoes';

    const resposta = await requisicaoAPI<RespostaListarCartoes>(caminho);
    setCartoes(resposta.cartoes);
  }

  useEffect(() => {
    let ativo = true;

    async function carregarTela() {
      setCarregando(true);
      setErroLista(null);

      try {
        const caminhoCartoes = mostrarArquivados
          ? '/cartoes?incluir_arquivados=true'
          : '/cartoes';

        const [respostaCartoes, respostaInstituicoes] = await Promise.all([
          requisicaoAPI<RespostaListarCartoes>(caminhoCartoes),
          requisicaoAPI<RespostaListarInstituicoes>('/instituicoes'),
        ]);

        if (!ativo) return;

        setCartoes(respostaCartoes.cartoes);
        setInstituicoes(respostaInstituicoes.instituicoes);
      } catch (err: unknown) {
        if (ativo) {
          setErroLista(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar os cartões'
          );
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregarTela();

    return () => {
      ativo = false;
    };
  }, [mostrarArquivados]);

  // Estado derivado: soma apenas o limite dos cartões ativos
  const limiteTotalAtivo = cartoes
    .filter((cartao) => !cartao.esta_arquivado)
    .reduce(
      (acumulador, cartao) => acumulador + Number(cartao.limite_centavos),
      0
    );

  const mapaInstituicoes = Object.fromEntries(
    instituicoes.map((inst) => [inst.id, inst])
  );

  function limparFormulario() {
    setIdEmEdicao(null);
    setNome('');
    setIdInstituicao('');
    setLimiteTexto('');
    setDiaFechamento(1);
    setDiaVencimento(10);
    setErroFormulario(null);
  }

  function iniciarEdicao(cartao: CartaoCredito) {
    setIdEmEdicao(cartao.id);
    setNome(cartao.nome);
    setIdInstituicao(cartao.id_instituicao);
    setLimiteTexto(centavosParaInput(cartao.limite_centavos));
    setDiaFechamento(cartao.dia_fechamento);
    setDiaVencimento(cartao.dia_vencimento);
    setErroFormulario(null);
    setErroLista(null);
  }

  async function aoSalvar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErroFormulario(null);
    setErroLista(null);

    const limiteCentavos = reaisParaCentavos(limiteTexto);

    if (limiteCentavos === null || limiteCentavos <= 0) {
      setErroFormulario(
        'Informe um limite válido maior que zero (ex.: 2500,00)'
      );
      return;
    }

    setSalvando(true);

    const corpo = {
      id_instituicao: idInstituicao,
      nome: nome.trim(),
      limite_centavos: limiteCentavos,
      dia_fechamento: diaFechamento,
      dia_vencimento: diaVencimento,
    };

    try {
      if (idEmEdicao) {
        await requisicaoAPI(`/cartoes/${idEmEdicao}`, {
          method: 'PATCH',
          body: JSON.stringify(corpo),
        });
      } else {
        await requisicaoAPI('/cartoes', {
          method: 'POST',
          body: JSON.stringify(corpo),
        });
      }

      await buscarCartoes(mostrarArquivados);
      limparFormulario();
    } catch (err: unknown) {
      setErroFormulario(
        err instanceof Error ? err.message : 'Não foi possível salvar o cartão'
      );
    } finally {
      setSalvando(false);
    }
  }

  async function aoAlternarArquivamento(cartao: CartaoCredito) {
    setErroLista(null);
    setIdProcessando(cartao.id);

    try {
      await requisicaoAPI(`/cartoes/${cartao.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ esta_arquivado: !cartao.esta_arquivado }),
      });

      await buscarCartoes(mostrarArquivados);

      if (idEmEdicao === cartao.id && !cartao.esta_arquivado) {
        limparFormulario();
      }
    } catch (err: unknown) {
      setErroLista(
        err instanceof Error
          ? err.message
          : 'Não foi possível atualizar o status do cartão'
      );
    } finally {
      setIdProcessando(null);
    }
  }

  async function aoExcluir(cartao: CartaoCredito) {
    const confirmou = window.confirm(
      `Deseja realmente excluir o cartão "${cartao.nome}"?`
    );

    if (!confirmou) return;

    setErroLista(null);
    setIdProcessando(cartao.id);

    try {
      await requisicaoAPI(`/cartoes/${cartao.id}`, {
        method: 'DELETE',
      });

      await buscarCartoes(mostrarArquivados);

      if (idEmEdicao === cartao.id) {
        limparFormulario();
      }
    } catch (err: unknown) {
      setErroLista(
        err instanceof Error ? err.message : 'Não foi possível excluir o cartão'
      );
    } finally {
      setIdProcessando(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho + Card de limite total ativo */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Cartões de Crédito
          </h1>
          <p className="text-sm text-slate-400">
            Configure limites, dias de fechamento e vencimento para o cálculo
            automático das suas faturas
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 px-5 py-3.5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Limite total ativo</p>
            <p className="text-xl font-bold tracking-tight text-slate-100">
              {formatarMoeda(limiteTotalAtivo)}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Coluna esquerda: Formulário Criar / Editar */}
        <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">
              {idEmEdicao ? 'Editar cartão' : 'Novo cartão'}
            </h2>

            {idEmEdicao && (
              <button
                type="button"
                onClick={limparFormulario}
                className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancelar
              </button>
            )}
          </div>

          {erroFormulario && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-sm text-red-300 flex items-center justify-between gap-3">
              <span>{erroFormulario}</span>
              <button
                type="button"
                onClick={() => setErroFormulario(null)}
                title="Fechar aviso"
                className="text-red-300/80 hover:text-red-100 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {!carregando && instituicoes.length === 0 ? (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 text-sm text-amber-200 space-y-2">
              <p>
                Você precisa cadastrar pelo menos uma instituição antes de criar
                um cartão.
              </p>
              <Link
                to="/instituicoes"
                className="inline-block text-emerald-400 hover:underline font-medium"
              >
                Ir para Instituições →
              </Link>
            </div>
          ) : (
            <form onSubmit={aoSalvar} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="nome-cartao"
                  className="block text-sm font-medium text-slate-300"
                >
                  Nome do cartão
                </label>
                <input
                  id="nome-cartao"
                  type="text"
                  required
                  minLength={2}
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Nubank Roxinho, Inter Black..."
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="instituicao-cartao"
                  className="block text-sm font-medium text-slate-300"
                >
                  Instituição
                </label>
                <select
                  id="instituicao-cartao"
                  required
                  value={idInstituicao}
                  onChange={(e) => setIdInstituicao(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="">Selecione uma instituição...</option>
                  {instituicoes.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="limite-cartao"
                  className="block text-sm font-medium text-slate-300"
                >
                  Limite (R$)
                </label>
                <input
                  id="limite-cartao"
                  type="text"
                  inputMode="decimal"
                  required
                  value={limiteTexto}
                  onChange={(e) => setLimiteTexto(e.target.value)}
                  placeholder="2.500,00"
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="dia-fechamento"
                    className="block text-sm font-medium text-slate-300"
                  >
                    Dia fechamento
                  </label>
                  <select
                    id="dia-fechamento"
                    value={diaFechamento}
                    onChange={(e) => setDiaFechamento(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    {diasDoMes.map((dia) => (
                      <option key={dia} value={dia}>
                        Dia {formatarDia(dia)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="dia-vencimento"
                    className="block text-sm font-medium text-slate-300"
                  >
                    Dia vencimento
                  </label>
                  <select
                    id="dia-vencimento"
                    value={diaVencimento}
                    onChange={(e) => setDiaVencimento(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    {diasDoMes.map((dia) => (
                      <option key={dia} value={dia}>
                        Dia {formatarDia(dia)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={salvando}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {salvando
                  ? 'Salvando...'
                  : idEmEdicao
                    ? 'Salvar alterações'
                    : 'Cadastrar cartão'}
              </button>
            </form>
          )}
        </section>

        {/* Coluna direita: Lista de cartões */}
        <section className="lg:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="font-semibold text-base">
              Cartões cadastrados ({cartoes.length})
            </h2>

            <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={mostrarArquivados}
                onChange={(e) => setMostrarArquivados(e.target.checked)}
                className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
              />
              Mostrar arquivados
            </label>
          </div>

          {erroLista && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-sm text-red-300 flex items-center justify-between gap-3">
              <span>{erroLista}</span>
              <button
                type="button"
                onClick={() => setErroLista(null)}
                title="Fechar aviso"
                className="text-red-300/80 hover:text-red-100 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {carregando ? (
            <div className="space-y-3">
              {[1, 2].map((item) => (
                <div
                  key={item}
                  className="h-24 rounded-xl bg-slate-950/70 border border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : cartoes.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <CreditCard className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-400">
                Nenhum cartão encontrado. Cadastre seu primeiro cartão ao lado.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {cartoes.map((cartao) => {
                const inst = mapaInstituicoes[cartao.id_instituicao];
                const cor =
                  cartao.instituicao_cor_hex ?? inst?.cor_hex ?? '#8B5CF6';
                const nomeInstituicao =
                  cartao.instituicao_nome ?? inst?.nome ?? 'Instituição';
                const estaEditandoEsta = idEmEdicao === cartao.id;
                const processandoEste = idProcessando === cartao.id;

                return (
                  <div
                    key={cartao.id}
                    className={`rounded-xl bg-slate-950/70 border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                      estaEditandoEsta
                        ? 'border-emerald-500/60'
                        : 'border-slate-800'
                    } ${cartao.esta_arquivado ? 'opacity-65' : ''}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-10 h-10 rounded-lg shrink-0 flex items-center justify-center text-white"
                        style={{ backgroundColor: cor }}
                      >
                        <CreditCard className="w-5 h-5" />
                      </span>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium text-slate-100 truncate">
                            {cartao.nome}
                          </p>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                            {nomeInstituicao}
                          </span>
                          {cartao.esta_arquivado && (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-700/60 text-slate-300">
                              Arquivado
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-400 flex items-center gap-1.5 flex-wrap">
                          <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span>
                            Fecha dia {formatarDia(cartao.dia_fechamento)} •
                            Vence dia {formatarDia(cartao.dia_vencimento)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <div className="sm:text-right">
                        <p className="text-[11px] text-slate-500">Limite</p>
                        <p className="font-semibold text-base text-slate-100">
                          {formatarMoeda(cartao.limite_centavos)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => iniciarEdicao(cartao)}
                          title="Editar"
                          className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => aoAlternarArquivamento(cartao)}
                          disabled={processandoEste}
                          title={
                            cartao.esta_arquivado
                              ? 'Desarquivar cartão'
                              : 'Arquivar cartão'
                          }
                          className="p-2 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-amber-500/10 disabled:opacity-40 transition cursor-pointer"
                        >
                          {cartao.esta_arquivado ? (
                            <ArchiveRestore className="w-4 h-4" />
                          ) : (
                            <Archive className="w-4 h-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => aoExcluir(cartao)}
                          disabled={processandoEste}
                          title="Excluir"
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-40 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}