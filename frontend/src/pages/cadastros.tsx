import { useState, type SyntheticEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { useAuth } from '../contexts/authContext';

export function Cadastro() {
  const { cadastrar, estaAutenticado } = useAuth();
  const navigate = useNavigate();

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [aceitouPolitica, setAceitouPolitica] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (estaAutenticado) {
    return <Navigate to="/dashboard" replace />;
  }

  async function aoEnviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);
    setEnviando(true);

    try {
      await cadastrar(nome, email, senha, aceitouPolitica);
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      setErro(
        err instanceof Error ? err.message : 'Não foi possível concluir o cadastro'
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <Wallet className="w-6 h-6" />
          </div>
          <label className="flex items-start gap-2.5 text-sm text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              required
              checked={aceitouPolitica}
              onChange={(e) => setAceitouPolitica(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-700 bg-slate-950 accent-emerald-500 cursor-pointer"
            />
            <span>
              Li e aceito a política de privacidade e os termos de uso do
              Wallet++.
            </span>
          </label>
          <h1 className="text-2xl font-bold tracking-tight">Criar conta</h1>
          <p className="text-sm text-slate-400">
            Comece a organizar suas finanças no Wallet++
          </p>
        </div>

        {erro && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">
            {erro}
          </div>
        )}

        <form onSubmit={aoEnviar} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="nome" className="block text-sm font-medium text-slate-300">
              Nome
            </label>
            <input
              id="nome"
              type="text"
              required
              minLength={2}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Seu nome completo"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-slate-300">
              E-mail
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="senha" className="block text-sm font-medium text-slate-300">
              Senha
            </label>
            <input
              id="senha"
              type="password"
              required
              minLength={6}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={enviando}
            className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
          >
            {enviando ? 'Criando conta...' : 'Criar conta'}
          </button>
        </form>

        <p className="text-center text-sm text-slate-400">
          Já tem conta?{' '}
          <Link to="/login" className="text-emerald-400 hover:underline font-medium">
            Fazer login
          </Link>
        </p>
      </div>
    </main>
  );
}