export interface CelulaCsv {
  valor: string;
  numerico?: boolean;
}

function escaparCelulaTexto(valor: string): string {
  // evita que planilhas interpretem textos iniciados por =, +, - ou @ como fórmula
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  const precisaAspas = /[;"\n\r]/.test(seguro);

  if (!precisaAspas) return seguro;
  return `"${seguro.replace(/"/g, '""')}"`;
}

export function baixarCsv(
  nomeArquivo: string,
  cabecalhos: string[],
  linhas: CelulaCsv[][]
): void {
  const linhaCabecalho = cabecalhos.map(escaparCelulaTexto).join(';');

  const linhasDados = linhas.map((linha) =>
    linha
      .map((celula) =>
        celula.numerico ? celula.valor : escaparCelulaTexto(celula.valor)
      )
      .join(';')
  );

  // "\uFEFF" (BOM UTF-8) garante que acentos abram corretamente no Excel e no Calc
  const conteudo = `\uFEFF${[linhaCabecalho, ...linhasDados].join('\r\n')}`;
  const blob = new Blob([conteudo], { type: 'text/csv;charset=utf-8;' });
  const urlTemporaria = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = urlTemporaria;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // pequeno atraso antes de liberar a URL para o navegador concluir a leitura do download
  setTimeout(() => {
    URL.revokeObjectURL(urlTemporaria);
  }, 100);
}