import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatarMoeda } from '../utils/formatadores';

export interface EvolucaoMensal {
  mes: string;
  total_rendas_centavos: number;
  total_gastos_centavos: number;
  balanco_centavos: number;
}

interface GraficoEvolucaoMensalProps {
  dados: EvolucaoMensal[];
}

const nomesMeses = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function formatarRotuloMes(mesIso: string): string {
  const [ano, mes] = mesIso.split('-');
  const nome = nomesMeses[Number(mes) - 1];
  if (!ano || !nome) return mesIso;
  return `${nome}/${ano.slice(2)}`;
}

function formatarEixoY(valorCentavos: number): string {
  const reais = valorCentavos / 100;
  if (reais >= 1000) {
    return `R$ ${(reais / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return `R$ ${reais.toFixed(0)}`;
}

export function GraficoEvolucaoMensal({ dados }: GraficoEvolucaoMensalProps) {
  const temMovimentacao = dados.some(
    (item) => item.total_rendas_centavos > 0 || item.total_gastos_centavos > 0
  );

  if (!temMovimentacao) {
    return (
      <p className="text-sm text-slate-400 py-10 text-center">
        Nenhuma renda ou gasto registrado nos últimos 6 meses.
      </p>
    );
  }

  const dadosGrafico = dados.map((item) => ({
    rotulo: formatarRotuloMes(item.mes),
    rendas: item.total_rendas_centavos,
    gastos: item.total_gastos_centavos,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={dadosGrafico}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="var(--color-slate-800)"
          />
          <XAxis
            dataKey="rotulo"
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--color-slate-400)', fontSize: 12 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={68}
            tickFormatter={formatarEixoY}
            tick={{ fill: 'var(--color-slate-400)', fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: 'var(--color-slate-800)', opacity: 0.35 }}
            formatter={(valor) =>
              typeof valor === 'number' || typeof valor === 'string'
                ? formatarMoeda(valor)
                : ''
            }
            contentStyle={{
              backgroundColor: 'var(--color-slate-900)',
              borderColor: 'var(--color-slate-800)',
              borderRadius: '0.75rem',
              fontSize: '0.875rem',
            }}
            labelStyle={{
              color: 'var(--color-slate-100)',
              fontWeight: 600,
              marginBottom: '4px',
            }}
          />
          <Legend
            wrapperStyle={{
              fontSize: '0.75rem',
              paddingTop: '8px',
            }}
          />
          <Bar
            dataKey="rendas"
            name="Rendas"
            fill="#10b981"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
          <Bar
            dataKey="gastos"
            name="Gastos"
            fill="#f43f5e"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}