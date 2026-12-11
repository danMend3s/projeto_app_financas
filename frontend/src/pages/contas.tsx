import { useEffect, useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  Landmark,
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
} from '../utils/formatadores.ts';

type TipoConta =
  | 'corrente'
  | 'reserva'
  | 'carteira'
  | 'investimento'
  | 'beneficios';

interface InstituicaoResumo {
  id: string;
  nome: string;
  cor_hex: string | null;
}

interface Conta {
  id: string;
  id_instituicao: string;
  instituicao_nome?: string;
  instituicao_cor_hex?: string | null;
  nome: string;
  tipo: TipoConta;
  saldo_inicial_centavos: number | string;
  saldo_atual_centavos: number | string;
  incluir_no_total: boolean;
  esta_arquivada: boolean;
}

interface RespostaListarContas {
  saldo_total_centavos: number | string;
  contas: Conta[];
}

interface RespostaListarInstituicoes {
  instituicoes: InstituicaoResumo[];
}

const rotulosTipoConta: Record<TipoConta, string> = {
  corrente: 'Conta Corrente',
  reserva: 'Reserva',
  carteira: 'Carteira',
  investimento: 'Investimento',
  beneficios: 'Benefícios',
};

const tiposConta: TipoConta[] = [
  'corrente',
  'reserva',
  'carteira',
  'investimento',
  'beneficios',
];

export function Contas() {
  const [contas, setContas] = useState<Conta[]>([]);
  const [saldoTotalCentavos, setSaldoTotalCentavos] = useState<number>(0);
  const [instituicoes, setInstituicoes] = useState<InstituicaoResumo[]>([]);
  const [mostrarArquivadas, setMostrarArquivadas] = useState(false);

  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState<string | null>(null);

  // Estados do formulário
  const [idEmEdicao, setIdEmEdicao] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [idInstituicao, setIdInstituicao] = useState('');
  const [tipo, setTipo] = useState<TipoConta>('corrente');
  const [saldoInicialTexto, setSaldoInicialTexto] = useState('0,00');
  const [incluirNoTotal, setIncluirNoTotal] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erroFormulario, setErroFormulario] = useState<string | null>(null);
  const [idProcessando, setIdProcessando] = useState<string | null>(null);

  async function buscarContas(incluirArquivadas: boolean) {
    const caminho = incluirArquivadas
      ? '/contas?incluir_arquivadas=true'
      : '/contas';

    const resposta = await requisicaoAPI<RespostaListarContas>(caminho);
    setContas(resposta.contas);
    setSaldoTotalCentavos(Number(resposta.saldo_total_centavos ?? 0));
  }

  // Carrega instituições (uma vez) e contas (sempre que o filtro de arquivadas mudar)
  useEffect(() => {
    let ativo = true;

    async function carregarTela() {
      setCarregando(true);
      setErroLista(null);

      try {
        const caminhoContas = mostrarArquivadas
          ? '/contas?incluir_arquivadas=true'
          : '/contas';

        const [respostaContas, respostaInstituicoes] = await Promise.all([
          requisicaoAPI<RespostaListarContas>(caminhoContas),
          requisicaoAPI<RespostaListarInstituicoes>('/instituicoes'),
        ]);

        if (!ativo) return;

        setContas(respostaContas.contas);
        setSaldoTotalCentavos(Number(respostaContas.saldo_total_centavos ?? 0));
        setInstituicoes(respostaInstituicoes.instituicoes);
      } catch (err: unknown) {
        if (ativo) {
          setErroLista(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar as contas'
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
  }, [mostrarArquivadas]);

  // Mapa rápido para resgatar cor/nome da instituição por ID
  const mapaInstituicoes = Object.fromEntries(
    instituicoes.map((inst) => [inst.id, inst])
  );

  function limparFormulario() {
    setIdEmEdicao(null);
    setNome('');
    setIdInstituicao('');
    setTipo('corrente');
    setSaldoInicialTexto('0,00');
    setIncluirNoTotal(true);
    setErroFormulario(null);
  }

  function iniciarEdicao(conta: Conta) {
    setIdEmEdicao(conta.id);
    setNome(conta.nome);
    setIdInstituicao(conta.id_instituicao);
    setTipo(conta.tipo);
    setSaldoInicialTexto(centavosParaInput(conta.saldo_inicial_centavos));
    setIncluirNoTotal(conta.incluir_no_total);
    setErroFormulario(null);
    setErroLista(null);
  }

  async function aoSalvar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErroFormulario(null);
    setErroLista(null);

    const saldoInicialCentavos = reaisParaCentavos(saldoInicialTexto);

    if (saldoInicialCentavos === null) {
      setErroFormulario('Informe um saldo inicial válido (ex.: 1500,00)');
      return;
    }

    setSalvando(true);

    const corpo = {
      id_instituicao: idInstituicao,
      nome: nome.trim(),
      tipo,
      saldo_inicial_centavos: saldoInicialCentavos,
      incluir_no_total: incluirNoTotal,
    };

    try {
      if (idEmEdicao) {
        await requisicaoAPI(`/contas/${idEmEdicao}`, {
          method: 'PATCH',
          body: JSON.stringify(corpo),
        });
      } else {
        await requisicaoAPI('/contas', {
          method: 'POST',
          body: JSON.stringify(corpo),
        });
      }

      await buscarContas(mostrarArquivadas);
      limparFormulario();
    } catch (err: unknown) {
      setErroFormulario(
        err instanceof Error ? err.message : 'Não foi possível salvar a conta'
      );
    } finally {
      setSalvando(false);
    }
  }

  async function aoAlternarArquivamento(conta: Conta) {
    setErroLista(null);
    setIdProcessando(conta.id);

    try {
      await requisicaoAPI(`/contas/${conta.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ esta_arquivada: !conta.esta_arquivada }),
      });

      await buscarContas(mostrarArquivadas);

      if (idEmEdicao === conta.id && !conta.esta_arquivada) {
        limparFormulario();
      }
    } catch (err: unknown) {
      setErroLista(
        err instanceof Error
          ? err.message
          : 'Não foi possível atualizar o status da conta'
      );
    } finally {
      setIdProcessando(null);
    }
  }

  async function aoExcluir(conta: Conta) {
    const confirmou = window.confirm(
      `Deseja realmente excluir a conta "${conta.nome}"?`
    );

    if (!confirmou) return;

    setErroLista(null);
    setIdProcessando(conta.id);

    try {
      await requisicaoAPI(`/contas/${conta.id}`, {
        method: 'DELETE',
      });

      await buscarContas(mostrarArquivadas);

      if (idEmEdicao === conta.id) {
        limparFormulario();
      }
    } catch (err: unknown) {
      setErroLista(
        err instanceof Error ? err.message : 'Não foi possível excluir a conta'
      );
    } finally {
      setIdProcessando(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho + Card de saldo consolidado */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Contas</h1>
          <p className="text-sm text-slate-400">
            Gerencie suas contas bancárias, reservas e carteiras com saldo
            calculado em tempo real
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 px-5 py-3.5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Saldo total consolidado</p>
            <p className="text-xl font-bold tracking-tight text-slate-100">
              {formatarMoeda(saldoTotalCentavos)}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Coluna esquerda: Formulário Criar / Editar */}
        <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">
              {idEmEdicao ? 'Editar conta' : 'Nova conta'}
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
                uma conta.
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
                  htmlFor="nome-conta"
                  className="block text-sm font-medium text-slate-300"
                >
                  Nome da conta
                </label>
                <input
                  id="nome-conta"
                  type="text"
                  required
                  minLength={2}
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Conta Principal, Reserva..."
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="instituicao-conta"
                  className="block text-sm font-medium text-slate-300"
                >
                  Instituição
                </label>
                <select
                  id="instituicao-conta"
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
                  htmlFor="tipo-conta"
                  className="block text-sm font-medium text-slate-300"
                >
                  Tipo de conta
                </label>
                <select
                  id="tipo-conta"
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as TipoConta)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  {tiposConta.map((opcao) => (
                    <option key={opcao} value={opcao}>
                      {rotulosTipoConta[opcao]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="saldo-inicial"
                  className="block text-sm font-medium text-slate-300"
                >
                  Saldo inicial (R$)
                </label>
                <input
                  id="saldo-inicial"
                  type="text"
                  inputMode="decimal"
                  required
                  value={saldoInicialTexto}
                  onChange={(e) => setSaldoInicialTexto(e.target.value)}
                  placeholder="0,00"
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={incluirNoTotal}
                  onChange={(e) => setIncluirNoTotal(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                />
                Incluir no saldo total consolidado
              </label>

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
                    : 'Cadastrar conta'}
              </button>
            </form>
          )}
        </section>

        {/* Coluna direita: Lista de contas */}
        <section className="lg:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="font-semibold text-base">
              Contas cadastradas ({contas.length})
            </h2>

            <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={mostrarArquivadas}
                onChange={(e) => setMostrarArquivadas(e.target.checked)}
                className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
              />
              Mostrar arquivadas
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
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-20 rounded-xl bg-slate-950/70 border border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : contas.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Landmark className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-400">
                Nenhuma conta encontrada. Cadastre sua primeira conta ao lado.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {contas.map((conta) => {
                const inst = mapaInstituicoes[conta.id_instituicao];
                const cor =
                  conta.instituicao_cor_hex ?? inst?.cor_hex ?? '#0EA5E9';
                const nomeInstituicao =
                  conta.instituicao_nome ?? inst?.nome ?? 'Instituição';
                const saldoAtual = Number(conta.saldo_atual_centavos);
                const estaEditandoEsta = idEmEdicao === conta.id;
                const processandoEsta = idProcessando === conta.id;

                return (
                  <div
                    key={conta.id}
                    className={`rounded-xl bg-slate-950/70 border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                      estaEditandoEsta
                        ? 'border-emerald-500/60'
                        : 'border-slate-800'
                    } ${conta.esta_arquivada ? 'opacity-65' : ''}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-10 h-10 rounded-lg shrink-0 flex items-center justify-center text-white font-bold text-sm"
                        style={{ backgroundColor: cor }}
                      >
                        {nomeInstituicao.charAt(0).toUpperCase()}
                      </span>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium text-slate-100 truncate">
                            {conta.nome}
                          </p>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                            {rotulosTipoConta[conta.tipo]}
                          </span>
                          {!conta.incluir_no_total && (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              Fora do total
                            </span>
                          )}
                          {conta.esta_arquivada && (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-700/60 text-slate-300">
                              Arquivada
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-400 truncate">
                          {nomeInstituicao} • Saldo inicial:{' '}
                          {formatarMoeda(conta.saldo_inicial_centavos)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <p
                        className={`font-semibold text-base ${
                          saldoAtual >= 0 ? 'text-slate-100' : 'text-rose-400'
                        }`}
                      >
                        {formatarMoeda(saldoAtual)}
                      </p>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => iniciarEdicao(conta)}
                          title="Editar"
                          className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => aoAlternarArquivamento(conta)}
                          disabled={processandoEsta}
                          title={
                            conta.esta_arquivada
                              ? 'Desarquivar conta'
                              : 'Arquivar conta'
                          }
                          className="p-2 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-amber-500/10 disabled:opacity-40 transition cursor-pointer"
                        >
                          {conta.esta_arquivada ? (
                            <ArchiveRestore className="w-4 h-4" />
                          ) : (
                            <Archive className="w-4 h-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => aoExcluir(conta)}
                          disabled={processandoEsta}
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