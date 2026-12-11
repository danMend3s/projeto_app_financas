import { useEffect, useState, type SyntheticEvent } from 'react';
import {
  Briefcase,
  Car,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  Home,
  Pencil,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  TrendingUp,
  Utensils,
  X,
  type LucideIcon,
} from 'lucide-react';
import { requisicaoAPI } from '../services/api';

type TipoCategoria = 'gasto' | 'renda';
type FiltroTipo = 'todas' | TipoCategoria;

interface Categoria {
  id: string;
  nome: string;
  tipo: TipoCategoria;
  cor_hex: string | null;
  icone: string | null;
}

interface RespostaListarCategorias {
  categorias: Categoria[];
}

interface RespostaSalvarCategoria {
  categoria: Categoria;
}

const coresSugeridas = [
  '#EF4444', // Vermelho
  '#F97316', // Laranja
  '#EAB308', // Amarelo
  '#10B981', // Verde esmeralda
  '#0EA5E9', // Azul claro
  '#6366F1', // Índigo
  '#A855F7', // Roxo
  '#EC4899', // Rosa
];

const opcoesIcones: Array<{ id: string; rotulo: string; componente: LucideIcon }> = [
  { id: 'utensils', rotulo: 'Alimentação', componente: Utensils },
  { id: 'home', rotulo: 'Moradia', componente: Home },
  { id: 'car', rotulo: 'Transporte', componente: Car },
  { id: 'shopping-bag', rotulo: 'Compras', componente: ShoppingBag },
  { id: 'heart-pulse', rotulo: 'Saúde', componente: HeartPulse },
  { id: 'graduation-cap', rotulo: 'Educação', componente: GraduationCap },
  { id: 'gamepad-2', rotulo: 'Lazer', componente: Gamepad2 },
  { id: 'briefcase', rotulo: 'Trabalho', componente: Briefcase },
  { id: 'trending-up', rotulo: 'Investimentos', componente: TrendingUp },
  { id: 'tag', rotulo: 'Outros', componente: Tag },
];

const mapaIcones: Record<string, LucideIcon> = Object.fromEntries(
  opcoesIcones.map((opcao) => [opcao.id, opcao.componente])
);

const COR_PADRAO_GASTO = '#EF4444';
const COR_PADRAO_RENDA = '#10B981';

function ordenarPorNome(lista: Categoria[]): Categoria[] {
  return [...lista].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function Categorias() {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('todas');
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState<string | null>(null);

  // Estados do formulário
  const [idEmEdicao, setIdEmEdicao] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<TipoCategoria>('gasto');
  const [corHex, setCorHex] = useState(COR_PADRAO_GASTO);
  const [icone, setIcone] = useState<string>('tag');
  const [salvando, setSalvando] = useState(false);
  const [erroFormulario, setErroFormulario] = useState<string | null>(null);
  const [idExcluindo, setIdExcluindo] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;

    async function carregarCategorias() {
      setCarregando(true);
      setErroLista(null);

      try {
        const resposta =
          await requisicaoAPI<RespostaListarCategorias>('/categorias');

        if (ativo) {
          setCategorias(ordenarPorNome(resposta.categorias));
        }
      } catch (err: unknown) {
        if (ativo) {
          setErroLista(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar as categorias'
          );
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregarCategorias();

    return () => {
      ativo = false;
    };
  }, []);

  // Estado derivado: calculado na hora a partir de "categorias" e "filtroTipo"
  const categoriasFiltradas =
    filtroTipo === 'todas'
      ? categorias
      : categorias.filter((cat) => cat.tipo === filtroTipo);

  const totalGastos = categorias.filter((cat) => cat.tipo === 'gasto').length;
  const totalRendas = categorias.filter((cat) => cat.tipo === 'renda').length;

  function limparFormulario() {
    setIdEmEdicao(null);
    setNome('');
    setTipo('gasto');
    setCorHex(COR_PADRAO_GASTO);
    setIcone('tag');
    setErroFormulario(null);
  }

  function trocarTipoFormulario(novoTipo: TipoCategoria) {
    setTipo(novoTipo);

    // Se não estiver editando e ainda estiver na cor padrão, troca a cor sugerida junto
    if (!idEmEdicao) {
      if (novoTipo === 'renda' && corHex === COR_PADRAO_GASTO) {
        setCorHex(COR_PADRAO_RENDA);
      } else if (novoTipo === 'gasto' && corHex === COR_PADRAO_RENDA) {
        setCorHex(COR_PADRAO_GASTO);
      }
    }
  }

  function iniciarEdicao(categoria: Categoria) {
    setIdEmEdicao(categoria.id);
    setNome(categoria.nome);
    setTipo(categoria.tipo);
    setCorHex(
      categoria.cor_hex ??
        (categoria.tipo === 'renda' ? COR_PADRAO_RENDA : COR_PADRAO_GASTO)
    );
    setIcone(categoria.icone ?? 'tag');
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
      tipo,
      cor_hex: corHex.toUpperCase(),
      icone: icone || null,
    };

    try {
      if (idEmEdicao) {
        const resposta = await requisicaoAPI<RespostaSalvarCategoria>(
          `/categorias/${idEmEdicao}`,
          {
            method: 'PATCH',
            body: JSON.stringify(corpo),
          }
        );

        setCategorias((listaAtual) =>
          ordenarPorNome(
            listaAtual.map((item) =>
              item.id === idEmEdicao ? resposta.categoria : item
            )
          )
        );
      } else {
        const resposta = await requisicaoAPI<RespostaSalvarCategoria>(
          '/categorias',
          {
            method: 'POST',
            body: JSON.stringify(corpo),
          }
        );

        setCategorias((listaAtual) =>
          ordenarPorNome([...listaAtual, resposta.categoria])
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

  async function aoExcluir(categoria: Categoria) {
    const confirmou = window.confirm(
      `Deseja realmente excluir a categoria "${categoria.nome}"?`
    );

    if (!confirmou) return;

    setErroLista(null);
    setIdExcluindo(categoria.id);

    try {
      await requisicaoAPI(`/categorias/${categoria.id}`, {
        method: 'DELETE',
      });

      setCategorias((listaAtual) =>
        listaAtual.filter((item) => item.id !== categoria.id)
      );

      if (idEmEdicao === categoria.id) {
        limparFormulario();
      }
    } catch (err: unknown) {
      setErroLista(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir a categoria'
      );
    } finally {
      setIdExcluindo(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Categorias</h1>
        <p className="text-sm text-slate-400">
          Organize suas rendas e gastos por cor e ícone para acompanhar nos
          relatórios
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Coluna esquerda: Formulário Criar / Editar */}
        <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">
              {idEmEdicao ? 'Editar categoria' : 'Nova categoria'}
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

          <form onSubmit={aoSalvar} className="space-y-4">
            {/* Seletor de tipo (Gasto / Renda) */}
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-slate-300">
                Tipo
              </span>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-950 border border-slate-800">
                <button
                  type="button"
                  onClick={() => trocarTipoFormulario('gasto')}
                  className={`py-2 rounded-md text-sm font-medium transition cursor-pointer ${
                    tipo === 'gasto'
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Gasto
                </button>
                <button
                  type="button"
                  onClick={() => trocarTipoFormulario('renda')}
                  className={`py-2 rounded-md text-sm font-medium transition cursor-pointer ${
                    tipo === 'renda'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Renda
                </button>
              </div>
            </div>

            {/* Nome */}
            <div className="space-y-1.5">
              <label
                htmlFor="nome-categoria"
                className="block text-sm font-medium text-slate-300"
              >
                Nome
              </label>
              <input
                id="nome-categoria"
                type="text"
                required
                minLength={2}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Alimentação, Salário, Transporte..."
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Seletor de ícone */}
            <div className="space-y-2">
              <span className="block text-sm font-medium text-slate-300">
                Ícone
              </span>
              <div className="grid grid-cols-5 gap-2">
                {opcoesIcones.map((opcao) => {
                  const IconeOpcao = opcao.componente;
                  const selecionado = icone === opcao.id;

                  return (
                    <button
                      key={opcao.id}
                      type="button"
                      onClick={() => setIcone(opcao.id)}
                      title={opcao.rotulo}
                      className={`h-10 rounded-lg border flex items-center justify-center transition cursor-pointer ${
                        selecionado
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-100 hover:border-slate-700'
                      }`}
                    >
                      <IconeOpcao className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Seletor de cor */}
            <div className="space-y-2">
              <label
                htmlFor="cor-categoria"
                className="block text-sm font-medium text-slate-300"
              >
                Cor
              </label>

              <div className="flex items-center gap-3">
                <input
                  id="cor-categoria"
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
                  : 'Cadastrar categoria'}
            </button>
          </form>
        </section>

        {/* Coluna direita: Filtros + Lista de categorias */}
        <section className="lg:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="font-semibold text-base">Categorias cadastradas</h2>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800 self-start">
              {(
                [
                  { valor: 'todas', rotulo: `Todas (${categorias.length})` },
                  { valor: 'gasto', rotulo: `Gastos (${totalGastos})` },
                  { valor: 'renda', rotulo: `Rendas (${totalRendas})` },
                ] as const
              ).map((aba) => (
                <button
                  key={aba.valor}
                  type="button"
                  onClick={() => setFiltroTipo(aba.valor)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                    filtroTipo === aba.valor
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {aba.rotulo}
                </button>
              ))}
            </div>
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
          ) : categoriasFiltradas.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Tag className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-400">
                Nenhuma categoria encontrada para este filtro.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {categoriasFiltradas.map((categoria) => {
                const cor =
                  categoria.cor_hex ??
                  (categoria.tipo === 'renda'
                    ? COR_PADRAO_RENDA
                    : COR_PADRAO_GASTO);
                const IconeCategoria =
                  (categoria.icone && mapaIcones[categoria.icone]) || Tag;
                const estaEditandoEsta = idEmEdicao === categoria.id;

                return (
                  <div
                    key={categoria.id}
                    className={`rounded-xl bg-slate-950/70 border p-4 flex items-center justify-between gap-4 transition ${
                      estaEditandoEsta
                        ? 'border-emerald-500/60'
                        : 'border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-lg shrink-0 flex items-center justify-center text-white"
                        style={{ backgroundColor: cor }}
                      >
                        <IconeCategoria className="w-4 h-4" />
                      </span>

                      <div className="min-w-0 space-y-0.5">
                        <p className="font-medium text-slate-100 truncate">
                          {categoria.nome}
                        </p>
                        <span
                          className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                            categoria.tipo === 'renda'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          }`}
                        >
                          {categoria.tipo === 'renda' ? 'Renda' : 'Gasto'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => iniciarEdicao(categoria)}
                        title="Editar"
                        className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => aoExcluir(categoria)}
                        disabled={idExcluindo === categoria.id}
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