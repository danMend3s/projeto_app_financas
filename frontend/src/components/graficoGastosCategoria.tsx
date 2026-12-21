import { Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatarMoeda } from '../utils/formatadores';

export interface GastoPorCategoria {
  id_categoria: string | null;
  categoria_nome: string;
  categoria_cor_hex: string;
  categoria_icone: string | null;
  quantidade_lancamentos: number;
  total_centavos: number;
  percentual: number;
}

interface GraficoGastosCategoriaProps {
  dados: GastoPorCategoria[];
  totalGastosCentavos: number;
}

export function GraficoGastosCategoria({
  dados,
  totalGastosCentavos,
}: GraficoGastosCategoriaProps) {
  // adapta os dados para o formato que o Recharts espera (com valor numérico e cor "fill")
  const dadosGrafico = dados.map((item) => ({
    nome: item.categoria_nome,
    valor: Number(item.total_centavos),
    fill: item.categoria_cor_hex || '#64748b',
  }));

  return (
    <div className="space-y-5">
      {/* Gráfico de Rosca com o total centralizado */}
      <div className="relative h-56 w-full">
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] uppercase tracking-wider text-slate-400">
            Total
          </span>
          <span className="text-base font-bold text-slate-100">
            {formatarMoeda(totalGastosCentavos)}
          </span>
        </div>

        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={dadosGrafico}
              dataKey="valor"
              nameKey="nome"
              cx="50%"
              cy="50%"
              innerRadius="62%"
              outerRadius="88%"
              paddingAngle={dadosGrafico.length > 1 ? 3 : 0}
              stroke="none"
            />
            <Tooltip
              formatter={(valor) =>
                typeof valor === 'number' || typeof valor === 'string'
                  ? formatarMoeda(valor)
                  : ''
              }
              wrapperStyle={{ zIndex: 20 }}
              contentStyle={{
                backgroundColor: 'var(--color-slate-900)',
                borderColor: 'var(--color-slate-800)',
                borderRadius: '0.75rem',
                fontSize: '0.875rem',
              }}
              itemStyle={{ color: 'var(--color-slate-100)' }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Legenda detalhada com barras proporcionais */}
      <div className="space-y-3">
        {dados.map((categoria) => (
          <div
            key={categoria.id_categoria ?? 'sem-categoria'}
            className="space-y-1.5"
          >
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: categoria.categoria_cor_hex }}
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

            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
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
    </div>
  );
}