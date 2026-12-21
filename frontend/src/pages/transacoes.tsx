import { useEffect, useState, type SyntheticEvent } from 'react';
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  CreditCard,
  Download,
  Landmark,
  Pencil,
  Plus,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import { baixarCsv, type CelulaCsv } from '../utils/exportarCsv';
import { requisicaoAPI } from '../services/api';
import {
  centavosParaInput,
  formatarData,
  formatarMoeda,
  obterDataHoje,
  obterMesAtual,
  reaisParaCentavos,
} from '../utils/formatadores';

type ModoFormulario = 'conta' | 'cartao' | 'transferencia';
type TipoTransacaoConta = 'gasto' | 'renda' | 'ajuste_rendimento';
type TipoTransacao =
  | TipoTransacaoConta
  | 'transferencia_entrada'
  | 'transferencia_saida'
  | 'pagamento_fatura';
type MeioPagamentoConta =
  | 'pix'
  | 'debito'
  | 'dinheiro'
  | 'boleto'
  | 'ted_doc'
  | 'interno';
type MeioPagamento = MeioPagamentoConta | 'credito';

interface ContaOpcao {
  id: string;
  nome: string;
  instituicao_nome?: string;
}

interface CartaoOpcao {
  id: string;
  nome: string;
  instituicao_nome?: string;
}

interface CategoriaOpcao {
  id: string;
  nome: string;
  tipo: 'gasto' | 'renda';
  cor_hex: string | null;
}

interface Transacao {
  id: string;
  id_conta: string | null;
  conta_nome: string | null;
  id_fatura: string | null;
  id_categoria: string | null;
  categoria_nome: string | null;
  categoria_cor_hex: string | null;
  tipo: TipoTransacao;
  meio_pagamento: MeioPagamento;
  descricao: string;
  valor_centavos: number | string;
  ocorreu_em: string;
  mes_competencia: string;
  notas: string | null;
  criada_em: string;
}

interface ResumoTransacoes {
  total_rendas_centavos: number;
  total_gastos_centavos: number;
  saldo_periodo_centavos: number;
}

interface RespostaListarTransacoes {
  resumo: ResumoTransacoes;
  transacoes: Transacao[];
}

const rotulosTipo: Record<TipoTransacao, string> = {
  renda: 'Renda',
  gasto: 'Gasto',
  ajuste_rendimento: 'Rendimento',
  transferencia_entrada: 'Transf. Entrada',
  transferencia_saida: 'Transf. Saída',
  pagamento_fatura: 'Pag. Fatura',
};

const rotulosMeioPagamento: Record<MeioPagamento, string> = {
  pix: 'Pix',
  debito: 'Débito',
  dinheiro: 'Dinheiro',
  boleto: 'Boleto',
  ted_doc: 'TED / DOC',
  interno: 'Interno',
  credito: 'Crédito',
};

const meiosContaLista: MeioPagamentoConta[] = [
  'pix',
  'debito',
  'dinheiro',
  'boleto',
  'ted_doc',
  'interno',
];

const todosTiposLista: TipoTransacao[] = [
  'gasto',
  'renda',
  'ajuste_rendimento',
  'transferencia_saida',
  'transferencia_entrada',
  'pagamento_fatura',
];

export function Transacoes() {
  // Dados carregados da API
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [resumo, setResumo] = useState<ResumoTransacoes>({
    total_rendas_centavos: 0,
    total_gastos_centavos: 0,
    saldo_periodo_centavos: 0,
  });
  const [contas, setContas] = useState<ContaOpcao[]>([]);
  const [cartoes, setCartoes] = useState<CartaoOpcao[]>([]);
  const [categorias, setCategorias] = useState<CategoriaOpcao[]>([]);

  // Filtros do extrato
  const [mesFiltro, setMesFiltro] = useState<string>(obterMesAtual);
  const [contaFiltro, setContaFiltro] = useState<string>('');
  const [categoriaFiltro, setCategoriaFiltro] = useState<string>('');
  const [tipoFiltro, setTipoFiltro] = useState<string>('');

  // Estados de carregamento e mensagens
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [erroFormulario, setErroFormulario] = useState<string | null>(null);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [idExcluindo, setIdExcluindo] = useState<string | null>(null);

  // Modo e campos do formulário de NOVO lançamento
  const [modo, setModo] = useState<ModoFormulario>('conta');
  const [tipoConta, setTipoConta] = useState<TipoTransacaoConta>('gasto');
  const [idConta, setIdConta] = useState('');
  const [idContaOrigem, setIdContaOrigem] = useState('');
  const [idContaDestino, setIdContaDestino] = useState('');
  const [idCartao, setIdCartao] = useState('');
  const [idCategoria, setIdCategoria] = useState('');
  const [meioPagamento, setMeioPagamento] = useState<MeioPagamentoConta>('pix');
  const [descricao, setDescricao] = useState('');
  const [valorTexto, setValorTexto] = useState('');
  const [ocorreuEm, setOcorreuEm] = useState<string>(obterDataHoje);
  const [totalParcelas, setTotalParcelas] = useState<number>(1);
  const [notas, setNotas] = useState('');

  // Estados do modo de EDIÇÃO
  const [transacaoEmEdicao, setTransacaoEmEdicao] = useState<Transacao | null>(
    null
  );
  const [edicaoDescricao, setEdicaoDescricao] = useState('');
  const [edicaoCategoria, setEdicaoCategoria] = useState('');
  const [edicaoValorTexto, setEdicaoValorTexto] = useState('');
  const [edicaoData, setEdicaoData] = useState('');
  const [edicaoNotas, setEdicaoNotas] = useState('');

  // 1. Carrega cadastros auxiliares (contas, cartões e categorias) uma única vez
  useEffect(() => {
    let ativo = true;

    async function carregarAuxiliares() {
      try {
        const [respContas, respCartoes, respCategorias] = await Promise.all([
          requisicaoAPI<{ contas: ContaOpcao[] }>('/contas'),
          requisicaoAPI<{ cartoes: CartaoOpcao[] }>('/cartoes'),
          requisicaoAPI<{ categorias: CategoriaOpcao[] }>('/categorias'),
        ]);

        if (!ativo) return;

        setContas(respContas.contas);
        setCartoes(respCartoes.cartoes);
        setCategorias(respCategorias.categorias);
      } catch (err: unknown) {
        if (ativo) {
          setErroLista(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar contas, cartões ou categorias'
          );
        }
      }
    }

    carregarAuxiliares();

    return () => {
      ativo = false;
    };
  }, []);

  async function buscarTransacoes() {
    const params = new URLSearchParams();

    if (mesFiltro) params.set('mes', mesFiltro);
    if (contaFiltro) params.set('id_conta', contaFiltro);
    if (categoriaFiltro) params.set('id_categoria', categoriaFiltro);
    if (tipoFiltro) params.set('tipo', tipoFiltro);

    const query = params.toString();
    const caminho = query ? `/transacoes?${query}` : '/transacoes';

    const resposta = await requisicaoAPI<RespostaListarTransacoes>(caminho);
    setTransacoes(resposta.transacoes);
    setResumo(resposta.resumo);
  }

  // 2. Recarrega o extrato sempre que qualquer filtro mudar
  useEffect(() => {
    let ativo = true;

    async function carregarExtrato() {
      setCarregando(true);
      setErroLista(null);

      try {
        const params = new URLSearchParams();
        if (mesFiltro) params.set('mes', mesFiltro);
        if (contaFiltro) params.set('id_conta', contaFiltro);
        if (categoriaFiltro) params.set('id_categoria', categoriaFiltro);
        if (tipoFiltro) params.set('tipo', tipoFiltro);

        const query = params.toString();
        const caminho = query ? `/transacoes?${query}` : '/transacoes';

        const resposta = await requisicaoAPI<RespostaListarTransacoes>(caminho);

        if (ativo) {
          setTransacoes(resposta.transacoes);
          setResumo(resposta.resumo);
        }
      } catch (err: unknown) {
        if (ativo) {
          setErroLista(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar o extrato'
          );
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregarExtrato();

    return () => {
      ativo = false;
    };
  }, [mesFiltro, contaFiltro, categoriaFiltro, tipoFiltro]);

  // Estados derivados para os formulários
  const categoriasParaNovo =
    modo === 'cartao'
      ? categorias.filter((cat) => cat.tipo === 'gasto')
      : tipoConta === 'ajuste_rendimento'
        ? []
        : categorias.filter((cat) => cat.tipo === tipoConta);

  const categoriasParaEdicao = transacaoEmEdicao
    ? transacaoEmEdicao.tipo === 'renda'
      ? categorias.filter((cat) => cat.tipo === 'renda')
      : transacaoEmEdicao.tipo === 'gasto'
        ? categorias.filter((cat) => cat.tipo === 'gasto')
        : []
    : [];

  const valorCentavosPreview = reaisParaCentavos(valorTexto);
  const previewParcela =
    modo === 'cartao' &&
    totalParcelas >= 2 &&
    valorCentavosPreview &&
    valorCentavosPreview >= totalParcelas
      ? `${totalParcelas}x de ${formatarMoeda(Math.floor(valorCentavosPreview / totalParcelas))}`
      : null;

  const temFiltroExtra = Boolean(contaFiltro || categoriaFiltro || tipoFiltro);

  function trocarModo(novoModo: ModoFormulario) {
    setModo(novoModo);
    setErroFormulario(null);
    setMensagemSucesso(null);
    setIdCategoria('');

    if (novoModo === 'transferencia') {
      setMeioPagamento('interno');
      if (!descricao) setDescricao('Transferência entre contas');
    } else {
      setMeioPagamento('pix');
      if (descricao === 'Transferência entre contas') setDescricao('');
    }
  }

  function limparFormularioCriacao() {
    setDescricao(modo === 'transferencia' ? 'Transferência entre contas' : '');
    setValorTexto('');
    setIdCategoria('');
    setTotalParcelas(1);
    setNotas('');
    setErroFormulario(null);
  }

  function iniciarEdicao(transacao: Transacao) {
    setTransacaoEmEdicao(transacao);
    setEdicaoDescricao(transacao.descricao);
    setEdicaoCategoria(transacao.id_categoria ?? '');
    setEdicaoValorTexto(centavosParaInput(transacao.valor_centavos));
    setEdicaoData(transacao.ocorreu_em.slice(0, 10));
    setEdicaoNotas(transacao.notas ?? '');
    setErroFormulario(null);
    setErroLista(null);
    setMensagemSucesso(null);
  }

  function cancelarEdicao() {
    setTransacaoEmEdicao(null);
    setErroFormulario(null);
  }

  async function aoCriar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErroFormulario(null);
    setErroLista(null);
    setMensagemSucesso(null);

    const valorCentavos = reaisParaCentavos(valorTexto);

    if (valorCentavos === null || valorCentavos <= 0) {
      setErroFormulario('Informe um valor válido maior que zero (ex.: 45,90)');
      return;
    }

    setSalvando(true);

    try {
      if (modo === 'conta') {
        await requisicaoAPI('/transacoes/conta', {
          method: 'POST',
          body: JSON.stringify({
            id_conta: idConta,
            id_categoria:
              tipoConta === 'ajuste_rendimento' ? null : idCategoria || null,
            tipo: tipoConta,
            meio_pagamento: meioPagamento,
            descricao: descricao.trim(),
            valor_centavos: valorCentavos,
            ocorreu_em: ocorreuEm,
            notas: notas.trim() || null,
          }),
        });

        setMensagemSucesso('Lançamento em conta registrado com sucesso!');
      } else if (modo === 'cartao') {
        await requisicaoAPI('/transacoes/cartao', {
          method: 'POST',
          body: JSON.stringify({
            id_cartao_credito: idCartao,
            id_categoria: idCategoria || null,
            descricao: descricao.trim(),
            valor_centavos: valorCentavos,
            ocorreu_em: ocorreuEm,
            total_parcelas: totalParcelas,
            notas: notas.trim() || null,
          }),
        });

        setMensagemSucesso(
          totalParcelas >= 2
            ? `Compra parcelada em ${totalParcelas}x registrada nas faturas!`
            : 'Compra no cartão registrada na fatura!'
        );
      } else {
        if (idContaOrigem === idContaDestino) {
          setErroFormulario(
            'A conta de origem e a conta de destino precisam ser diferentes'
          );
          setSalvando(false);
          return;
        }

        await requisicaoAPI('/transacoes/transferencia', {
          method: 'POST',
          body: JSON.stringify({
            id_conta_origem: idContaOrigem,
            id_conta_destino: idContaDestino,
            meio_pagamento: meioPagamento,
            descricao: descricao.trim() || 'Transferência entre contas',
            valor_centavos: valorCentavos,
            ocorreu_em: ocorreuEm,
            notas: notas.trim() || null,
          }),
        });

        setMensagemSucesso('Transferência registrada com sucesso!');
      }

      limparFormularioCriacao();
      await buscarTransacoes();
    } catch (err: unknown) {
      setErroFormulario(
        err instanceof Error
          ? err.message
          : 'Não foi possível registrar o lançamento'
      );
    } finally {
      setSalvando(false);
    }
  }

  async function aoSalvarEdicao(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!transacaoEmEdicao) return;

    setErroFormulario(null);
    setErroLista(null);
    setMensagemSucesso(null);

    const novoValor = reaisParaCentavos(edicaoValorTexto);
    if (novoValor === null || novoValor <= 0) {
      setErroFormulario('Informe um valor válido maior que zero');
      return;
    }

    const ehTransferencia =
      transacaoEmEdicao.tipo === 'transferencia_entrada' ||
      transacaoEmEdicao.tipo === 'transferencia_saida';
    const podeTerCategoria =
      !ehTransferencia && transacaoEmEdicao.tipo !== 'ajuste_rendimento';

    // Monta o PATCH enviando APENAS o que mudou (evita conflito 409 ao editar descrição/categoria de parcelas)
    const corpo: Record<string, unknown> = {};

    const novaDescricao = edicaoDescricao.trim();
    if (novaDescricao !== transacaoEmEdicao.descricao) {
      corpo.descricao = novaDescricao;
    }

    if (podeTerCategoria) {
      const novaCategoria = edicaoCategoria || null;
      if (novaCategoria !== (transacaoEmEdicao.id_categoria ?? null)) {
        corpo.id_categoria = novaCategoria;
      }
    }

    if (novoValor !== Number(transacaoEmEdicao.valor_centavos)) {
      corpo.valor_centavos = novoValor;
    }

    if (edicaoData !== transacaoEmEdicao.ocorreu_em.slice(0, 10)) {
      corpo.ocorreu_em = edicaoData;
    }

    const novasNotas = edicaoNotas.trim() || null;
    if (novasNotas !== (transacaoEmEdicao.notas ?? null)) {
      corpo.notas = novasNotas;
    }

    if (Object.keys(corpo).length === 0) {
      setErroFormulario('Altere pelo menos um campo para salvar');
      return;
    }

    setSalvando(true);

    try {
      await requisicaoAPI(`/transacoes/${transacaoEmEdicao.id}`, {
        method: 'PATCH',
        body: JSON.stringify(corpo),
      });

      setTransacaoEmEdicao(null);
      setMensagemSucesso('Transação atualizada com sucesso!');
      await buscarTransacoes();
    } catch (err: unknown) {
      setErroFormulario(
        err instanceof Error
          ? err.message
          : 'Não foi possível atualizar a transação'
      );
    } finally {
      setSalvando(false);
    }
  }

  async function aoExcluir(transacao: Transacao) {
    const ehTransferencia =
      transacao.tipo === 'transferencia_entrada' ||
      transacao.tipo === 'transferencia_saida';
    const ehCartao = transacao.meio_pagamento === 'credito';

    const textoConfirmacao = ehTransferencia
      ? `Excluir a transferência "${transacao.descricao}"? A saída e a entrada serão removidas juntas.`
      : ehCartao
        ? `Excluir "${transacao.descricao}"? Se fizer parte de um parcelamento, todas as parcelas serão removidas.`
        : `Deseja realmente excluir "${transacao.descricao}"?`;

    if (!window.confirm(textoConfirmacao)) return;

    setErroLista(null);
    setMensagemSucesso(null);
    setIdExcluindo(transacao.id);

    try {
      await requisicaoAPI(`/transacoes/${transacao.id}`, {
        method: 'DELETE',
      });

      if (transacaoEmEdicao?.id === transacao.id) {
        setTransacaoEmEdicao(null);
      }

      await buscarTransacoes();
    } catch (err: unknown) {
      setErroLista(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir a transação'
      );
    } finally {
      setIdExcluindo(null);
    }
  }
  function aoExportarCsv() {
    if (transacoes.length === 0) return;

    const cabecalhos = [
      'Data',
      'Descrição',
      'Tipo',
      'Conta / Origem',
      'Meio de pagamento',
      'Categoria',
      'Valor (R$)',
      'Notas',
    ];

    const linhas: CelulaCsv[][] = transacoes.map((transacao) => {
      const ehEntrada =
        transacao.tipo === 'renda' ||
        transacao.tipo === 'ajuste_rendimento' ||
        transacao.tipo === 'transferencia_entrada';

      const valorFormatado = `${ehEntrada ? '' : '-'}${centavosParaInput(
        transacao.valor_centavos
      )}`;

      return [
        { valor: formatarData(transacao.ocorreu_em) },
        { valor: transacao.descricao },
        { valor: rotulosTipo[transacao.tipo] },
        { valor: transacao.conta_nome ?? 'Cartão de crédito' },
        { valor: rotulosMeioPagamento[transacao.meio_pagamento] },
        { valor: transacao.categoria_nome ?? '' },
        { valor: valorFormatado, numerico: true },
        { valor: transacao.notas ?? '' },
      ];
    });

    const sufixoMes = mesFiltro || 'todos';
    const nomeArquivo = `wallet-extrato-${sufixoMes}.csv`;

    baixarCsv(nomeArquivo, cabecalhos, linhas);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Extrato e Lançamentos
        </h1>
        <p className="text-sm text-slate-400">
          Registre movimentações em conta, compras no cartão (à vista ou
          parceladas) e transferências
        </p>
      </div>

      {/* 3 Cards de resumo do período filtrado */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-slate-400 text-sm">
            <span>Rendas no filtro</span>
            <ArrowUpCircle className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-xl font-bold text-emerald-400">
            {formatarMoeda(resumo.total_rendas_centavos)}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-slate-400 text-sm">
            <span>Gastos no filtro</span>
            <ArrowDownCircle className="w-4 h-4 text-rose-400" />
          </div>
          <p className="text-xl font-bold text-rose-400">
            {formatarMoeda(resumo.total_gastos_centavos)}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-slate-400 text-sm">
            <span>Saldo do período</span>
            <Scale className="w-4 h-4 text-slate-300" />
          </div>
          <p
            className={`text-xl font-bold ${
              resumo.saldo_periodo_centavos >= 0
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            {formatarMoeda(resumo.saldo_periodo_centavos)}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Coluna esquerda: Formulário (Criar ou Editar) */}
        <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
          {transacaoEmEdicao ? (
            /* Formulário de EDIÇÃO */
            <>
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-base">Editar lançamento</h2>
                <button
                  type="button"
                  onClick={cancelarEdicao}
                  className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancelar
                </button>
              </div>

              {erroFormulario && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-sm text-red-300 flex items-center justify-between gap-3">
                  <span>{erroFormulario}</span>
                  <button
                    type="button"
                    onClick={() => setErroFormulario(null)}
                    className="text-red-300/80 hover:text-red-100 shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <form onSubmit={aoSalvarEdicao} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="edicao-descricao"
                    className="block text-sm font-medium text-slate-300"
                  >
                    Descrição
                  </label>
                  <input
                    id="edicao-descricao"
                    type="text"
                    required
                    minLength={2}
                    value={edicaoDescricao}
                    onChange={(e) => setEdicaoDescricao(e.target.value)}
                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {categoriasParaEdicao.length > 0 && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edicao-categoria"
                      className="block text-sm font-medium text-slate-300"
                    >
                      Categoria
                    </label>
                    <select
                      id="edicao-categoria"
                      value={edicaoCategoria}
                      onChange={(e) => setEdicaoCategoria(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    >
                      <option value="">Sem categoria</option>
                      {categoriasParaEdicao.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edicao-valor"
                      className="block text-sm font-medium text-slate-300"
                    >
                      Valor (R$)
                    </label>
                    <input
                      id="edicao-valor"
                      type="text"
                      inputMode="decimal"
                      required
                      value={edicaoValorTexto}
                      onChange={(e) => setEdicaoValorTexto(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="edicao-data"
                      className="block text-sm font-medium text-slate-300"
                    >
                      Data
                    </label>
                    <input
                      id="edicao-data"
                      type="date"
                      required
                      value={edicaoData}
                      onChange={(e) => setEdicaoData(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edicao-notas"
                    className="block text-sm font-medium text-slate-300"
                  >
                    Notas (opcional)
                  </label>
                  <input
                    id="edicao-notas"
                    type="text"
                    maxLength={500}
                    value={edicaoNotas}
                    onChange={(e) => setEdicaoNotas(e.target.value)}
                    placeholder="Observação rápida..."
                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={salvando}
                  className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
                >
                  {salvando ? 'Salvando...' : 'Salvar alterações'}
                </button>
              </form>
            </>
          ) : (
            /* Formulário de NOVO LANÇAMENTO */
            <>
              <div className="space-y-3">
                <h2 className="font-semibold text-base">Novo lançamento</h2>

                {/* 3 Abas: Conta | Cartão | Transferência */}
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
                  {(
                    [
                      { id: 'conta', rotulo: 'Conta', icone: Landmark },
                      { id: 'cartao', rotulo: 'Cartão', icone: CreditCard },
                      {
                        id: 'transferencia',
                        rotulo: 'Transf.',
                        icone: ArrowLeftRight,
                      },
                    ] as const
                  ).map((aba) => {
                    const IconeAba = aba.icone;
                    const ativa = modo === aba.id;

                    return (
                      <button
                        key={aba.id}
                        type="button"
                        onClick={() => trocarModo(aba.id)}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-medium transition cursor-pointer ${
                          ativa
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <IconeAba className="w-3.5 h-3.5" />
                        {aba.rotulo}
                      </button>
                    );
                  })}
                </div>
              </div>

              {erroFormulario && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-sm text-red-300 flex items-center justify-between gap-3">
                  <span>{erroFormulario}</span>
                  <button
                    type="button"
                    onClick={() => setErroFormulario(null)}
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

              <form onSubmit={aoCriar} className="space-y-4">
                {/* Campos específicos de CONTA */}
                {modo === 'conta' && (
                  <>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
                      {(
                        [
                          { id: 'gasto', rotulo: 'Gasto' },
                          { id: 'renda', rotulo: 'Renda' },
                          { id: 'ajuste_rendimento', rotulo: 'Rendimento' },
                        ] as const
                      ).map((opcao) => (
                        <button
                          key={opcao.id}
                          type="button"
                          onClick={() => {
                            setTipoConta(opcao.id);
                            setIdCategoria('');
                          }}
                          className={`py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                            tipoConta === opcao.id
                              ? opcao.id === 'gasto'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {opcao.rotulo}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="conta-lancamento"
                        className="block text-sm font-medium text-slate-300"
                      >
                        Conta
                      </label>
                      <select
                        id="conta-lancamento"
                        required
                        value={idConta}
                        onChange={(e) => setIdConta(e.target.value)}
                        className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                      >
                        <option value="">Selecione uma conta...</option>
                        {contas.map((conta) => (
                          <option key={conta.id} value={conta.id}>
                            {conta.nome}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {/* Campos específicos de CARTÃO */}
                {modo === 'cartao' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="cartao-lancamento"
                      className="block text-sm font-medium text-slate-300"
                    >
                      Cartão de crédito
                    </label>
                    <select
                      id="cartao-lancamento"
                      required
                      value={idCartao}
                      onChange={(e) => setIdCartao(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    >
                      <option value="">Selecione um cartão...</option>
                      {cartoes.map((cartao) => (
                        <option key={cartao.id} value={cartao.id}>
                          {cartao.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Campos específicos de TRANSFERÊNCIA */}
                {modo === 'transferencia' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="conta-origem"
                        className="block text-sm font-medium text-slate-300"
                      >
                        Conta de origem
                      </label>
                      <select
                        id="conta-origem"
                        required
                        value={idContaOrigem}
                        onChange={(e) => setIdContaOrigem(e.target.value)}
                        className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                      >
                        <option value="">De onde sai...</option>
                        {contas.map((conta) => (
                          <option key={conta.id} value={conta.id}>
                            {conta.nome}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="conta-destino"
                        className="block text-sm font-medium text-slate-300"
                      >
                        Conta de destino
                      </label>
                      <select
                        id="conta-destino"
                        required
                        value={idContaDestino}
                        onChange={(e) => setIdContaDestino(e.target.value)}
                        className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                      >
                        <option value="">Para onde vai...</option>
                        {contas.map((conta) => (
                          <option key={conta.id} value={conta.id}>
                            {conta.nome}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* Descrição */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="descricao-lancamento"
                    className="block text-sm font-medium text-slate-300"
                  >
                    Descrição
                  </label>
                  <input
                    id="descricao-lancamento"
                    type="text"
                    required
                    minLength={2}
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    placeholder={
                      modo === 'cartao'
                        ? 'Ex.: Mercado, Teclado mecânico...'
                        : 'Ex.: Salário, Aluguel, Almoço...'
                    }
                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Valor e Data */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="valor-lancamento"
                      className="block text-sm font-medium text-slate-300"
                    >
                      {modo === 'cartao' ? 'Valor total (R$)' : 'Valor (R$)'}
                    </label>
                    <input
                      id="valor-lancamento"
                      type="text"
                      inputMode="decimal"
                      required
                      value={valorTexto}
                      onChange={(e) => setValorTexto(e.target.value)}
                      placeholder="0,00"
                      className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="data-lancamento"
                      className="block text-sm font-medium text-slate-300"
                    >
                      Data
                    </label>
                    <input
                      id="data-lancamento"
                      type="date"
                      required
                      value={ocorreuEm}
                      onChange={(e) => setOcorreuEm(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Parcelas (só para Cartão) */}
                {modo === 'cartao' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="parcelas-cartao"
                        className="block text-sm font-medium text-slate-300"
                      >
                        Parcelas
                      </label>
                      {previewParcela && (
                        <span className="text-xs text-emerald-400">
                          ≈ {previewParcela}
                        </span>
                      )}
                    </div>
                    <input
                      id="parcelas-cartao"
                      type="number"
                      min={1}
                      max={60}
                      required
                      value={totalParcelas}
                      onChange={(e) =>
                        setTotalParcelas(Math.max(1, Number(e.target.value)))
                      }
                      className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                {/* Meio de pagamento (para Conta e Transferência) */}
                {modo !== 'cartao' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="meio-pagamento"
                      className="block text-sm font-medium text-slate-300"
                    >
                      Meio de pagamento
                    </label>
                    <select
                      id="meio-pagamento"
                      value={meioPagamento}
                      onChange={(e) =>
                        setMeioPagamento(e.target.value as MeioPagamentoConta)
                      }
                      className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    >
                      {meiosContaLista.map((meio) => (
                        <option key={meio} value={meio}>
                          {rotulosMeioPagamento[meio]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Categoria (escondida em Transferência e Ajuste de Rendimento) */}
                {modo !== 'transferencia' &&
                  !(modo === 'conta' && tipoConta === 'ajuste_rendimento') && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="categoria-lancamento"
                        className="block text-sm font-medium text-slate-300"
                      >
                        Categoria (opcional)
                      </label>
                      <select
                        id="categoria-lancamento"
                        value={idCategoria}
                        onChange={(e) => setIdCategoria(e.target.value)}
                        className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                      >
                        <option value="">Sem categoria</option>
                        {categoriasParaNovo.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.nome}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                {/* Notas */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="notas-lancamento"
                    className="block text-sm font-medium text-slate-300"
                  >
                    Notas (opcional)
                  </label>
                  <input
                    id="notas-lancamento"
                    type="text"
                    maxLength={500}
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    placeholder="Alguma observação extra..."
                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={salvando}
                  className="w-full flex items-center justify-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {salvando ? 'Registrando...' : 'Registrar lançamento'}
                </button>
              </form>
            </>
          )}
        </section>

        {/* Coluna direita: Filtros + Lista do Extrato */}
        <section className="lg:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
          {/* Barra de filtros */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 className="font-semibold text-base">
                Movimentações ({transacoes.length})
              </h2>

              <div className="flex items-center gap-3">
                {temFiltroExtra && (
                  <button
                    type="button"
                    onClick={() => {
                      setContaFiltro('');
                      setCategoriaFiltro('');
                      setTipoFiltro('');
                    }}
                    className="text-xs text-emerald-400 hover:underline cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                )}

                <button
                  type="button"
                  onClick={aoExportarCsv}
                  disabled={carregando || transacoes.length === 0}
                  title={
                    transacoes.length === 0
                      ? 'Não há movimentações para exportar'
                      : 'Exportar movimentações do filtro atual em CSV'
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1.5 text-xs font-medium text-slate-200 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar CSV
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
              <input
                type="month"
                value={mesFiltro}
                onChange={(e) => setMesFiltro(e.target.value)}
                aria-label="Filtrar por mês"
                className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />

              <select
                value={contaFiltro}
                onChange={(e) => setContaFiltro(e.target.value)}
                aria-label="Filtrar por conta"
                className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="">Todas as contas</option>
                {contas.map((conta) => (
                  <option key={conta.id} value={conta.id}>
                    {conta.nome}
                  </option>
                ))}
              </select>

              <select
                value={categoriaFiltro}
                onChange={(e) => setCategoriaFiltro(e.target.value)}
                aria-label="Filtrar por categoria"
                className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="">Todas categorias</option>
                {categorias.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nome}
                  </option>
                ))}
              </select>

              <select
                value={tipoFiltro}
                onChange={(e) => setTipoFiltro(e.target.value)}
                aria-label="Filtrar por tipo"
                className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="">Todos os tipos</option>
                {todosTiposLista.map((t) => (
                  <option key={t} value={t}>
                    {rotulosTipo[t]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {erroLista && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-sm text-red-300 flex items-center justify-between gap-3">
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

          {carregando ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-20 rounded-xl bg-slate-950/70 border border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : transacoes.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <ArrowLeftRight className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-400">
                Nenhuma transação encontrada para os filtros selecionados.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {transacoes.map((transacao) => {
                const ehEntrada =
                  transacao.tipo === 'renda' ||
                  transacao.tipo === 'ajuste_rendimento' ||
                  transacao.tipo === 'transferencia_entrada';
                const ehTransferencia =
                  transacao.tipo === 'transferencia_entrada' ||
                  transacao.tipo === 'transferencia_saida';
                const ehPagamentoFatura =
                  transacao.tipo === 'pagamento_fatura';
                const estaEditandoEsta =
                  transacaoEmEdicao?.id === transacao.id;

                const corValor = ehTransferencia
                  ? 'text-sky-400'
                  : ehEntrada
                    ? 'text-emerald-400'
                    : 'text-rose-400';

                const prefixoValor = ehEntrada ? '+' : '-';

                return (
                  <div
                    key={transacao.id}
                    className={`rounded-xl bg-slate-950/70 border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                      estaEditandoEsta
                        ? 'border-emerald-500/60'
                        : 'border-slate-800'
                    }`}
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        {transacao.categoria_cor_hex && (
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: transacao.categoria_cor_hex,
                            }}
                          />
                        )}
                        <p className="font-medium text-slate-100 truncate">
                          {transacao.descricao}
                        </p>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                          {rotulosTipo[transacao.tipo]}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap text-xs text-slate-400">
                        <span>{formatarData(transacao.ocorreu_em)}</span>
                        <span>•</span>
                        <span>
                          {transacao.conta_nome ?? 'Cartão de crédito'}
                        </span>
                        <span>•</span>
                        <span>
                          {rotulosMeioPagamento[transacao.meio_pagamento]}
                        </span>
                        {transacao.categoria_nome && (
                          <>
                            <span>•</span>
                            <span className="text-slate-300">
                              {transacao.categoria_nome}
                            </span>
                          </>
                        )}
                      </div>

                      {transacao.notas && (
                        <p className="text-xs text-slate-500 italic truncate">
                          “{transacao.notas}”
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <span className={`font-semibold text-base ${corValor}`}>
                        {prefixoValor} {formatarMoeda(transacao.valor_centavos)}
                      </span>

                      {!ehPagamentoFatura ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => iniciarEdicao(transacao)}
                            title="Editar lançamento"
                            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => aoExcluir(transacao)}
                            disabled={idExcluindo === transacao.id}
                            title="Excluir lançamento"
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-40 transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          Via Faturas
                        </span>
                      )}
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