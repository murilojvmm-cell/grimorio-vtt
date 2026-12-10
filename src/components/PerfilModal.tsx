import React, { useState } from 'react';
import { authApi, type UsuarioDTO } from '../service/api';

interface PerfilModalProps {
  usuario: UsuarioDTO;
  onAtualizar: (novoUsuario: UsuarioDTO) => void;
  onFechar: () => void;
}

export function PerfilModal({ usuario, onAtualizar, onFechar }: PerfilModalProps) {
  const [nome, setNome] = useState(usuario.nome);
  const [senha, setSenha] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(usuario.avatarUrl || '');
  const [perguntaSecreta, setPerguntaSecreta] = useState(
    usuario.perguntaSecreta || 'Qual o nome do seu primeiro personagem?'
  );
  const [respostaSecreta, setRespostaSecreta] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');

  const handleImagemUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setMensagem('');
    setErro('');
    try {
      const atualizado = await authApi.atualizarPerfil(usuario.id, {
        nome,
        senha: senha.trim() ? senha : undefined,
        avatarUrl,
        perguntaSecreta: perguntaSecreta.trim() ? perguntaSecreta : undefined,
        respostaSecreta: respostaSecreta.trim() ? respostaSecreta : undefined,
      });
      localStorage.setItem('grimorio_usuario', JSON.stringify(atualizado));
      onAtualizar(atualizado);
      setSenha('');
      setRespostaSecreta('');
      setMensagem('Perfil atualizado com sucesso!');
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : 'Erro ao salvar perfil.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-zinc-100 shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-zinc-800 pb-3">
          <div>
            <h2 className="text-lg font-bold text-white">Perfil de Usuário</h2>
            <p className="text-xs text-zinc-400">White Dark Place • {usuario.papel}</p>
          </div>
          <button
            onClick={onFechar}
            className="rounded-lg px-2.5 py-1 text-zinc-400 hover:bg-zinc-900 hover:text-white"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSalvar} className="space-y-4">
          <div className="flex flex-col items-center gap-3">
            <img
              src={
                avatarUrl ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(nome || 'WDP')}&background=dc2626&color=fff`
              }
              alt="Foto de perfil"
              className="h-24 w-24 rounded-full border-2 border-red-600 object-cover shadow-lg"
            />
            <div className="flex gap-2">
              <label className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-red-500 hover:bg-zinc-800">
                Anexar Imagem
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImagemUpload}
                  className="hidden"
                />
              </label>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-400 hover:text-red-400"
                >
                  Remover
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Nome / Apelido na Mesa
            </label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-white focus:border-red-600 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Nova Senha (opcional)
            </label>
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Deixe vazio para manter a atual"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-white focus:border-red-600 focus:outline-none"
            />
          </div>

          <div className="space-y-3 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Recuperação de Senha (Pergunta Secreta)
            </span>
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Pergunta Secreta</label>
              <input
                type="text"
                value={perguntaSecreta}
                onChange={(e) => setPerguntaSecreta(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-red-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">
                Nova Resposta Secreta (deixe vazio para manter)
              </label>
              <input
                type="text"
                value={respostaSecreta}
                onChange={(e) => setRespostaSecreta(e.target.value)}
                placeholder="Digite para definir ou alterar"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-red-600 focus:outline-none"
              />
            </div>
          </div>

          {erro && (
            <p className="rounded-lg border border-red-900/50 bg-red-950/40 p-2.5 text-center text-xs text-red-400">
              {erro}
            </p>
          )}
          {mensagem && (
            <p className="rounded-lg border border-emerald-900/50 bg-emerald-950/40 p-2.5 text-center text-xs text-emerald-400">
              {mensagem}
            </p>
          )}

          <button
            type="submit"
            disabled={salvando}
            className="w-full rounded-xl bg-red-600 py-3 text-sm font-bold uppercase tracking-wider text-white transition hover:bg-red-700 disabled:opacity-50"
          >
            {salvando ? 'Salvando...' : 'Salvar Alterações'}
          </button>
        </form>
      </div>
    </div>
  );
}