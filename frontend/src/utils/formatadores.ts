const formatadorMoeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatarMoeda(valorCentavos: number | string): string {
  return formatadorMoeda.format(Number(valorCentavos) / 100);
}

export function formatarData(dataIso: string): string {
  const [ano, mes, dia] = dataIso.slice(0, 10).split('-');
  if (!ano || !mes || !dia) return dataIso;
  return `${dia}/${mes}/${ano}`;
}

export function obterMesAtual(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  return `${ano}-${mes}`;
}

export function reaisParaCentavos(texto: string): number | null {
  const limpo = texto.trim().replace(/\s+/g, '');
  if (!limpo) return 0;

  // se o usuário digitou vírgula (ex.: "1.500,50"), remove pontos de milhar e troca vírgula por ponto
  const normalizado = limpo.includes(',')
    ? limpo.replace(/\./g, '').replace(',', '.')
    : limpo;

  const valor = Number(normalizado);
  if (!Number.isFinite(valor)) return null;

  return Math.round(valor * 100);
}

export function centavosParaInput(valorCentavos: number | string): string {
  return (Number(valorCentavos) / 100).toFixed(2).replace('.', ',');
}

export function obterDataHoje(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}