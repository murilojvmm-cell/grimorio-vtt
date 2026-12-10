const BASE_URL = import.meta.env.VITE_API_URL || 'https://grimorio-api-2.onrender.com';
const API_URL = `${BASE_URL}/api/mesas`;
const AUTH_URL = `${BASE_URL}/api/auth`;

export interface UsuarioDTO {
  id: number;
  nome: string;
  login: string;
  papel: 'JOGADOR' | 'MESTRE';
  avatarUrl?: string;
  perguntaSecreta?: string;
}

export interface CampanhaDTO {
  id: number;
  titulo: string;
  sistemaBase: 'SOMA_2D6' | 'MAIOR_D20';
  mestreNome: string;
  codigoConvite: string;
}

export interface PersonagemDTO {
  id?: number;
  nome: string;
  jogadorNome: string;
  classeOuArquetipo?: string;
  pvAtual: number;
  pvMax: number;
  peAtual?: number;
  peMax?: number;
  sanAtual?: number;
  sanMax?: number;
  atributosJson: string;
  periciasJson: string;
  inventarioJson?: string;
  anotacoes?: string;
}

export interface RolagemDTO {
  id?: number;
  autor: string;
  descricao: string;
  resultado: string;
  criadoEm?: string;
}

export const authApi = {
  async cadastrar(dados: {
    nome: string;
    login: string;
    senha: string;
    papel: 'JOGADOR' | 'MESTRE';
    perguntaSecreta?: string;
    respostaSecreta?: string;
  }): Promise<UsuarioDTO> {
    const res = await fetch(`${AUTH_URL}/cadastrar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.erro || 'Erro ao cadastrar');
    return data;
  },

  async login(dados: {
    login: string;
    senha: string;
    papel?: 'JOGADOR' | 'MESTRE';
  }): Promise<UsuarioDTO> {
    const res = await fetch(`${AUTH_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.erro || 'Login ou senha inválidos');
    return data;
  },

  async atualizarPerfil(
    id: number,
    dados: {
      nome?: string;
      senha?: string;
      avatarUrl?: string;
      perguntaSecreta?: string;
      respostaSecreta?: string;
    }
  ): Promise<UsuarioDTO> {
    const res = await fetch(`${AUTH_URL}/perfil/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.erro || 'Erro ao atualizar perfil');
    return data;
  },

  async buscarPergunta(login: string): Promise<{ perguntaSecreta: string }> {
    const res = await fetch(`${AUTH_URL}/pergunta/${encodeURIComponent(login.trim().toLowerCase())}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.erro || 'Login não encontrado');
    return data;
  },

  async redefinirSenha(dados: {
    login: string;
    respostaSecreta: string;
    novaSenha: string;
  }): Promise<{ mensagem: string }> {
    const res = await fetch(`${AUTH_URL}/redefinir-senha`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.erro || 'Erro ao redefinir senha');
    return data;
  }
};

export const mesaApi = {
  async criarCampanha(dados: {
    titulo: string;
    sistemaBase: 'SOMA_2D6' | 'MAIOR_D20';
    mestreNome: string;
  }): Promise<CampanhaDTO> {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    if (!res.ok) throw new Error('Erro ao criar campanha');
    return res.json();
  },

  async entrarPorCodigo(codigo: string): Promise<CampanhaDTO> {
    const res = await fetch(`${API_URL}/codigo/${codigo.trim().toUpperCase()}`);
    if (!res.ok) throw new Error('Campanha não encontrada');
    return res.json();
  },

  async buscarEstado(campanhaId: number) {
    const res = await fetch(`${API_URL}/${campanhaId}/estado`);
    if (!res.ok) throw new Error('Erro ao sincronizar mesa');
    return res.json();
  },

  async salvarPersonagem(campanhaId: number, payload: unknown) {
    const res = await fetch(`${API_URL}/${campanhaId}/personagens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('Erro ao salvar ficha');
    return res.json();
  },

  async deletarPersonagem(id: number) {
    await fetch(`${API_URL}/personagens/${id}`, { method: 'DELETE' });
  },

  async salvarPista(campanhaId: number, payload: unknown) {
    const res = await fetch(`${API_URL}/${campanhaId}/pistas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async revelarPista(id: number) {
    const res = await fetch(`${API_URL}/pistas/${id}/revelar`, { method: 'PATCH' });
    return res.json();
  },

  async deletarPista(id: number) {
    await fetch(`${API_URL}/pistas/${id}`, { method: 'DELETE' });
  },

  async salvarItemCompendio(campanhaId: number, payload: unknown) {
    const res = await fetch(`${API_URL}/${campanhaId}/compendio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async registrarRolagem(campanhaId: number, payload: unknown) {
    const res = await fetch(`${API_URL}/${campanhaId}/rolagens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return res.json();
  }
};