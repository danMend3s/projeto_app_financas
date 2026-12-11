import { useEffect, useState, type SyntheticEvent } from 'react';
import { Building2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { requisicaoAPI } from '../services/api';

interface Instituicao {
  id: string;
  nome: string;
  cor_hex: string | null;
  criada_em: string;
}

interface RespostaListarInstituicoes {
  instituicoes: Instituicao[];
}

interface RespostaSalvarInstituicao {
  instituicao: Instituicao;
}

const coresSugeridas = [
  '#820AD1', // Roxo (ex.: Nubank)
  '#FF7A00', // Laranja (ex.: Inter / Itaú)
  '#10B981', // Verde esmeralda
  '#2563EB', // Azul (ex.: Caixa / BTG)
  '#DC2626', // Vermelho (ex.: Santander / Bradesco)
  '#EAB308', // Amarelo (ex.: Banco do Brasil)
  '#0EA5E9', // Azul claro
  '#64748B', // Cinza neutro
];

const COR_PADRAO = '#10B981';

function ordenarPorNome(lista: Instituicao[]): Instituicao[] {
  return [...lista].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function Instituicoes() {
  const [instituicoes, setInstituicoes] = useState<Instituicao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState<string | null>(null);

  // Estados do formulário (usado tanto para criar quanto para editar)
  const [idEmEdicao, setIdEmEdicao] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [corHex, setCorHex] = useState(COR_PADRAO);
  const [salvando, setSalvando] = useState(false);
  const [erroFormulario, setErroFormulario] = useState<string | null>(null);
  const [idExcluindo, setIdExcluindo] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;

    async function carregarInstituicoes() {
      setCarregando(true);
      setErroLista(null);

      try {
        const resposta =
          await requisicaoAPI<RespostaListarInstituicoes>('/instituicoes');

        if (ativo) {
          setInstituicoes(ordenarPorNome(resposta.instituicoes));
        }
      } catch (err: unknown) {
        if (ativo) {
          setErroLista(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar as instituições'
          );
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregarInstituicoes();

    return () => {
      ativo = false;
    };
  }, []);

  function limparFormulario() {
    setIdEmEdicao(null);
    setNome('');
    setCorHex(COR_PADRAO);
    setErroFormulario(null);
  }

  function iniciarEdicao(instituicao: Instituicao) {
    setIdEmEdicao(instituicao.id);
    setNome(instituicao.nome);
    setCorHex(instituicao.cor_hex ?? COR_PADRAO);
    setErroFormulario(null);
    setErroLista(null);
  }

  async function aoSalvar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErroFormulario(null);
    setErroLista(null);
    setSalvando(true);

    const corpo = {
      nome: nome.trim(),
      cor_hex: corHex.toUpperCase(),
    };

    try {
      if (idEmEdicao) {
        const resposta = await requisicaoAPI<RespostaSalvarInstituicao>(
          `/instituicoes/${idEmEdicao}`,
          {
            method: 'PATCH',
            body: JSON.stringify(corpo),
          }
        );

        setInstituicoes((listaAtual) =>
          ordenarPorNome(
            listaAtual.map((item) =>
              item.id === idEmEdicao ? resposta.instituicao : item
            )
          )
        );
      } else {
        const resposta = await requisicaoAPI<RespostaSalvarInstituicao>(
          '/instituicoes',
          {
            method: 'POST',
            body: JSON.stringify(corpo),
          }
        );

        setInstituicoes((listaAtual) =>
          ordenarPorNome([...listaAtual, resposta.instituicao])
        );
      }

      limparFormulario();
    } catch (err: unknown) {
      setErroFormulario(
        err instanceof Error ? err.message : 'Não foi possível salvar'
      );
    } finally {
      setSalvando(false);
    }
  }

  async function aoExcluir(instituicao: Instituicao) {
    const confirmou = window.confirm(
      `Deseja realmente excluir a instituição "${instituicao.nome}"?`
    );

    if (!confirmou) return;

    setErroLista(null);
    setIdExcluindo(instituicao.id);

    try {
      await requisicaoAPI(`/instituicoes/${instituicao.id}`, {
        method: 'DELETE',
      });

      setInstituicoes((listaAtual) =>
        listaAtual.filter((item) => item.id !== instituicao.id)
      );

      if (idEmEdicao === instituicao.id) {
        limparFormulario();
      }
    } catch (err: unknown) {
      setErroLista(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir a instituição'
      );
    } finally {
      setIdExcluindo(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Instituições</h1>
        <p className="text-sm text-slate-400">
          Cadastre os bancos, carteiras e corretoras vinculados às suas contas e
          cartões
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Coluna esquerda: Formulário Criar / Editar */}
        <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">
              {idEmEdicao ? 'Editar instituição' : 'Nova instituição'}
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
            <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-sm text-red-300">
              {erroFormulario}
            </div>
          )}

          <form onSubmit={aoSalvar} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="nome-instituicao"
                className="block text-sm font-medium text-slate-300"
              >
                Nome
              </label>
              <input
                id="nome-instituicao"
                type="text"
                required
                minLength={2}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Nubank, Inter, Itaú..."
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="cor-instituicao"
                className="block text-sm font-medium text-slate-300"
              >
                Cor de identificação
              </label>

              <div className="flex items-center gap-3">
                <input
                  id="cor-instituicao"
                  type="color"
                  value={corHex}
                  onChange={(e) => setCorHex(e.target.value.toUpperCase())}
                  className="h-10 w-12 rounded-lg bg-slate-950 border border-slate-800 p-1 cursor-pointer"
                />
                <span className="text-xs font-mono text-slate-300 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
                  {corHex.toUpperCase()}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {coresSugeridas.map((cor) => (
                  <button
                    key={cor}
                    type="button"
                    onClick={() => setCorHex(cor)}
                    title={cor}
                    className={`w-6 h-6 rounded-full transition cursor-pointer ${
                      corHex.toUpperCase() === cor
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-110'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: cor }}
                  />
                ))}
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
                  : 'Cadastrar instituição'}
            </button>
          </form>
        </section>

        {/* Coluna direita: Lista de instituições */}
        <section className="lg:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">
              Instituições cadastradas
            </h2>
            <span className="text-xs text-slate-400">
              {instituicoes.length}{' '}
              {instituicoes.length === 1 ? 'registro' : 'registros'}
            </span>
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
                  className="h-16 rounded-xl bg-slate-950/70 border border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : instituicoes.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Building2 className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-400">
                Nenhuma instituição cadastrada ainda. Use o formulário ao lado
                para criar a primeira.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {instituicoes.map((instituicao) => {
                const cor = instituicao.cor_hex ?? COR_PADRAO;
                const estaEditandoEsta = idEmEdicao === instituicao.id;

                return (
                  <div
                    key={instituicao.id}
                    className={`rounded-xl bg-slate-950/70 border p-4 flex items-center justify-between gap-4 transition ${
                      estaEditandoEsta
                        ? 'border-emerald-500/60'
                        : 'border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-lg shrink-0 flex items-center justify-center text-white font-bold text-sm"
                        style={{ backgroundColor: cor }}
                      >
                        {instituicao.nome.charAt(0).toUpperCase()}
                      </span>

                      <div className="min-w-0">
                        <p className="font-medium text-slate-100 truncate">
                          {instituicao.nome}
                        </p>
                        <p className="text-xs font-mono text-slate-500">
                          {cor}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => iniciarEdicao(instituicao)}
                        title="Editar"
                        className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => aoExcluir(instituicao)}
                        disabled={idExcluindo === instituicao.id}
                        title="Excluir"
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-40 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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