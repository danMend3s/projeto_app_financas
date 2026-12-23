import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  ArrowLeftRight,
  Building2,
  CreditCard,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Sun,
  Tags,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/authContext';
import { useTema, type PaletaTema } from '../contexts/temaContext';


const SIDEBAR_STORAGE_KEY = 'wallet_plus_sidebar_recolhida';

const itensMenu = [
  { para: '/dashboard', rotulo: 'Dashboard', icone: LayoutDashboard },
  { para: '/transacoes', rotulo: 'Extrato', icone: ArrowLeftRight },
  { para: '/faturas', rotulo: 'Faturas', icone: Receipt },
  { para: '/contas', rotulo: 'Contas', icone: Landmark },
  { para: '/cartoes', rotulo: 'Cartões', icone: CreditCard },
  { para: '/categorias', rotulo: 'Categorias', icone: Tags },
  { para: '/instituicoes', rotulo: 'Instituições', icone: Building2 },
];

const opcoesPaleta: Array<{
  id: PaletaTema;
  rotulo: string;
  corClaro: string;
  corEscuro: string;
}> = [
  {
    id: 'classico',
    rotulo: 'Clássico',
    corClaro: '#64748b',
    corEscuro: '#10b981',
  },
  {
    id: 'verde',
    rotulo: 'Verde',
    corClaro: '#34d399',
    corEscuro: '#059669',
  },
  {
    id: 'azul',
    rotulo: 'Azul',
    corClaro: '#60a5fa',
    corEscuro: '#2563eb',
  },
  {
    id: 'roxo',
    rotulo: 'Roxo',
    corClaro: '#a78bfa',
    corEscuro: '#7c3aed',
  },
  {
    id: 'rosa',
    rotulo: 'Rosa',
    corClaro: '#f472b6',
    corEscuro:'#db2777'
  },
];

export function LayoutApp() {
  const { usuario, sair } = useAuth();
  const { modo, paleta, alternarModo, setPaleta } = useTema();

  const [menuAberto, setMenuAberto] = useState(false);
  const [recolhido, setRecolhido] = useState<boolean>(() => {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  });

  useEffect(() => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, String(recolhido));
  }, [recolhido]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex transition-colors duration-200">
      {/* Fundo escuro no mobile quando o menu abre */}
      {menuAberto && (
        <div
          onClick={() => setMenuAberto(false)}
          className="fixed inset-0 bg-black/60 z-20 lg:hidden"
        />
      )}

      {/* Barra lateral */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 bg-slate-900 border-r border-slate-800 flex flex-col transition-all duration-200 lg:static lg:translate-x-0 ${
          recolhido ? 'lg:w-20' : 'lg:w-64'
        } ${menuAberto ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Topo da barra lateral */}
        <div
          className={`h-16 px-4 flex items-center border-b border-slate-800 ${
            recolhido ? 'justify-between lg:justify-center' : 'justify-between'
          }`}
        >
          <div
            className={`flex items-center gap-2.5 overflow-hidden ${
              recolhido ? 'lg:hidden' : ''
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <span className="font-bold tracking-tight text-lg whitespace-nowrap">
              Wallet++
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMenuAberto(false)}
            aria-label="Fechar menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setRecolhido((valorAtual) => !valorAtual)}
            title={
              recolhido ? 'Expandir barra lateral' : 'Minimizar barra lateral'
            }
            aria-label={
              recolhido ? 'Expandir barra lateral' : 'Minimizar barra lateral'
            }
            className="hidden lg:flex items-center justify-center p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer shrink-0"
          >
            {recolhido ? (
              <PanelLeftOpen className="w-5 h-5" />
            ) : (
              <PanelLeftClose className="w-5 h-5" />
            )}
          </button>
        </div>

        {/* Links de navegação */}
        <nav className="flex-1 p-3 space-y-1">
          {itensMenu.map((item) => {
            const Icone = item.icone;

            return (
              <NavLink
                key={item.para}
                to={item.para}
                onClick={() => setMenuAberto(false)}
                title={recolhido ? item.rotulo : undefined}
                aria-label={item.rotulo}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                    recolhido ? 'lg:justify-center lg:px-0' : ''
                  } ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                  }`
                }
              >
                <Icone className="w-4 h-4 shrink-0" />
                <span
                  className={`whitespace-nowrap ${recolhido ? 'lg:hidden' : ''}`}
                >
                  {item.rotulo}
                </span>
              </NavLink>
            );
          })}
        </nav>

        {/* Controles de Aparência (Modo Claro/Escuro + Paleta de cores) */}
        <div className="px-3 py-3 border-t border-slate-800 space-y-3">
          <button
            type="button"
            onClick={alternarModo}
            title={
              modo === 'escuro'
                ? 'Mudar para modo claro'
                : 'Mudar para modo escuro'
            }
            aria-label={
              modo === 'escuro'
                ? 'Mudar para modo claro'
                : 'Mudar para modo escuro'
            }
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-200 transition cursor-pointer ${
              recolhido ? 'lg:justify-center lg:px-0' : 'justify-between'
            }`}
          >
            <span className="flex items-center gap-2">
              {modo === 'escuro' ? (
                <Sun className="w-4 h-4 text-amber-300 shrink-0" />
              ) : (
                <Moon className="w-4 h-4 text-sky-400 shrink-0" />
              )}
              <span className={recolhido ? 'lg:hidden' : ''}>
                {modo === 'escuro' ? 'Modo claro' : 'Modo escuro'}
              </span>
            </span>
          </button>

          <div className={`space-y-1.5 px-1 ${recolhido ? 'lg:hidden' : ''}`}>
            <span className="block text-[11px] font-medium text-slate-400">
              Cor do tema
            </span>
            <div className="grid grid-cols-4 gap-2">
              {opcoesPaleta.map((opcao) => {
                const selecionada = paleta === opcao.id;
                const corBolinha =
                  modo === 'claro' ? opcao.corClaro : opcao.corEscuro;

                return (
                  <button
                    key={opcao.id}
                    type="button"
                    onClick={() => setPaleta(opcao.id)}
                    title={opcao.rotulo}
                    aria-label={`Tema ${opcao.rotulo}`}
                    className={`h-8 rounded-lg border flex items-center justify-center transition cursor-pointer ${
                      selecionada
                        ? 'border-emerald-500 bg-emerald-500/15'
                        : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: corBolinha }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Rodapé com usuário e botão Sair */}
        <div className="p-3 border-t border-slate-800 space-y-3">
          <NavLink
            to="/perfil"
            onClick={() => setMenuAberto(false)}
            title={recolhido ? 'Meu Perfil' : 'Abrir configurações do perfil'}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-2 py-2 rounded-lg transition ${
                recolhido ? 'lg:justify-center lg:px-0' : ''
              } ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'hover:bg-slate-800/70'
              }`
            }
          >
            <div className="w-8 h-8 rounded-lg bg-slate-800 text-slate-200 flex items-center justify-center shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div className={`min-w-0 ${recolhido ? 'lg:hidden' : ''}`}>
              <p className="text-sm font-medium text-slate-200 truncate">
                {usuario?.nome}
              </p>
              <p className="text-xs text-slate-400 truncate">
                {usuario?.email}
              </p>
            </div>
          </NavLink>

          <button
            type="button"
            onClick={sair}
            title={recolhido ? 'Sair da conta' : undefined}
            aria-label="Sair da conta"
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium py-2 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className={recolhido ? 'lg:hidden' : ''}>Sair</span>
          </button>
        </div>
      </aside>

      {/* Área principal */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 border-b border-slate-800 bg-slate-900/60 flex items-center gap-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMenuAberto(true)}
            aria-label="Abrir menu"
            className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold tracking-tight">Wallet++</span>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}