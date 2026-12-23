import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export type ModoTema = 'escuro' | 'claro';
export type PaletaTema = 'classico' | 'verde' | 'azul' | 'roxo' | 'rosa';

interface TemaContextData {
  modo: ModoTema;
  paleta: PaletaTema;
  alternarModo: () => void;
  setModo: (novoModo: ModoTema) => void;
  setPaleta: (novaPaleta: PaletaTema) => void;
}

const MODO_STORAGE_KEY = 'wallet_plus_tema_modo';
const PALETA_STORAGE_KEY = 'wallet_plus_tema_paleta';

const paletasValidas: readonly PaletaTema[] = [
  'classico',
  'verde',
  'azul',
  'roxo',
  'rosa',
];

function lerModoInicial(): ModoTema {
  const salvo = localStorage.getItem(MODO_STORAGE_KEY);
  return salvo === 'claro' ? 'claro' : 'escuro';
}

function lerPaletaInicial(): PaletaTema {
  const salva = localStorage.getItem(PALETA_STORAGE_KEY) as PaletaTema | null;
  return salva && paletasValidas.includes(salva) ? salva : 'classico';
}

const TemaContext = createContext<TemaContextData | null>(null);

export function TemaProvider({ children }: { children: ReactNode }) {
  const [modo, setModo] = useState<ModoTema>(lerModoInicial);
  const [paleta, setPaleta] = useState<PaletaTema>(lerPaletaInicial);

  useEffect(() => {
    const raizHtml = document.documentElement;
    raizHtml.dataset.modo = modo;
    raizHtml.dataset.paleta = paleta;

    localStorage.setItem(MODO_STORAGE_KEY, modo);
    localStorage.setItem(PALETA_STORAGE_KEY, paleta);
  }, [modo, paleta]);

  function alternarModo() {
    setModo((modoAtual) => (modoAtual === 'escuro' ? 'claro' : 'escuro'));
  }

  return (
    <TemaContext.Provider
      value={{ modo, paleta, alternarModo, setModo, setPaleta }}
    >
      {children}
    </TemaContext.Provider>
  );
}

export function useTema() {
  const contexto = useContext(TemaContext);

  if (!contexto) {
    throw new Error('useTema deve ser usado dentro de um TemaProvider');
  }

  return contexto;
}