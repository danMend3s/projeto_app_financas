import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { requisicaoAPI, TOKEN_STORAGE_KEY } from '../services/api';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  criada_em?: string;
}

interface RespostaLogin {
  token: string;
  usuario: Usuario;
}

interface RespostaMe {
  usuario?: Usuario;
  id?: string;
  nome?: string;
  email?: string;
}

interface AuthContextData {
  usuario: Usuario | null;
  token: string | null;
  estaAutenticado: boolean;
  carregando: boolean;
  entrar: (email: string, senha: string) => Promise<void>;
  cadastrar: (nome: string, email: string, senha: string, aceitouPolitica: boolean) => Promise<void>;
  atualizarSessao: (usuarioAtualizado: Usuario, novoToken?: string) => void;
  sair: () => void;
}

const AuthContext = createContext<AuthContextData | undefined>(undefined);

function extrairUsuario(dados: RespostaMe): Usuario | null {
  if (dados.usuario) {
    return dados.usuario;
  }

  if (dados.id && dados.nome && dados.email) {
    return { id: dados.id, nome: dados.nome, email: dados.email };
  }

  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState<boolean>(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
  );

  useEffect(() => {
    const tokenSalvo = localStorage.getItem(TOKEN_STORAGE_KEY);

    if (!tokenSalvo) {
      setCarregando(false);
      return;
    }

    let ativo = true;

    async function validarSessao() {
      try {
        const dados = await requisicaoAPI<RespostaMe>('/auth/me');
        const usuarioCarregado = extrairUsuario(dados);

        if (!ativo) return;

        if (usuarioCarregado) {
          setUsuario(usuarioCarregado);
        } else {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken(null);
          setUsuario(null);
        }
      } catch {
        if (!ativo) return;
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setToken(null);
        setUsuario(null);
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    validarSessao();

    return () => {
      ativo = false;
    };
  }, []);

  async function entrar(email: string, senha: string) {
    const dados = await requisicaoAPI<RespostaLogin>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha }),
    });

    localStorage.setItem(TOKEN_STORAGE_KEY, dados.token);
    setToken(dados.token);
    setUsuario(dados.usuario);
  }

  async function cadastrar(
    nome: string,
    email: string,
    senha: string,
    aceitouPolitica: boolean
  ) {
    await requisicaoAPI('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        nome,
        email,
        senha,
        aceitou_politica: aceitouPolitica,
      }),
    });

    await entrar(email, senha);
  }

  function atualizarSessao(usuarioAtualizado: Usuario, novoToken?: string) {
    if (novoToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, novoToken);
      setToken(novoToken);
    }

    setUsuario(usuarioAtualizado);
  }

  function sair() {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUsuario(null);
  }

  return (
    <AuthContext.Provider
      value={{
        usuario,
        token,
        estaAutenticado: Boolean(token && usuario),
        carregando,
        entrar,
        cadastrar,
        atualizarSessao,
        sair,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextData {
  const contexto = useContext(AuthContext);

  if (!contexto) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }

  return contexto;
}