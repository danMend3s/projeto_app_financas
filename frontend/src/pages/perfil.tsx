import { useEffect, useState, type SyntheticEvent } from 'react';
import {
  AlertTriangle,
  KeyRound,
  Save,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAuth, type Usuario } from '../contexts/authContext';
import { requisicaoAPI } from '../services/api';
import { formatarData } from '../utils/formatadores';

interface RespostaAtualizarPerfil {
  mensagem: string;
  token: string;
  usuario: Usuario;
}

export function Perfil() {
  const { usuario, atualizarSessao, sair } = useAuth();

  // Estados do card: Dados da conta
  const [nome, setNome] = useState(usuario?.nome ?? '');
  const [email, setEmail] = useState(usuario?.email ?? '');
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [erroPerfil, setErroPerfil] = useState<string | null>(null);
  const [sucessoPerfil, setSucessoPerfil] = useState<string | null>(null);

  // Estados do card: Alterar senha
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');
  const [salvandoSenha, setSalvandoSenha] = useState(false);
  const [erroSenha, setErroSenha] = useState<string | null>(null);
  const [sucessoSenha, setSucessoSenha] = useState<string | null>(null);

  // Estados da Zona de perigo (Excluir conta)
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [textoConfirmacao, setTextoConfirmacao] = useState('');
  const [excluindoConta, setExcluindoConta] = useState(false);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);

  // Sincroniza os campos caso o usuário termine de carregar do /auth/me
  useEffect(() => {
    if (usuario) {
      setNome(usuario.nome);
      setEmail(usuario.email);
    }
  }, [usuario]);

  async function aoSalvarPerfil(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErroPerfil(null);
    setSucessoPerfil(null);
    setSalvandoPerfil(true);

    try {
      const resposta = await requisicaoAPI<RespostaAtualizarPerfil>(
        '/usuarios/me',
        {
          method: 'PATCH',
          body: JSON.stringify({
            nome: nome.trim(),
            email: email.trim(),
          }),
        }
      );

      atualizarSessao(resposta.usuario, resposta.token);
      setSucessoPerfil(resposta.mensagem);
    } catch (err: unknown) {
      setErroPerfil(
        err instanceof Error
          ? err.message
          : 'Não foi possível atualizar seus dados'
      );
    } finally {
      setSalvandoPerfil(false);
    }
  }

  async function aoAlterarSenha(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErroSenha(null);
    setSucessoSenha(null);

    if (novaSenha.length < 6) {
      setErroSenha('A nova senha precisa ter no mínimo 6 caracteres');
      return;
    }

    if (novaSenha !== confirmarNovaSenha) {
      setErroSenha('A confirmação da nova senha não confere');
      return;
    }

    if (novaSenha === senhaAtual) {
      setErroSenha('A nova senha precisa ser diferente da senha atual');
      return;
    }

    setSalvandoSenha(true);

    try {
      const resposta = await requisicaoAPI<{ mensagem: string }>(
        '/usuarios/me/senha',
        {
          method: 'PATCH',
          body: JSON.stringify({
            senha_atual: senhaAtual,
            nova_senha: novaSenha,
          }),
        }
      );

      setSenhaAtual('');
      setNovaSenha('');
      setConfirmarNovaSenha('');
      setSucessoSenha(resposta.mensagem);
    } catch (err: unknown) {
      setErroSenha(
        err instanceof Error ? err.message : 'Não foi possível alterar a senha'
      );
    } finally {
      setSalvandoSenha(false);
    }
  }

  async function aoExcluirConta() {
    if (textoConfirmacao.trim().toUpperCase() !== 'EXCLUIR') {
      setErroExclusao('Digite EXCLUIR para confirmar a remoção da conta');
      return;
    }

    setErroExclusao(null);
    setExcluindoConta(true);

    try {
      await requisicaoAPI('/usuarios/me', {
        method: 'DELETE',
      });

      sair();
    } catch (err: unknown) {
      setErroExclusao(
        err instanceof Error ? err.message : 'Não foi possível excluir a conta'
      );
      setExcluindoConta(false);
    }
  }

  const inicialUsuario = (usuario?.nome?.trim().charAt(0) || 'U').toUpperCase();

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center text-lg font-bold shrink-0">
          {inicialUsuario}
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Meu Perfil</h1>
          <p className="text-sm text-slate-400">
            Gerencie seus dados de acesso e a segurança da sua conta
            {usuario?.criada_em
              ? ` • Conta criada em ${formatarData(usuario.criada_em)}`
              : ''}
          </p>
        </div>
      </div>

      {/* Dois cards lado a lado: Dados da conta + Alterar senha */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Card 1: Dados pessoais */}
        <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5 text-emerald-400" />
            <h2 className="font-semibold text-base">Dados da conta</h2>
          </div>

          {erroPerfil && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-sm text-red-300 flex items-center justify-between gap-3">
              <span>{erroPerfil}</span>
              <button
                type="button"
                onClick={() => setErroPerfil(null)}
                className="text-red-300/80 hover:text-red-100 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {sucessoPerfil && (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-sm text-emerald-300 flex items-center justify-between gap-3">
              <span>{sucessoPerfil}</span>
              <button
                type="button"
                onClick={() => setSucessoPerfil(null)}
                className="text-emerald-300/80 hover:text-emerald-100 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <form onSubmit={aoSalvarPerfil} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="perfil-nome"
                className="block text-sm font-medium text-slate-300"
              >
                Nome
              </label>
              <input
                id="perfil-nome"
                type="text"
                required
                minLength={2}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="perfil-email"
                className="block text-sm font-medium text-slate-300"
              >
                E-mail
              </label>
              <input
                id="perfil-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={salvandoPerfil}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {salvandoPerfil ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </form>
        </section>

        {/* Card 2: Alterar senha */}
        <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h2 className="font-semibold text-base">Segurança e senha</h2>
          </div>

          {erroSenha && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-sm text-red-300 flex items-center justify-between gap-3">
              <span>{erroSenha}</span>
              <button
                type="button"
                onClick={() => setErroSenha(null)}
                className="text-red-300/80 hover:text-red-100 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {sucessoSenha && (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-sm text-emerald-300 flex items-center justify-between gap-3">
              <span>{sucessoSenha}</span>
              <button
                type="button"
                onClick={() => setSucessoSenha(null)}
                className="text-emerald-300/80 hover:text-emerald-100 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <form onSubmit={aoAlterarSenha} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="senha-atual"
                className="block text-sm font-medium text-slate-300"
              >
                Senha atual
              </label>
              <input
                id="senha-atual"
                type="password"
                required
                autoComplete="current-password"
                value={senhaAtual}
                onChange={(e) => setSenhaAtual(e.target.value)}
                placeholder="Digite sua senha atual"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="nova-senha"
                className="block text-sm font-medium text-slate-300"
              >
                Nova senha
              </label>
              <input
                id="nova-senha"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
                placeholder="Mínimo de 6 caracteres"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="confirmar-nova-senha"
                className="block text-sm font-medium text-slate-300"
              >
                Confirmar nova senha
              </label>
              <input
                id="confirmar-nova-senha"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmarNovaSenha}
                onChange={(e) => setConfirmarNovaSenha(e.target.value)}
                placeholder="Repita a nova senha"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={salvandoSenha}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {salvandoSenha ? 'Atualizando...' : 'Alterar senha'}
            </button>
          </form>
        </section>
      </div>

      {/* Card 3: Zona de perigo (aproveita a rota DELETE /usuarios/me já pronta) */}
      <section className="rounded-2xl bg-slate-900 border border-red-500/30 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-semibold text-base text-rose-400">
              Zona de perigo
            </h2>
            <p className="text-sm text-slate-400">
              Excluir sua conta apaga permanentemente todas as instituições,
              categorias, contas, cartões, transações e faturas vinculadas. Essa
              ação não pode ser desfeita.
            </p>
          </div>
        </div>

        {erroExclusao && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-sm text-red-300 flex items-center justify-between gap-3">
            <span>{erroExclusao}</span>
            <button
              type="button"
              onClick={() => setErroExclusao(null)}
              className="text-red-300/80 hover:text-red-100 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {!confirmandoExclusao ? (
          <button
            type="button"
            onClick={() => setConfirmandoExclusao(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-rose-400 px-4 py-2 text-sm font-medium transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Quero excluir minha conta
          </button>
        ) : (
          <div className="rounded-xl bg-slate-950 border border-red-500/30 p-4 space-y-3">
            <p className="text-xs text-slate-300">
              Para confirmar, digite{' '}
              <span className="font-bold text-rose-400">EXCLUIR</span> abaixo:
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={textoConfirmacao}
                onChange={(e) => setTextoConfirmacao(e.target.value)}
                placeholder="Digite EXCLUIR"
                className="flex-1 rounded-lg bg-slate-900 border border-slate-800 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-rose-400"
              />
              <button
                type="button"
                onClick={aoExcluirConta}
                disabled={excluindoConta}
                className="rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-semibold px-4 py-2 text-sm transition cursor-pointer"
              >
                {excluindoConta ? 'Excluindo...' : 'Confirmar exclusão'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmandoExclusao(false);
                  setTextoConfirmacao('');
                  setErroExclusao(null);
                }}
                className="rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium px-4 py-2 text-sm transition cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}