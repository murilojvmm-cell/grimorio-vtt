import React, { useState } from 'react';
import { Dices, Shield, User, Lock, UserPlus, LogIn } from 'lucide-react';
import { authApi, type UsuarioDTO } from '../service/api';

interface TelaAuthProps {
  onAutenticado: (usuario: UsuarioDTO) => void;
}

export function TelaAuth({ onAutenticado }: TelaAuthProps) {
  const [modoCadastro, setModoCadastro] = useState(false);
  const [nome, setNome] = useState('');
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [papel, setPapel] = useState<'JOGADOR' | 'MESTRE'>('JOGADOR');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    setCarregando(true);

    try {
      const usuario = modoCadastro
        ? await authApi.cadastrar({ nome, login, senha, papel })
        : await authApi.login({ login, senha, papel });

      localStorage.setItem('grimorio_usuario', JSON.stringify(usuario));
      onAutenticado(usuario);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Falha na autenticação');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-100 flex items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md bg-zinc-950 border border-red-950/70 rounded-2xl p-6 space-y-5 shadow-2xl shadow-red-950/20">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="p-3 rounded-xl bg-red-950/50 border border-red-800/50">
            <Dices className="text-red-500 w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black uppercase tracking-wider">
            Grimório <span className="text-red-600">VTT</span>
          </h1>
          <p className="text-xs text-zinc-400">
            {modoCadastro
              ? 'Crie sua conta para salvar fichas e campanhas'
              : 'Entre com seu login e senha para acessar a mesa'}
          </p>
        </div>

        <div className="grid grid-cols-2 bg-black p-1 rounded-xl border border-zinc-900 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setModoCadastro(false);
              setErro('');
            }}
            className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
              !modoCadastro ? 'bg-red-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" /> Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              setModoCadastro(true);
              setErro('');
            }}
            className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
              modoCadastro ? 'bg-red-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" /> Cadastrar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {modoCadastro && (
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase text-zinc-400">
                Nome / Apelido na Mesa
              </label>
              <input
                required
                placeholder="Ex: Murilo ou Investigador"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-600"
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase text-zinc-400">Login</label>
            <input
              required
              placeholder="Seu usuário de acesso"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase text-zinc-400 flex items-center gap-1">
              <Lock className="w-3 h-3 text-red-500" /> Senha
            </label>
            <input
              required
              type="password"
              placeholder="••••••••"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="text-[11px] font-bold uppercase text-zinc-400">
              Entrar como:
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPapel('JOGADOR')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  papel === 'JOGADOR'
                    ? 'bg-red-950/50 border-red-600 text-white'
                    : 'bg-black border-zinc-800 text-zinc-400'
                }`}
              >
                <User className="w-4 h-4 text-red-500" /> Jogador
              </button>
              <button
                type="button"
                onClick={() => setPapel('MESTRE')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  papel === 'MESTRE'
                    ? 'bg-red-700 border-red-500 text-white'
                    : 'bg-black border-zinc-800 text-zinc-400'
                }`}
              >
                <Shield className="w-4 h-4" /> Mestre
              </button>
            </div>
          </div>

          {erro && (
            <div className="bg-red-950/60 border border-red-800 text-red-300 text-xs px-3 py-2 rounded-lg">
              {erro}
            </div>
          )}

          <button
            type="submit"
            disabled={carregando}
            className="w-full bg-red-700 hover:bg-red-600 disabled:opacity-50 text-white font-black uppercase tracking-wider py-2.5 rounded-xl text-xs transition mt-2"
          >
            {carregando
              ? 'Conectando...'
              : modoCadastro
              ? 'Criar Conta e Entrar'
              : 'Entrar no Grimório'}
          </button>
        </form>
      </div>
    </div>
  );
}