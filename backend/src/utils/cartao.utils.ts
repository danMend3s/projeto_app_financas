export function dividirEmParcelas(
    valorTotalCentavos: number,
    totalParcelas: number
): number[] {
    const valorBase = Math.floor(valorTotalCentavos/totalParcelas);
    const resto = valorTotalCentavos % totalParcelas;

    const parcelas: number[] = [];

    for (let i = 0; i < totalParcelas; i++) {
        const centavoExtra = i < resto ? 1 : 0 ;
        parcelas.push(valorBase + centavoExtra);
    }

    return parcelas;
}

export interface DadosFaturaCalculada {
  ano_faturamento: number;
  mes_faturamento: number;
  data_fechamento: string;
  data_vencimento: string;
  mes_competencia: string;
}

function ultimoDiaDoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

function montarDataIso(ano: number, mes: number, dia: number): string {
  const diaSeguro = Math.min(dia, ultimoDiaDoMes(ano, mes));
  const mesFormatado = String(mes).padStart(2, '0');
  const diaFormatado = String(diaSeguro).padStart(2, '0');
  return `${ano}-${mesFormatado}-${diaFormatado}`;
}

function somarMeses(
  ano: number,
  mes: number,
  quantidade: number
): { ano: number; mes: number } {
  const totalMeses = ano * 12 + (mes - 1) + quantidade;
  return {
    ano: Math.floor(totalMeses / 12),
    mes: (totalMeses % 12) + 1,
  };
}

export function calcularDadosFatura(
  dataCompra: string,
  diaFechamento: number,
  diaVencimento: number,
  numeroParcela: number
): DadosFaturaCalculada {
  const [anoCompra = 0, mesCompra = 1, diaCompra = 1] = dataCompra
    .split('-')
    .map(Number);

  const diaFechamentoReal = Math.min(
    diaFechamento,
    ultimoDiaDoMes(anoCompra, mesCompra)
  );
  const passouDoFechamento = diaCompra >= diaFechamentoReal ? 1 : 0;

  const fechamento = somarMeses(
    anoCompra,
    mesCompra,
    passouDoFechamento + (numeroParcela - 1)
  );

  const vencimento =
    diaVencimento < diaFechamento
      ? somarMeses(fechamento.ano, fechamento.mes, 1)
      : fechamento;

  return {
    ano_faturamento: vencimento.ano,
    mes_faturamento: vencimento.mes,
    data_fechamento: montarDataIso(fechamento.ano, fechamento.mes, diaFechamento),
    data_vencimento: montarDataIso(vencimento.ano, vencimento.mes, diaVencimento),
    mes_competencia: montarDataIso(vencimento.ano, vencimento.mes, 1),
  };
}