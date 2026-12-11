import React, { useEffect, useRef, useState } from 'react';
import {
  authApi,
  mesaApi,
  type CampanhaDTO,
  type PersonagemDTO,
  type RolagemDTO,
  type UsuarioDTO,
} from './service/api';
import { PerfilModal } from './components/PerfilModal';

const API_BASE_URL =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_URL ||
  'https://grimorio-api-2.onrender.com/api';

type ChaveAtributoD20 = 'FOR' | 'VIG' | 'AGI' | 'INT' | 'DOM';
type ChaveAtributo2D6 = 'Corpo' | 'Intelecto' | 'Instinto' | 'Presenca' | 'Vontade';

interface AtributosFichaD20 {
  FOR: number;
  VIG: number;
  AGI: number;
  INT: number;
  DOM: number;
}

interface AtributosFicha2D6 {
  Corpo: number;
  Intelecto: number;
  Instinto: number;
  Presenca: number;
  Vontade: number;
}

interface RegrasCampanha {
  ativo: boolean;
  totalPontosAtributos: number;
  maxPorAtributo: number;
  totalPontosPericias: number;
  maxPorPericia: number;
}

const REGRAS_PADRAO_D20: RegrasCampanha = {
  ativo: true,
  totalPontosAtributos: 4,
  maxPorAtributo: 4,
  totalPontosPericias: 27,
  maxPorPericia: 5,
};

const REGRAS_PADRAO_2D6: RegrasCampanha = {
  ativo: true,
  totalPontosAtributos: 4,
  maxPorAtributo: 3,
  totalPontosPericias: 12,
  maxPorPericia: 3,
};

const LABELS_ATRIBUTOS_2D6: Record<ChaveAtributo2D6, string> = {
  Corpo: 'Corpo',
  Intelecto: 'Intelecto',
  Instinto: 'Instinto',
  Presenca: 'Presença',
  Vontade: 'Vontade',
};

const PERICIAS_2D6: string[] = [
  'Combate',
  'Esquiva / Defesa',
  'Investigação',
  'Medicina',
  'Furtividade',
  'Tecnologia',
  'Percepção',
  'Ocultismo / Paranormal',
  'Persuasão / Intimidação',
  'Vontade / Resistência',
];

interface GrupoPericiasD20 {
  atributo: ChaveAtributoD20;
  titulo: string;
  cor: string;
  itens: string[];
}

const GRUPOS_PERICIAS_D20: GrupoPericiasD20[] = [
  {
    atributo: 'DOM',
    titulo: 'DOMÍNIO',
    cor: 'text-amber-300',
    itens: [
      'Observar',
      'Ouvir',
      'Ocultismo',
      'Intuição',
      'Intimidação',
      'Charme',
      'Lábia',
      'Enganação',
      'Diplomacia',
      'Vontade',
      'Percepção',
      'Religião',
      'Acalmar',
      'Disfarce',
      'Adestramento',
      'Detectar aura',
      'Identificar criatura',
      'Identificar magia',
    ],
  },
  {
    atributo: 'FOR',
    titulo: 'FORÇA',
    cor: 'text-amber-400',
    itens: ['Luta', 'Atletismo', 'Agarrar', 'Desarmar'],
  },
  {
    atributo: 'VIG',
    titulo: 'VIGOR',
    cor: 'text-emerald-400',
    itens: ['Fortitude', 'Sanidade'],
  },
  {
    atributo: 'INT',
    titulo: 'INTELECTO',
    cor: 'text-sky-400',
    itens: [
      'Tática',
      'Analisar terreno',
      'Outra língua',
      'Tecnologia',
      'Hacker',
      'Localizar',
      'Atualidade (História)',
      'Operar dispositivos (amaldiçoados)',
      'Profissão',
      'Orientar',
      'Sobrevivência',
      'Cozinhar',
      'Acampar',
      'Medicina',
      'Primeiros socorros',
      'Investigação',
    ],
  },
  {
    atributo: 'AGI',
    titulo: 'AGILIDADE',
    cor: 'text-yellow-300',
    itens: [
      'Pilotagem',
      'Pontaria',
      'Arremessar',
      'Reflexo',
      'Esconder',
      'Furtividade',
      'Seguir',
      'Iniciativa',
      'Crime',
      'Arrombar',
      'Artes',
      'Nadar',
      'Cavalgar',
    ],
  },
];

function criarMapaPericiasD20(): Record<string, number> {
  const mapa: Record<string, number> = {};
  for (const grupo of GRUPOS_PERICIAS_D20) {
    for (const nome of grupo.itens) {
      mapa[nome] = 0;
    }
  }
  return mapa;
}

function criarMapaPericias2D6(): Record<string, number> {
  const mapa: Record<string, number> = {};
  for (const nome of PERICIAS_2D6) {
    mapa[nome] = 0;
  }
  return mapa;
}

function obterAtributoDaPericiaD20(nomePericia: string): ChaveAtributoD20 {
  for (const grupo of GRUPOS_PERICIAS_D20) {
    if (grupo.itens.includes(nomePericia)) {
      return grupo.atributo;
    }
  }
  return 'AGI';
}

interface ItemEquipamento {
  nome: string;
  detalhes: string;
}

interface AtaqueNpc {
  nome: string;
  formulaAcerto: string;
  dano: string;
}

interface ItemMural {
  id?: number;
  titulo: string;
  descricao: string;
}

interface DadosFichaCompleta {
  fotoUrl?: string;
  jogadorNome: string;
  classeOuArquetipo: string;
  trilha?: string;
  genese?: string;
  modificacoes?: string;
  nivel?: string;
  sanAtual: number;
  sanMax: number;
  atributos: AtributosFichaD20;
  atributos2d6?: AtributosFicha2D6;
  pericias: Record<string, number>;
  proficiencias?: string;
  habilidades?: string;
  passiva?: string;
  poderes?: string;
  magias2d6?: string;
  equipamentos: ItemEquipamento[];
  anotacoes: string;
  ataquesNpc?: AtaqueNpc[];
  defesaNpc?: number;
}

function calcularPontosAtributosUsados(
  ehSistemaD20: boolean,
  atributos: AtributosFichaD20,
  atributos2d6?: AtributosFicha2D6
): number {
  if (ehSistemaD20) {
    // Em D20 cada atributo começa em 1; pontos distribuídos = soma de (valor - 1)
    return (
      (Number(atributos.FOR) - 1) +
      (Number(atributos.VIG) - 1) +
      (Number(atributos.AGI) - 1) +
      (Number(atributos.INT) - 1) +
      (Number(atributos.DOM) - 1)
    );
  }
  const a2 = atributos2d6 || { Corpo: 0, Intelecto: 0, Instinto: 0, Presenca: 0, Vontade: 0 };
  return (
    Number(a2.Corpo) +
    Number(a2.Intelecto) +
    Number(a2.Instinto) +
    Number(a2.Presenca) +
    Number(a2.Vontade)
  );
}

function calcularPontosPericiasUsados(
  ehSistemaD20: boolean,
  pericias: Record<string, number>
): number {
  if (ehSistemaD20) {
    let soma = 0;
    for (const grupo of GRUPOS_PERICIAS_D20) {
      for (const nome of grupo.itens) {
        soma += Math.max(0, Number(pericias[nome] ?? 0));
      }
    }
    return soma;
  }
  let soma = 0;
  for (const nome of PERICIAS_2D6) {
    soma += Math.max(0, Number(pericias[nome] ?? 0));
  }
  return soma;
}

function redimensionarImagemParaBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxTamanho = 240;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxTamanho) {
            height = Math.round((height * maxTamanho) / width);
            width = maxTamanho;
          }
        } else if (height > maxTamanho) {
          width = Math.round((width * maxTamanho) / height);
          height = maxTamanho;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('Não foi possível processar a imagem.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Erro ao ler arquivo.'));
    reader.readAsDataURL(file);
  });
}

function normalizarRolagem(raw: Record<string, unknown>): RolagemDTO {
  const autor = String(raw.personagem ?? raw.autor ?? raw.donoNome ?? 'Jogador');
  const descricao = String(raw.rotulo ?? raw.descricao ?? 'Rolagem de Dado');

  let resultado = '';
  if (raw.resultado) {
    resultado = String(raw.resultado);
  } else if (raw.dadosRolados !== undefined || raw.total !== undefined) {
    const dados = raw.dadosRolados ? String(raw.dadosRolados) : '';
    const formula = raw.formula ? `(${raw.formula}) ` : '';
    const total = raw.total !== undefined ? `= ${raw.total}` : '';
    const faixa = raw.faixa2d6 ? ` [${raw.faixa2d6}]` : '';
    resultado = `${formula}${dados} ${total}${faixa}`.trim();
  }

  return {
    id: typeof raw.id === 'number' ? raw.id : undefined,
    autor,
    descricao,
    resultado,
  };
}

function normalizarItemMural(raw: Record<string, unknown>): ItemMural {
  return {
    id: typeof raw.id === 'number' ? raw.id : undefined,
    titulo: String(raw.titulo ?? raw.nome ?? 'Sem título'),
    descricao: String(raw.descricao ?? raw.conteudo ?? raw.texto ?? ''),
  };
}

function extrairDadosFicha(p: PersonagemDTO & Record<string, unknown>): DadosFichaCompleta {
  let extras: Record<string, unknown> = {};
  if (typeof p.dadosJson === 'string' && p.dadosJson.trim().startsWith('{')) {
    try {
      extras = JSON.parse(p.dadosJson);
    } catch {
      // ignora JSON inválido
    }
  }

  const atrRaw = (extras.atributos as Record<string, unknown>) || {};
  const atributos: AtributosFichaD20 = {
    FOR: Number(atrRaw.FOR ?? atrRaw.forca ?? 1),
    VIG: Number(atrRaw.VIG ?? atrRaw.vigor ?? 1),
    AGI: Number(atrRaw.AGI ?? atrRaw.agilidade ?? 1),
    INT: Number(atrRaw.INT ?? atrRaw.intelecto ?? 1),
    DOM: Number(atrRaw.DOM ?? atrRaw.presenca ?? 1),
  };

  const atr2d6Raw = (extras.atributos2d6 as Record<string, unknown>) || {};
  const atributos2d6: AtributosFicha2D6 = {
    Corpo: Number(atr2d6Raw.Corpo ?? 0),
    Intelecto: Number(atr2d6Raw.Intelecto ?? 0),
    Instinto: Number(atr2d6Raw.Instinto ?? 0),
    Presenca: Number(atr2d6Raw.Presenca ?? 0),
    Vontade: Number(atr2d6Raw.Vontade ?? 0),
  };

  const pericias =
    extras.pericias && typeof extras.pericias === 'object'
      ? (extras.pericias as Record<string, number>)
      : {};

  const equipamentos = Array.isArray(extras.equipamentos)
    ? (extras.equipamentos as ItemEquipamento[])
    : [];

  const ataquesNpc = Array.isArray(extras.ataquesNpc)
    ? (extras.ataquesNpc as AtaqueNpc[])
    : [];

  return {
    fotoUrl: extras.fotoUrl ? String(extras.fotoUrl) : '',
    jogadorNome: String(p.donoNome ?? p.jogadorNome ?? extras.jogadorNome ?? 'Jogador'),
    classeOuArquetipo: String(extras.classeOuArquetipo ?? p.classeOuArquetipo ?? ''),
    trilha: extras.trilha ? String(extras.trilha) : '',
    genese: extras.genese ? String(extras.genese) : '',
    modificacoes: extras.modificacoes ? String(extras.modificacoes) : '',
    nivel: extras.nivel ? String(extras.nivel) : '',
    sanAtual: Number(extras.sanAtual ?? p.sanAtual ?? 20),
    sanMax: Number(extras.sanMax ?? p.sanMax ?? 20),
    atributos,
    atributos2d6,
    pericias,
    proficiencias: extras.proficiencias ? String(extras.proficiencias) : '',
    habilidades: extras.habilidades ? String(extras.habilidades) : '',
    passiva: extras.passiva ? String(extras.passiva) : '',
    poderes: extras.poderes ? String(extras.poderes) : '',
    magias2d6: extras.magias2d6 ? String(extras.magias2d6) : '',
    equipamentos,
    anotacoes: String(extras.anotacoes ?? p.notaMestre ?? p.anotacoes ?? ''),
    ataquesNpc,
    defesaNpc: extras.defesaNpc !== undefined ? Number(extras.defesaNpc) : 10,
  };
}

function executarExpressaoDados(expressao: string): {
  formulaLimpa: string;
  dadosRolados: string;
  total: number;
} {
  const limpa = expressao.replace(/\s+/g, '').toLowerCase();
  const match = limpa.match(/^(\d*)d(\d+)([+-]\d+)?$/);
  if (!match) {
    const dado = Math.floor(Math.random() * 20) + 1;
    const bonusFixo = Number(limpa) || 0;
    const sinal = bonusFixo >= 0 ? `+${bonusFixo}` : `${bonusFixo}`;
    return {
      formulaLimpa: `1d20${sinal}`,
      dadosRolados: `[${dado}]`,
      total: dado + bonusFixo,
    };
  }

  const qtd = Math.max(1, Math.min(30, Number(match[1] || 1)));
  const faces = Math.max(2, Math.min(1000, Number(match[2])));
  const bonus = match[3] ? Number(match[3]) : 0;
  const rolagens = Array.from({ length: qtd }, () => Math.floor(Math.random() * faces) + 1);
  const soma = rolagens.reduce((acc, n) => acc + n, 0) + bonus;
  const sinal = bonus === 0 ? '' : bonus > 0 ? `+${bonus}` : `${bonus}`;

  return {
    formulaLimpa: `${qtd}d${faces}${sinal}`,
    dadosRolados: `[${rolagens.join(', ')}]`,
    total: soma,
  };
}

function carregarCampanhasSalvasUsuario(login: string): CampanhaDTO[] {
  try {
    const raw = localStorage.getItem(`wdp_campanhas_salvas_${login.toLowerCase()}`);
    if (!raw) return [];
    const lista = JSON.parse(raw);
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function salvarListaCampanhasUsuario(login: string, lista: CampanhaDTO[]) {
  localStorage.setItem(`wdp_campanhas_salvas_${login.toLowerCase()}`, JSON.stringify(lista));
}

function carregarRegrasLocal(campanhaId: number, ehSistemaD20: boolean): RegrasCampanha {
  try {
    const raw = localStorage.getItem(`wdp_regras_mesa_${campanhaId}`);
    if (raw) {
      return JSON.parse(raw) as RegrasCampanha;
    }
  } catch {
    // ignora
  }
  return ehSistemaD20 ? { ...REGRAS_PADRAO_D20 } : { ...REGRAS_PADRAO_2D6 };
}

export function App() {
  // Autenticação e Perfil
  const [usuario, setUsuario] = useState<UsuarioDTO | null>(() => {
    const salvo = localStorage.getItem('grimorio_usuario');
    return salvo ? JSON.parse(salvo) : null;
  });
  const [modoAuth, setModoAuth] = useState<'LOGIN' | 'CADASTRAR'>('LOGIN');
  const [nomeAuth, setNomeAuth] = useState('');
  const [loginAuth, setLoginAuth] = useState('');
  const [senhaAuth, setSenhaAuth] = useState('');
  const [papelAuth, setPapelAuth] = useState<'JOGADOR' | 'MESTRE'>('JOGADOR');
  const [perguntaSecreta, setPerguntaSecreta] = useState('Qual o nome do seu primeiro personagem?');
  const [respostaSecreta, setRespostaSecreta] = useState('');
  const [erroAuth, setErroAuth] = useState('');
  const [sucessoAuth, setSucessoAuth] = useState('');
  const [carregandoAuth, setCarregandoAuth] = useState(false);
  const [abertoPerfil, setAbertoPerfil] = useState(false);

  // Recuperação de Senha
  const [modoRecuperar, setModoRecuperar] = useState(false);
  const [perguntaEncontrada, setPerguntaEncontrada] = useState('');
  const [novaSenhaRecuperada, setNovaSenhaRecuperada] = useState('');
  const [buscandoPergunta, setBuscandoPergunta] = useState(false);

  // Campanha ativa + Lista de Campanhas Salvas do Usuário
  const [campanha, setCampanha] = useState<CampanhaDTO | null>(() => {
    const salva = localStorage.getItem('wdp_campanha');
    return salva ? JSON.parse(salva) : null;
  });
  const [campanhasSalvas, setCampanhasSalvas] = useState<CampanhaDTO[]>(() => {
    const salvo = localStorage.getItem('grimorio_usuario');
    if (!salvo) return [];
    const u = JSON.parse(salvo) as UsuarioDTO;
    return carregarCampanhasSalvasUsuario(u.login);
  });
  const [tituloNovaCampanha, setTituloNovaCampanha] = useState('');
  const [sistemaNovaCampanha, setSistemaNovaCampanha] = useState<'SOMA_2D6' | 'MAIOR_D20'>('MAIOR_D20');
  const [codigoEntrada, setCodigoEntrada] = useState('');
  const [erroCampanha, setErroCampanha] = useState('');

  // Regras e Limites de Criação definidos pelo Mestre (sincronizado via ficha especial __CONFIG_REGRAS__)
  const [regrasMesa, setRegrasMesa] = useState<RegrasCampanha>(() =>
    campanha
      ? carregarRegrasLocal(campanha.id, campanha.sistemaBase !== 'SOMA_2D6')
      : { ...REGRAS_PADRAO_D20 }
  );
  const [regrasRecordId, setRegrasRecordId] = useState<number | undefined>(undefined);
  const [salvandoRegras, setSalvandoRegras] = useState(false);
  const [feedbackRegras, setFeedbackRegras] = useState('');

  // Estado sincronizado da Mesa
  const [personagens, setPersonagens] = useState<PersonagemDTO[]>([]);
  const [pistas, setPistas] = useState<ItemMural[]>([]);
  const [compendio, setCompendio] = useState<ItemMural[]>([]);
  const [rolagens, setRolagens] = useState<RolagemDTO[]>([]);
  const [idsExcluidosLocal, setIdsExcluidosLocal] = useState<number[]>([]);

  const corteRolagensIdRef = useRef<number>(0);

  // Navegação de Abas
  const [abaAtiva, setAbaAtiva] = useState<
    'FICHA' | 'JOGADORES' | 'PISTAS' | 'COMPENDIO' | 'CAMPANHAS'
  >(() => {
    const salvo = localStorage.getItem('grimorio_usuario');
    if (salvo) {
      const u = JSON.parse(salvo) as UsuarioDTO;
      return u.papel === 'MESTRE' ? 'JOGADORES' : 'FICHA';
    }
    return 'FICHA';
  });

  // Ficha Editável do Jogador
  const [fichaId, setFichaId] = useState<number | undefined>(undefined);
  const [fotoPersonagemUrl, setFotoPersonagemUrl] = useState('');
  const [nomePersonagem, setNomePersonagem] = useState('');
  const [classePersonagem, setClassePersonagem] = useState('');
  const [trilhaPersonagem, setTrilhaPersonagem] = useState('');
  const [genesePersonagem, setGenesePersonagem] = useState('');
  const [modificacoesPersonagem, setModificacoesPersonagem] = useState('');
  const [nivelPersonagem, setNivelPersonagem] = useState('');

  const [pvAtual, setPvAtual] = useState(20);
  const [pvMax, setPvMax] = useState(20);
  const [peAtual, setPeAtual] = useState(10);
  const [peMax, setPeMax] = useState(10);
  const [sanAtual, setSanAtual] = useState(20);
  const [sanMax, setSanMax] = useState(20);

  const [atributos, setAtributos] = useState<AtributosFichaD20>({
    FOR: 1,
    VIG: 1,
    AGI: 1,
    INT: 1,
    DOM: 1,
  });

  const [atributos2d6, setAtributos2d6] = useState<AtributosFicha2D6>({
    Corpo: 0,
    Intelecto: 0,
    Instinto: 0,
    Presenca: 0,
    Vontade: 0,
  });

  const [pericias, setPericias] = useState<Record<string, number>>(() => ({
    ...criarMapaPericiasD20(),
    ...criarMapaPericias2D6(),
  }));
  const [filtroPericia, setFiltroPericia] = useState('');

  const [proficiencias, setProficiencias] = useState('');
  const [habilidades, setHabilidades] = useState('');
  const [passiva, setPassiva] = useState('');
  const [poderes, setPoderes] = useState('');
  const [magias2d6, setMagias2d6] = useState('');

  const [equipamentos, setEquipamentos] = useState<ItemEquipamento[]>([]);
  const [novoItemNome, setNovoItemNome] = useState('');
  const [novoItemDetalhes, setNovoItemDetalhes] = useState('');
  const [anotacoes, setAnotacoes] = useState('');
  const [salvandoFicha, setSalvandoFicha] = useState(false);
  const [feedbackFicha, setFeedbackFicha] = useState('');
  const fichaCarregadaRef = useRef(false);

  // Criador / Editor de Monstros & NPCs (Mestre)
  const [npcEditandoId, setNpcEditandoId] = useState<number | undefined>(undefined);
  const [npcFotoUrl, setNpcFotoUrl] = useState('');
  const [npcNome, setNpcNome] = useState('');
  const [npcTipo, setNpcTipo] = useState<'MONSTRO' | 'NPC'>('MONSTRO');
  const [npcPvAtual, setNpcPvAtual] = useState(30);
  const [npcPvMax, setNpcPvMax] = useState(30);
  const [npcPeMax, setNpcPeMax] = useState(10);
  const [npcDefesa, setNpcDefesa] = useState(12);
  const [npcNotas, setNpcNotas] = useState('');
  const [npcAtaques, setNpcAtaques] = useState<AtaqueNpc[]>([
    { nome: 'Ataque 1', formulaAcerto: '1d20+4', dano: '1d8+2' },
  ]);
  const [salvandoNpc, setSalvandoNpc] = useState(false);
  const [feedbackNpc, setFeedbackNpc] = useState('');

  // Alvo Jogador selecionado por cada Monstro / NPC
  const [alvosPorEntidadeMestre, setAlvosPorEntidadeMestre] = useState<Record<string, string>>({});

  // Alvo Selecionado pelo Jogador para Atacar
  const [alvoSelecionadoId, setAlvoSelecionadoId] = useState<number | null>(null);
  const [periciaAtaqueJogador, setPericiaAtaqueJogador] = useState<string>('Luta');
  const [formulaDanoJogador, setFormulaDanoJogador] = useState<string>('1d8+2');

  // Rolador Rápido Personalizado
  const [qtdDadoCustom, setQtdDadoCustom] = useState(1);
  const [facesDadoCustom, setFacesDadoCustom] = useState(20);
  const [bonusDadoCustom, setBonusDadoCustom] = useState(0);
  const [rotuloDadoCustom, setRotuloDadoCustom] = useState('');

  // Visão do Mestre: Ficha selecionada para inspeção
  const [fichaInspecionada, setFichaInspecionada] = useState<PersonagemDTO | null>(null);
  const fichaInspecionadaIdRef = useRef<number | string | null>(null);

  const abrirInspecaoFicha = (p: PersonagemDTO) => {
    fichaInspecionadaIdRef.current = p.id ?? p.nome;
    setFichaInspecionada(p);
  };

  const fecharInspecaoFicha = () => {
    fichaInspecionadaIdRef.current = null;
    setFichaInspecionada(null);
  };

  // Alerta Flutuante de Rolagem
  const [alertaRolagem, setAlertaRolagem] = useState<RolagemDTO | null>(null);
  const ultimaRolagemIdRef = useRef<number | string | null>(null);

  // Pistas e Compêndio
  const [novaPistaTitulo, setNovaPistaTitulo] = useState('');
  const [novaPistaDesc, setNovaPistaDesc] = useState('');
  const [salvandoPista, setSalvandoPista] = useState(false);
  const [feedbackPista, setFeedbackPista] = useState('');

  const [novoCompTitulo, setNovoCompTitulo] = useState('');
  const [novoCompDesc, setNovoCompDesc] = useState('');
  const [salvandoComp, setSalvandoComp] = useState(false);
  const [feedbackComp, setFeedbackComp] = useState('');

  // Registra uma campanha no histórico salvo do usuário
  const registrarCampanhaNoHistorico = (nova: CampanhaDTO, userAtual: UsuarioDTO | null = usuario) => {
    if (!userAtual) return;
    setCampanhasSalvas((prev) => {
      const filtrada = prev.filter(
        (c) => c.id !== nova.id && c.codigoConvite !== nova.codigoConvite
      );
      const atualizada = [nova, ...filtrada];
      salvarListaCampanhasUsuario(userAtual.login, atualizada);
      return atualizada;
    });
  };

  const removerCampanhaDoHistorico = (campanhaId: number) => {
    if (!usuario) return;
    setCampanhasSalvas((prev) => {
      const atualizada = prev.filter((c) => c.id !== campanhaId);
      salvarListaCampanhasUsuario(usuario.login, atualizada);
      return atualizada;
    });
  };

  useEffect(() => {
    if (!usuario) {
      setCampanhasSalvas([]);
      return;
    }
    const locais = carregarCampanhasSalvasUsuario(usuario.login);
    if (campanha && !locais.some((c) => c.id === campanha.id)) {
      locais.unshift(campanha);
      salvarListaCampanhasUsuario(usuario.login, locais);
    }
    setCampanhasSalvas(locais);

    fetch(`${API_BASE_URL}/mesas`)
      .then((res) => (res.ok ? res.json() : null))
      .then((todas: CampanhaDTO[] | null) => {
        if (!Array.isArray(todas)) return;
        const doUsuario = todas.filter(
          (c) =>
            c.mestreNome?.trim().toLowerCase() === usuario.nome.trim().toLowerCase() ||
            locais.some((l) => l.id === c.id || l.codigoConvite === c.codigoConvite)
        );
        if (doUsuario.length > 0) {
          setCampanhasSalvas((prev) => {
            const mapa = new Map<number, CampanhaDTO>();
            [...doUsuario, ...prev].forEach((c) => mapa.set(c.id, c));
            const mesclada = Array.from(mapa.values());
            salvarListaCampanhasUsuario(usuario.login, mesclada);
            return mesclada;
          });
        }
      })
      .catch(() => {
        // segue com cache local
      });
  }, [usuario]);

  const selecionarCampanha = (
    novaCampanha: CampanhaDTO | null,
    userAtual: UsuarioDTO | null = usuario
  ) => {
    setCampanha(novaCampanha);
    fichaCarregadaRef.current = false;
    corteRolagensIdRef.current = 0;
    ultimaRolagemIdRef.current = null;
    setAlvoSelecionadoId(null);
    setAlvosPorEntidadeMestre({});
    setRegrasRecordId(undefined);
    fecharInspecaoFicha();
    setFichaId(undefined);
    setFotoPersonagemUrl('');
    setNomePersonagem('');
    setClassePersonagem('');
    setTrilhaPersonagem('');
    setGenesePersonagem('');
    setModificacoesPersonagem('');
    setNivelPersonagem('');
    setPvAtual(20);
    setPvMax(20);
    setPeAtual(10);
    setPeMax(10);
    setSanAtual(20);
    setSanMax(20);
    setAtributos({ FOR: 1, VIG: 1, AGI: 1, INT: 1, DOM: 1 });
    setAtributos2d6({ Corpo: 0, Intelecto: 0, Instinto: 0, Presenca: 0, Vontade: 0 });
    setPericias({ ...criarMapaPericiasD20(), ...criarMapaPericias2D6() });
    setProficiencias('');
    setHabilidades('');
    setPassiva('');
    setPoderes('');
    setMagias2d6('');
    setEquipamentos([]);
    setAnotacoes('');

    if (novaCampanha) {
      localStorage.setItem('wdp_campanha', JSON.stringify(novaCampanha));
      registrarCampanhaNoHistorico(novaCampanha, userAtual);
      setRegrasMesa(
        carregarRegrasLocal(novaCampanha.id, novaCampanha.sistemaBase !== 'SOMA_2D6')
      );
      setPericiaAtaqueJogador(novaCampanha.sistemaBase === 'SOMA_2D6' ? 'Combate' : 'Luta');
      setAbaAtiva((userAtual?.papel ?? usuario?.papel) === 'MESTRE' ? 'JOGADORES' : 'FICHA');
    } else {
      localStorage.removeItem('wdp_campanha');
    }
  };

  const sincronizarEstadoMesa = async (campanhaId: number) => {
    const estado = await mesaApi.buscarEstado(campanhaId);
    const listaBruta: (PersonagemDTO & Record<string, unknown>)[] = estado.personagens || [];
    const listaPistasBruta: Record<string, unknown>[] = estado.pistas || [];
    const listaCompBruta: Record<string, unknown>[] = estado.compendio || [];
    const listaRolagensBruta: Record<string, unknown>[] = estado.rolagens || [];

    // Extrai o registro de regras da mesa caso o Mestre tenha salvo
    const registroRegras = listaBruta.find(
      (p) =>
        p.nome === '__CONFIG_REGRAS__' ||
        String(p.tipo || '').toUpperCase() === 'CONFIG_REGRAS'
    );
    if (registroRegras) {
      setRegrasRecordId(registroRegras.id);
      if (typeof registroRegras.dadosJson === 'string') {
        try {
          const parsed = JSON.parse(registroRegras.dadosJson) as Partial<RegrasCampanha>;
          if (parsed && typeof parsed.totalPontosPericias === 'number') {
            const regrasSincronizadas: RegrasCampanha = {
              ativo: parsed.ativo ?? true,
              totalPontosAtributos: Number(parsed.totalPontosAtributos ?? 4),
              maxPorAtributo: Number(parsed.maxPorAtributo ?? 4),
              totalPontosPericias: Number(parsed.totalPontosPericias ?? 27),
              maxPorPericia: Number(parsed.maxPorPericia ?? 5),
            };
            setRegrasMesa(regrasSincronizadas);
            localStorage.setItem(
              `wdp_regras_mesa_${campanhaId}`,
              JSON.stringify(regrasSincronizadas)
            );
          }
        } catch {
          // ignora
        }
      }
    }

    const listaPersonagens = listaBruta.filter(
      (p) =>
        p.nome !== '__CONFIG_REGRAS__' &&
        String(p.tipo || '').toUpperCase() !== 'CONFIG_REGRAS'
    );

    const listaRolagens = listaRolagensBruta
      .map(normalizarRolagem)
      .filter((r) => !r.id || r.id > corteRolagensIdRef.current);

    setPersonagens(listaPersonagens);
    setPistas(listaPistasBruta.map(normalizarItemMural));
    setCompendio(listaCompBruta.map(normalizarItemMural));
    setRolagens(listaRolagens);

    const chaveAberta = fichaInspecionadaIdRef.current;
    if (chaveAberta !== null) {
      const atualizada = listaPersonagens.find(
        (p) => (p.id ?? p.nome) === chaveAberta
      );
      if (atualizada) setFichaInspecionada(atualizada);
    }

    if (listaRolagens.length > 0) {
      const maisRecente = listaRolagens[0];
      const chave =
        maisRecente.id ?? `${maisRecente.autor}-${maisRecente.resultado}-${listaRolagens.length}`;
      if (ultimaRolagemIdRef.current !== null && ultimaRolagemIdRef.current !== chave) {
        setAlertaRolagem(maisRecente);
      }
      ultimaRolagemIdRef.current = chave;
    }
  };

  // Sincronização em tempo real a cada 3 segundos
  useEffect(() => {
    if (!campanha) return;

    const carregar = async () => {
      try {
        await sincronizarEstadoMesa(campanha.id);
      } catch (e) {
        console.error(e);
      }
    };

    carregar();
    const timer = setInterval(carregar, 3000);
    return () => clearInterval(timer);
  }, [campanha]);

  useEffect(() => {
    if (!alertaRolagem) return;
    const t = setTimeout(() => setAlertaRolagem(null), 7000);
    return () => clearTimeout(t);
  }, [alertaRolagem]);

  // Carrega a ficha do jogador logado
  useEffect(() => {
    if (!campanha || !usuario || usuario.papel !== 'JOGADOR' || fichaCarregadaRef.current) return;
    mesaApi.buscarEstado(campanha.id).then((estado) => {
      const lista: (PersonagemDTO & Record<string, unknown>)[] = estado.personagens || [];
      const minha = lista.find((p) => {
        const tipoStr = String(p.tipo || '').toUpperCase();
        if (tipoStr === 'MONSTRO' || tipoStr === 'NPC' || tipoStr === 'CONFIG_REGRAS') return false;
        const dados = extrairDadosFicha(p);
        return (
          dados.jogadorNome.trim().toLowerCase() === usuario.nome.trim().toLowerCase() ||
          dados.jogadorNome.trim().toLowerCase() === usuario.login.trim().toLowerCase()
        );
      });
      if (minha) {
        fichaCarregadaRef.current = true;
        const dados = extrairDadosFicha(minha);
        setFichaId(minha.id);
        setFotoPersonagemUrl(dados.fotoUrl || '');
        setNomePersonagem(minha.nome || '');
        setClassePersonagem(dados.classeOuArquetipo);
        setTrilhaPersonagem(dados.trilha || '');
        setGenesePersonagem(dados.genese || '');
        setModificacoesPersonagem(dados.modificacoes || '');
        setNivelPersonagem(dados.nivel || '');
        setPvAtual(minha.pvAtual ?? 20);
        setPvMax(minha.pvMax ?? 20);
        setPeAtual(Number(minha.recursoAtual ?? minha.peAtual ?? 10));
        setPeMax(Number(minha.recursoMax ?? minha.peMax ?? 10));
        setSanAtual(dados.sanAtual);
        setSanMax(dados.sanMax);
        setAtributos(dados.atributos);
        if (dados.atributos2d6) setAtributos2d6(dados.atributos2d6);
        if (Object.keys(dados.pericias).length > 0) {
          setPericias((prev) => ({ ...prev, ...dados.pericias }));
        }
        setProficiencias(dados.proficiencias || '');
        setHabilidades(dados.habilidades || '');
        setPassiva(dados.passiva || '');
        setPoderes(dados.poderes || '');
        setMagias2d6(dados.magias2d6 || '');
        setEquipamentos(dados.equipamentos);
        setAnotacoes(dados.anotacoes);
      }
    });
  }, [campanha, usuario]);

  // Salvar Regras de Limites & Distribuição (Mestre)
  const handleSalvarRegrasMesa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campanha || !usuario) return;
    setSalvandoRegras(true);
    setFeedbackRegras('');
    try {
      const regrasAtualizadas: RegrasCampanha = {
        ativo: regrasMesa.ativo,
        totalPontosAtributos: Math.max(0, Number(regrasMesa.totalPontosAtributos) || 0),
        maxPorAtributo: Math.max(1, Number(regrasMesa.maxPorAtributo) || 1),
        totalPontosPericias: Math.max(0, Number(regrasMesa.totalPontosPericias) || 0),
        maxPorPericia: Math.max(0, Number(regrasMesa.maxPorPericia) || 0),
      };

      localStorage.setItem(
        `wdp_regras_mesa_${campanha.id}`,
        JSON.stringify(regrasAtualizadas)
      );
      setRegrasMesa(regrasAtualizadas);

      const payload = {
        id: regrasRecordId,
        nome: '__CONFIG_REGRAS__',
        tipo: 'CONFIG_REGRAS',
        donoNome: usuario.nome,
        pvAtual: 1,
        pvMax: 1,
        recursoNome: 'CFG',
        recursoAtual: 0,
        recursoMax: 0,
        iniciativa: 0,
        notaMestre: 'Configuração de limites de atributos e perícias da campanha',
        dadosJson: JSON.stringify(regrasAtualizadas),
      };

      const salvo = await mesaApi.salvarPersonagem(
        campanha.id,
        payload as unknown as PersonagemDTO
      );
      if (salvo?.id) setRegrasRecordId(salvo.id);

      await sincronizarEstadoMesa(campanha.id);
      setFeedbackRegras('Regras e limites aplicados para todos os jogadores!');
      setTimeout(() => setFeedbackRegras(''), 4000);
    } catch (err: unknown) {
      setFeedbackRegras(
        err instanceof Error ? `Erro: ${err.message}` : 'Erro ao salvar regras.'
      );
    } finally {
      setSalvandoRegras(false);
    }
  };

  // Handlers de Autenticação
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroAuth('');
    setSucessoAuth('');
    setCarregandoAuth(true);
    try {
      const user =
        modoAuth === 'CADASTRAR'
          ? await authApi.cadastrar({
              nome: nomeAuth,
              login: loginAuth,
              senha: senhaAuth,
              papel: papelAuth,
              perguntaSecreta,
              respostaSecreta,
            })
          : await authApi.login({
              login: loginAuth,
              senha: senhaAuth,
              papel: papelAuth,
            });
      localStorage.setItem('grimorio_usuario', JSON.stringify(user));
      setUsuario(user);
      setAbaAtiva(user.papel === 'MESTRE' ? 'JOGADORES' : 'FICHA');
    } catch (err: unknown) {
      setErroAuth(err instanceof Error ? err.message : 'Falha na autenticação');
    } finally {
      setCarregandoAuth(false);
    }
  };

  const handleBuscarPerguntaSecreta = async () => {
    if (!loginAuth.trim()) {
      setErroAuth('Digite seu login primeiro.');
      return;
    }
    setErroAuth('');
    setSucessoAuth('');
    setBuscandoPergunta(true);
    try {
      const res = await authApi.buscarPergunta(loginAuth);
      setPerguntaEncontrada(res.perguntaSecreta);
    } catch (err: unknown) {
      setPerguntaEncontrada('');
      setErroAuth(err instanceof Error ? err.message : 'Não foi possível localizar a conta.');
    } finally {
      setBuscandoPergunta(false);
    }
  };

  const handleConfirmarNovaSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroAuth('');
    setSucessoAuth('');
    setCarregandoAuth(true);
    try {
      const res = await authApi.redefinirSenha({
        login: loginAuth,
        respostaSecreta,
        novaSenha: novaSenhaRecuperada,
      });
      setSucessoAuth(res.mensagem);
      setModoRecuperar(false);
      setPerguntaEncontrada('');
      setRespostaSecreta('');
      setNovaSenhaRecuperada('');
      setSenhaAuth('');
    } catch (err: unknown) {
      setErroAuth(err instanceof Error ? err.message : 'Erro ao redefinir senha.');
    } finally {
      setCarregandoAuth(false);
    }
  };

  const handleSair = () => {
    localStorage.removeItem('grimorio_usuario');
    selecionarCampanha(null);
    setUsuario(null);
  };

  // Handlers de Campanha
  const handleCriarCampanha = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usuario || !tituloNovaCampanha.trim()) return;
    setErroCampanha('');
    try {
      const nova = await mesaApi.criarCampanha({
        titulo: tituloNovaCampanha.trim(),
        sistemaBase: sistemaNovaCampanha,
        mestreNome: usuario.nome,
      });
      setTituloNovaCampanha('');
      selecionarCampanha(nova, usuario);
    } catch (err: unknown) {
      setErroCampanha(err instanceof Error ? err.message : 'Erro ao criar campanha');
    }
  };

  const handleEntrarCampanha = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codigoEntrada.trim()) return;
    setErroCampanha('');
    try {
      const encontrada = await mesaApi.entrarPorCodigo(codigoEntrada);
      setCodigoEntrada('');
      selecionarCampanha(encontrada, usuario);
    } catch (err: unknown) {
      setErroCampanha(err instanceof Error ? err.message : 'Campanha não encontrada');
    }
  };

  // Salvar Ficha do Jogador
  const handleSalvarFicha = async () => {
    if (!campanha || !usuario) return;
    setSalvandoFicha(true);
    setFeedbackFicha('');
    try {
      const is2d6 = campanha.sistemaBase === 'SOMA_2D6';
      const periciasFiltradas: Record<string, number> = {};

      if (is2d6) {
        for (const nome of PERICIAS_2D6) {
          periciasFiltradas[nome] = Number(pericias[nome] ?? 0);
        }
      } else {
        for (const grupo of GRUPOS_PERICIAS_D20) {
          for (const nome of grupo.itens) {
            periciasFiltradas[nome] = Number(pericias[nome] ?? 0);
          }
        }
      }

      const dadosCompletos: DadosFichaCompleta = {
        fotoUrl: fotoPersonagemUrl.trim(),
        jogadorNome: usuario.nome,
        classeOuArquetipo: classePersonagem,
        trilha: is2d6 ? '' : trilhaPersonagem,
        genese: is2d6 ? '' : genesePersonagem,
        modificacoes: is2d6 ? '' : modificacoesPersonagem,
        nivel: is2d6 ? '' : nivelPersonagem,
        sanAtual: Number(sanAtual),
        sanMax: Number(sanMax),
        atributos,
        atributos2d6,
        pericias: periciasFiltradas,
        proficiencias: is2d6 ? '' : proficiencias,
        habilidades: is2d6 ? '' : habilidades,
        passiva: is2d6 ? '' : passiva,
        poderes: is2d6 ? '' : poderes,
        magias2d6: is2d6 ? magias2d6 : '',
        equipamentos,
        anotacoes,
      };

      const payload = {
        id: fichaId,
        nome: nomePersonagem.trim() || usuario.nome,
        tipo: 'JOGADOR',
        donoNome: usuario.nome,
        pvAtual: Number(pvAtual),
        pvMax: Number(pvMax),
        recursoNome: 'PE',
        recursoAtual: Number(peAtual),
        recursoMax: Number(peMax),
        iniciativa: Number(
          is2d6 ? atributos2d6.Instinto : pericias['Iniciativa'] ?? atributos.AGI ?? 0
        ),
        notaMestre: anotacoes,
        dadosJson: JSON.stringify(dadosCompletos),
      };

      const salva = await mesaApi.salvarPersonagem(campanha.id, payload as unknown as PersonagemDTO);
      if (salva?.id) setFichaId(salva.id);
      fichaCarregadaRef.current = true;

      await sincronizarEstadoMesa(campanha.id);
      setFeedbackFicha('Ficha salva e sincronizada com o Mestre!');
      setTimeout(() => setFeedbackFicha(''), 4000);
    } catch (err: unknown) {
      setFeedbackFicha(
        err instanceof Error ? `Erro: ${err.message}` : 'Erro ao salvar ficha no servidor.'
      );
    } finally {
      setSalvandoFicha(false);
    }
  };

  // Carregar NPC/Monstro no formulário para Editar
  const handleIniciarEdicaoNpc = (npc: PersonagemDTO) => {
    const npcRaw = npc as PersonagemDTO & Record<string, unknown>;
    const dados = extrairDadosFicha(npcRaw);
    setNpcEditandoId(npc.id);
    setNpcFotoUrl(dados.fotoUrl || '');
    setNpcNome(npc.nome || '');
    setNpcTipo(
      String(npcRaw.tipo || 'MONSTRO').toUpperCase() === 'NPC' ? 'NPC' : 'MONSTRO'
    );
    setNpcPvAtual(npc.pvAtual ?? 30);
    setNpcPvMax(npc.pvMax ?? 30);
    setNpcPeMax(Number(npcRaw.recursoMax ?? npc.peMax ?? 10));
    setNpcDefesa(dados.defesaNpc ?? 12);
    setNpcNotas(dados.anotacoes);
    setNpcAtaques(
      dados.ataquesNpc && dados.ataquesNpc.length > 0
        ? dados.ataquesNpc
        : [
            {
              nome: 'Ataque 1',
              formulaAcerto: campanha?.sistemaBase === 'SOMA_2D6' ? '2d6+3' : '1d20+4',
              dano: '1d8+2',
            },
          ]
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelarEdicaoNpc = () => {
    setNpcEditandoId(undefined);
    setNpcFotoUrl('');
    setNpcNome('');
    setNpcTipo('MONSTRO');
    setNpcPvAtual(30);
    setNpcPvMax(30);
    setNpcPeMax(10);
    setNpcDefesa(12);
    setNpcNotas('');
    setNpcAtaques([
      {
        nome: 'Ataque 1',
        formulaAcerto: campanha?.sistemaBase === 'SOMA_2D6' ? '2d6+3' : '1d20+4',
        dano: '1d8+2',
      },
    ]);
  };

  // Criar ou Atualizar Monstro / NPC
  const handleSalvarNpcOuMonstro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campanha || !usuario || !npcNome.trim()) return;
    setSalvandoNpc(true);
    setFeedbackNpc('');
    try {
      const ataquesValidos = npcAtaques
        .filter((a) => a.nome.trim() || a.formulaAcerto.trim())
        .map((a, i) => ({
          nome: a.nome.trim() || (npcTipo === 'NPC' ? `Auxílio ${i + 1}` : `Ataque ${i + 1}`),
          formulaAcerto:
            a.formulaAcerto.trim() || (campanha.sistemaBase === 'SOMA_2D6' ? '2d6+2' : '1d20+2'),
          dano: a.dano.trim() || '1d6',
        }));

      const pvMaxNum = Number(npcPvMax) || 10;
      const pvAtualNum = npcEditandoId ? Math.min(pvMaxNum, Math.max(0, Number(npcPvAtual))) : pvMaxNum;

      const dadosNpc: DadosFichaCompleta = {
        fotoUrl: npcFotoUrl.trim(),
        jogadorNome: `Mestre (${usuario.nome})`,
        classeOuArquetipo:
          npcTipo === 'MONSTRO'
            ? `Ameaça • Defesa ${npcDefesa}`
            : `NPC Aliado • Defesa ${npcDefesa}`,
        sanAtual: 0,
        sanMax: 0,
        atributos: { FOR: 1, VIG: 1, AGI: 1, INT: 1, DOM: 1 },
        pericias: Object.fromEntries(
          ataquesValidos.map((a) => [
            `${a.nome} (${a.formulaAcerto})`,
            Number(a.formulaAcerto.split(/[+-]/)[1] || 0),
          ])
        ),
        equipamentos: ataquesValidos.map((a) => ({
          nome: `${a.nome} (${a.formulaAcerto})`,
          detalhes: npcTipo === 'NPC' ? `Cura / Efeito: ${a.dano}` : `Dano: ${a.dano}`,
        })),
        anotacoes: npcNotas.trim(),
        ataquesNpc: ataquesValidos,
        defesaNpc: Number(npcDefesa) || 10,
      };

      const payload = {
        id: npcEditandoId,
        nome: npcNome.trim(),
        tipo: npcTipo,
        donoNome: usuario.nome,
        pvAtual: pvAtualNum,
        pvMax: pvMaxNum,
        recursoNome: 'PE',
        recursoAtual: Number(npcPeMax) || 0,
        recursoMax: Number(npcPeMax) || 0,
        iniciativa: Number(npcDefesa) || 10,
        notaMestre: npcNotas.trim(),
        dadosJson: JSON.stringify(dadosNpc),
      };

      await mesaApi.salvarPersonagem(campanha.id, payload as unknown as PersonagemDTO);
      const estavaEditando = Boolean(npcEditandoId);
      handleCancelarEdicaoNpc();
      await sincronizarEstadoMesa(campanha.id);
      setFeedbackNpc(
        estavaEditando
          ? 'Ficha atualizada com sucesso!'
          : `${npcTipo === 'MONSTRO' ? 'Monstro' : 'NPC'} criado na mesa!`
      );
      setTimeout(() => setFeedbackNpc(''), 3500);
    } catch (err: unknown) {
      setFeedbackNpc(
        err instanceof Error ? `Erro: ${err.message}` : 'Erro ao salvar monstro/NPC.'
      );
    } finally {
      setSalvandoNpc(false);
    }
  };

  // Ajustar PV rápido de qualquer ficha
  const handleAlterarPvEntidade = async (
    p: PersonagemDTO & Record<string, unknown>,
    delta: number
  ) => {
    if (!campanha) return;
    const novoPv = Math.max(0, Math.min(p.pvMax, p.pvAtual + delta));
    const atualizado = {
      ...p,
      pvAtual: novoPv,
    };
    setPersonagens((prev) =>
      prev.map((item) =>
        (item.id !== undefined ? item.id === p.id : item.nome === p.nome)
          ? ({ ...item, pvAtual: novoPv } as PersonagemDTO)
          : item
      )
    );
    try {
      await mesaApi.salvarPersonagem(campanha.id, atualizado as unknown as PersonagemDTO);
    } catch (e) {
      console.error(e);
    }
  };

  // Excluir qualquer ficha
  const handleExcluirEntidade = async (p: PersonagemDTO) => {
    if (!p.id) return;
    setIdsExcluidosLocal((prev) => [...prev, p.id!]);
    if (alvoSelecionadoId === p.id) setAlvoSelecionadoId(null);
    if (fichaInspecionada?.id === p.id) fecharInspecaoFicha();
    try {
      await fetch(`${API_BASE_URL}/mesas/personagens/${p.id}`, {
        method: 'DELETE',
      });
      if (campanha) await sincronizarEstadoMesa(campanha.id);
    } catch (e) {
      console.error(e);
    }
  };

  // Salvar Pista (Mestre)
  const handleAdicionarPista = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campanha || !novaPistaTitulo.trim()) return;
    setSalvandoPista(true);
    setFeedbackPista('');
    try {
      const tituloLimpo = novaPistaTitulo.trim();
      const descLimpa = novaPistaDesc.trim();
      await mesaApi.salvarPista(campanha.id, {
        titulo: tituloLimpo,
        descricao: descLimpa,
        conteudo: descLimpa,
        texto: descLimpa,
        ocultaDoGrupo: false,
        revelada: true,
      } as unknown as { titulo: string; descricao: string; revelada: boolean });

      setNovaPistaTitulo('');
      setNovaPistaDesc('');
      await sincronizarEstadoMesa(campanha.id);
      setFeedbackPista('Pista adicionada e visível para os jogadores!');
      setTimeout(() => setFeedbackPista(''), 3500);
    } catch (err: unknown) {
      setFeedbackPista(
        err instanceof Error ? `Erro ao salvar pista: ${err.message}` : 'Erro ao salvar pista.'
      );
    } finally {
      setSalvandoPista(false);
    }
  };

  // Salvar Item no Compêndio (Mestre)
  const handleSalvarCompendio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campanha || !novoCompTitulo.trim()) return;
    setSalvandoComp(true);
    setFeedbackComp('');
    try {
      const tituloLimpo = novoCompTitulo.trim();
      const descLimpa = novoCompDesc.trim();
      await mesaApi.salvarItemCompendio(campanha.id, {
        titulo: tituloLimpo,
        nome: tituloLimpo,
        descricao: descLimpa,
        conteudo: descLimpa,
        texto: descLimpa,
        categoria: 'Geral',
      } as unknown as { titulo: string; descricao: string });

      setNovoCompTitulo('');
      setNovoCompDesc('');
      await sincronizarEstadoMesa(campanha.id);
      setFeedbackComp('Item salvo no Compêndio da campanha!');
      setTimeout(() => setFeedbackComp(''), 3500);
    } catch (err: unknown) {
      setFeedbackComp(
        err instanceof Error ? `Erro ao salvar no compêndio: ${err.message}` : 'Erro ao salvar no compêndio.'
      );
    } finally {
      setSalvandoComp(false);
    }
  };

  // Rolar expressão customizada
  const rolarExpressaoNaMesa = async (
    autor: string,
    rotulo: string,
    expressao: string
  ): Promise<number> => {
    if (!campanha) return 0;
    const { formulaLimpa, dadosRolados, total } = executarExpressaoDados(expressao);
    const payload = {
      personagem: autor,
      rotulo,
      formula: formulaLimpa,
      dadosRolados,
      total,
      faixa2d6: '',
    };
    const normalizada = normalizarRolagem(payload);
    setAlertaRolagem(normalizada);
    setRolagens((prev) => [normalizada, ...prev]);
    await mesaApi.registrarRolagem(campanha.id, payload as unknown as RolagemDTO);
    return total;
  };

  // Rolar Teste do Sistema (2d6 ou d20)
  const rolarTeste = async (
    rotulo: string,
    bonusAtual: number,
    qtdDados = 1,
    autorSobrescrito?: string
  ) => {
    if (!campanha || !usuario) return;
    const bonusNumerico = Number(bonusAtual) || 0;
    const nomeAutor =
      autorSobrescrito ??
      (nomePersonagem.trim() ? `${nomePersonagem} (${usuario.nome})` : usuario.nome);
    const sinal = bonusNumerico >= 0 ? `+${bonusNumerico}` : `${bonusNumerico}`;

    if (campanha.sistemaBase === 'SOMA_2D6') {
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const total = d1 + d2 + bonusNumerico;
      const faixa = total >= 10 ? 'Sucesso Total' : total >= 7 ? 'Sucesso Parcial' : 'Falha';

      const payload = {
        personagem: nomeAutor,
        rotulo,
        formula: `2d6 ${sinal}`,
        dadosRolados: `[${d1}, ${d2}]`,
        total,
        faixa2d6: faixa,
      };
      const normalizada = normalizarRolagem(payload);
      setAlertaRolagem(normalizada);
      setRolagens((prev) => [normalizada, ...prev]);
      await mesaApi.registrarRolagem(campanha.id, payload as unknown as RolagemDTO);
    } else {
      const dadosQtd = Math.max(1, Number(qtdDados) || 1);
      const rolagensD20 = Array.from({ length: dadosQtd }, () => Math.floor(Math.random() * 20) + 1);
      const maior = Math.max(...rolagensD20);
      const total = maior + bonusNumerico;

      const payload = {
        personagem: nomeAutor,
        rotulo,
        formula: `${dadosQtd}d20 ${sinal}`,
        dadosRolados: `[${rolagensD20.join(', ')}]`,
        total,
        faixa2d6: '',
      };
      const normalizada = normalizarRolagem(payload);
      setAlertaRolagem(normalizada);
      setRolagens((prev) => [normalizada, ...prev]);
      await mesaApi.registrarRolagem(campanha.id, payload as unknown as RolagemDTO);
    }
  };

  // Rolar Dado Personalizado
  const rolarDadoPersonalizado = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campanha || !usuario) return;
    const qtd = Math.max(1, Math.min(30, Number(qtdDadoCustom) || 1));
    const faces = Math.max(2, Math.min(1000, Number(facesDadoCustom) || 20));
    const bonus = Number(bonusDadoCustom) || 0;
    const sinal = bonus === 0 ? '' : bonus > 0 ? `+${bonus}` : `${bonus}`;
    const nomeAutor =
      usuario.papel === 'MESTRE'
        ? `Mestre (${usuario.nome})`
        : nomePersonagem.trim()
        ? `${nomePersonagem} (${usuario.nome})`
        : usuario.nome;
    const rotulo = rotuloDadoCustom.trim() || `Rolagem Livre (${qtd}d${faces}${sinal})`;

    await rolarExpressaoNaMesa(nomeAutor, rotulo, `${qtd}d${faces}${sinal}`);
    setRotuloDadoCustom('');
  };

  // Limpar Todo o Histórico de Rolagens
  const handleLimparHistoricoRolagens = async () => {
    if (!campanha) return;
    const maiorIdAtual = rolagens.reduce(
      (max, r) => (r.id && r.id > max ? r.id : max),
      corteRolagensIdRef.current
    );
    corteRolagensIdRef.current = maiorIdAtual;
    ultimaRolagemIdRef.current = null;
    setRolagens([]);
    setAlertaRolagem(null);

    try {
      await fetch(`${API_BASE_URL}/mesas/${campanha.id}/rolagens`, {
        method: 'DELETE',
      });
    } catch (e) {
      console.error(e);
    }
  };

  // ==================== TEMAS VISUAIS POR PAPEL ====================
  const ehMestre = usuario?.papel === 'MESTRE';

  const tema = ehMestre
    ? {
        fundoPagina:
          'min-h-screen bg-[#060d1f] text-amber-50 relative overflow-x-hidden selection:bg-amber-500 selection:text-slate-950',
        headerBg:
          'sticky top-0 z-30 border-b border-amber-500/35 bg-[#071129]/95 px-4 py-3 backdrop-blur shadow-[0_4px_24px_rgba(30,64,175,0.28)]',
        cardBg: 'border-blue-800/70 bg-[#0b1736]/80 shadow-[0_0_25px_rgba(29,78,216,0.12)]',
        subCardBg: 'border-blue-900/70 bg-[#060d1f]/90',
        inputBg:
          'border-blue-800/80 bg-[#050b1a] text-amber-50 focus:border-amber-400 focus:outline-none',
        btnPrimario:
          'bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 text-slate-950 font-black hover:from-amber-400 hover:to-yellow-400 shadow-[0_0_15px_rgba(245,158,11,0.35)]',
        btnSecundario:
          'border border-amber-500/40 bg-blue-950/70 text-amber-200 hover:border-amber-400 hover:bg-blue-900/80',
        tabAtiva:
          'bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 shadow-[0_0_14px_rgba(245,158,11,0.35)]',
        tabInativa:
          'border border-blue-900/60 bg-[#0b1736]/70 text-blue-200 hover:border-amber-500/40 hover:text-amber-300',
        badgeDestaque: 'border-amber-400/50 bg-blue-950/80 text-amber-300',
        textoDestaque: 'text-amber-400',
        bordaDestaque: 'border-amber-500/60',
      }
    : {
        fundoPagina:
          'min-h-screen bg-[#050505] text-amber-50 relative overflow-x-hidden selection:bg-amber-500 selection:text-black',
        headerBg:
          'sticky top-0 z-30 border-b border-amber-500/30 bg-[#080808]/95 px-4 py-3 backdrop-blur shadow-[0_4px_24px_rgba(245,158,11,0.12)]',
        cardBg: 'border-amber-500/25 bg-[#0e0e0e]/90 shadow-[0_0_25px_rgba(245,158,11,0.06)]',
        subCardBg: 'border-zinc-800/90 bg-[#070707]',
        inputBg:
          'border-zinc-800 bg-[#050505] text-amber-50 focus:border-amber-400 focus:outline-none',
        btnPrimario:
          'bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 text-black font-black hover:from-amber-400 hover:to-yellow-400 shadow-[0_0_15px_rgba(245,158,11,0.3)]',
        btnSecundario:
          'border border-amber-500/35 bg-zinc-900 text-amber-300 hover:border-amber-400 hover:bg-zinc-800',
        tabAtiva:
          'bg-gradient-to-r from-amber-500 to-yellow-500 text-black shadow-[0_0_14px_rgba(245,158,11,0.3)]',
        tabInativa:
          'border border-zinc-800 bg-[#111111] text-zinc-400 hover:border-amber-500/40 hover:text-amber-300',
        badgeDestaque: 'border-amber-500/40 bg-amber-950/30 text-amber-300',
        textoDestaque: 'text-amber-400',
        bordaDestaque: 'border-amber-500/50',
      };

  const OrnamentosCantos = () => (
    <>
      <div
        className={`pointer-events-none fixed top-0 left-0 z-40 h-24 w-24 border-t-4 border-l-4 ${
          ehMestre
            ? 'border-amber-400 shadow-[inset_12px_12px_28px_rgba(37,99,235,0.45)]'
            : 'border-amber-500 shadow-[inset_10px_10px_24px_rgba(245,158,11,0.22)]'
        }`}
      />
      <div
        className={`pointer-events-none fixed top-0 right-0 z-40 h-24 w-24 border-t-4 border-r-4 ${
          ehMestre
            ? 'border-amber-400 shadow-[inset_-12px_12px_28px_rgba(37,99,235,0.45)]'
            : 'border-amber-500 shadow-[inset_-10px_10px_24px_rgba(245,158,11,0.22)]'
        }`}
      />
      <div
        className={`pointer-events-none fixed bottom-0 left-0 z-40 h-24 w-24 border-b-4 border-l-4 ${
          ehMestre
            ? 'border-blue-500 shadow-[inset_12px_-12px_28px_rgba(245,158,11,0.35)]'
            : 'border-amber-500 shadow-[inset_10px_-10px_24px_rgba(245,158,11,0.22)]'
        }`}
      />
      <div
        className={`pointer-events-none fixed right-0 bottom-0 z-40 h-24 w-24 border-r-4 border-b-4 ${
          ehMestre
            ? 'border-blue-500 shadow-[inset_-12px_-12px_28px_rgba(245,158,11,0.35)]'
            : 'border-amber-500 shadow-[inset_-10px_-10px_24px_rgba(245,158,11,0.22)]'
        }`}
      />
    </>
  );

  // ==================== TELA 1: LOGIN / CADASTRO / ESQUECI SENHA ====================
  if (!usuario) {
    const loginEhMestre = papelAuth === 'MESTRE';
    return (
      <div
        className={`flex min-h-screen items-center justify-center p-4 transition-colors ${
          loginEhMestre ? 'bg-[#060d1f] text-amber-50' : 'bg-[#050505] text-amber-50'
        }`}
      >
        <div
          className={`w-full max-w-md rounded-2xl border p-8 shadow-2xl ${
            loginEhMestre
              ? 'border-amber-500/40 bg-[#0b1736]/90 shadow-[0_0_40px_rgba(37,99,235,0.25)]'
              : 'border-amber-500/30 bg-[#0d0d0d]/95 shadow-[0_0_40px_rgba(245,158,11,0.12)]'
          }`}
        >
          <div className="mb-6 text-center">
            <div
              className={`mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border text-xl font-black ${
                loginEhMestre
                  ? 'border-amber-400/60 bg-blue-950 text-amber-400'
                  : 'border-amber-500/50 bg-amber-950/30 text-amber-400'
              }`}
            >
              WDP
            </div>
            <h1 className="text-2xl font-black tracking-wide text-white">
              WHITE <span className="text-amber-400">DARK PLACE</span>
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              {modoRecuperar
                ? 'Responda sua pergunta secreta para cadastrar uma nova senha'
                : modoAuth === 'CADASTRAR'
                ? 'Crie sua conta para salvar fichas e campanhas'
                : 'Entre com seu login e senha para acessar a mesa'}
            </p>
          </div>

          {modoRecuperar ? (
            <form onSubmit={handleConfirmarNovaSenha} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-zinc-400">
                  Seu Login
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={loginAuth}
                    onChange={(e) => setLoginAuth(e.target.value)}
                    placeholder="Digite seu login"
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-amber-400 focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={handleBuscarPerguntaSecreta}
                    disabled={buscandoPergunta}
                    className="rounded-xl bg-zinc-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-zinc-700"
                  >
                    {buscandoPergunta ? '...' : 'Buscar'}
                  </button>
                </div>
              </div>

              {perguntaEncontrada && (
                <>
                  <div className="rounded-xl border border-amber-500/50 bg-amber-950/20 p-3">
                    <span className="block text-[10px] font-bold uppercase text-amber-400">
                      Pergunta Secreta Cadastrada:
                    </span>
                    <p className="mt-1 text-sm font-semibold text-white">{perguntaEncontrada}</p>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase text-zinc-400">
                      Sua Resposta Secreta
                    </label>
                    <input
                      type="text"
                      value={respostaSecreta}
                      onChange={(e) => setRespostaSecreta(e.target.value)}
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-amber-400 focus:outline-none"
                      required
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase text-zinc-400">
                      Nova Senha
                    </label>
                    <input
                      type="password"
                      value={novaSenhaRecuperada}
                      onChange={(e) => setNovaSenhaRecuperada(e.target.value)}
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-amber-400 focus:outline-none"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={carregandoAuth}
                    className="w-full rounded-xl bg-amber-500 py-3 text-sm font-black uppercase tracking-wider text-black hover:bg-amber-400 disabled:opacity-50"
                  >
                    {carregandoAuth ? 'Salvando...' : 'Redefinir Senha'}
                  </button>
                </>
              )}

              {erroAuth && (
                <p className="rounded-lg border border-red-900/50 bg-red-950/40 p-2.5 text-xs text-red-400">
                  {erroAuth}
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  setModoRecuperar(false);
                  setErroAuth('');
                }}
                className="block w-full text-center text-xs text-zinc-400 underline hover:text-white"
              >
                Voltar para o Login
              </button>
            </form>
          ) : (
            <>
              <div className="mb-5 grid grid-cols-2 rounded-xl bg-black/60 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setModoAuth('LOGIN');
                    setErroAuth('');
                    setSucessoAuth('');
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    modoAuth === 'LOGIN'
                      ? 'bg-amber-500 text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModoAuth('CADASTRAR');
                    setErroAuth('');
                    setSucessoAuth('');
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    modoAuth === 'CADASTRAR'
                      ? 'bg-amber-500 text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Cadastrar
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {modoAuth === 'CADASTRAR' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase text-zinc-400">
                      Nome / Apelido na Mesa
                    </label>
                    <input
                      type="text"
                      value={nomeAuth}
                      onChange={(e) => setNomeAuth(e.target.value)}
                      className="w-full rounded-xl border border-zinc-800 bg-black/70 px-3.5 py-2.5 text-sm focus:border-amber-400 focus:outline-none"
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-zinc-400">
                    Login
                  </label>
                  <input
                    type="text"
                    value={loginAuth}
                    onChange={(e) => setLoginAuth(e.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-black/70 px-3.5 py-2.5 text-sm focus:border-amber-400 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-zinc-400">
                    Senha
                  </label>
                  <input
                    type="password"
                    value={senhaAuth}
                    onChange={(e) => setSenhaAuth(e.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-black/70 px-3.5 py-2.5 text-sm focus:border-amber-400 focus:outline-none"
                    required
                  />
                </div>

                {modoAuth === 'CADASTRAR' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase text-zinc-400">
                        Pergunta Secreta (para recuperar senha)
                      </label>
                      <input
                        type="text"
                        value={perguntaSecreta}
                        onChange={(e) => setPerguntaSecreta(e.target.value)}
                        className="w-full rounded-xl border border-zinc-800 bg-black/70 px-3.5 py-2.5 text-sm focus:border-amber-400 focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase text-zinc-400">
                        Resposta Secreta
                      </label>
                      <input
                        type="text"
                        value={respostaSecreta}
                        onChange={(e) => setRespostaSecreta(e.target.value)}
                        placeholder="Ex: Kael"
                        className="w-full rounded-xl border border-zinc-800 bg-black/70 px-3.5 py-2.5 text-sm focus:border-amber-400 focus:outline-none"
                        required
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-zinc-400">
                    Entrar como:
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPapelAuth('JOGADOR')}
                      className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                        papelAuth === 'JOGADOR'
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-zinc-800 bg-black/60 text-zinc-400'
                      }`}
                    >
                      Jogador (Preto & Dourado)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPapelAuth('MESTRE')}
                      className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                        papelAuth === 'MESTRE'
                          ? 'border-amber-400 bg-blue-900/70 text-amber-300'
                          : 'border-zinc-800 bg-black/60 text-zinc-400'
                      }`}
                    >
                      Mestre (Azul & Dourado)
                    </button>
                  </div>
                </div>

                {erroAuth && (
                  <p className="rounded-lg border border-red-900/50 bg-red-950/40 p-2.5 text-xs text-red-400">
                    {erroAuth}
                  </p>
                )}

                {sucessoAuth && (
                  <p className="rounded-lg border border-emerald-900/50 bg-emerald-950/40 p-2.5 text-xs text-emerald-400">
                    {sucessoAuth}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={carregandoAuth}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 py-3 text-sm font-black uppercase tracking-wider text-black hover:from-amber-400 hover:to-yellow-400 disabled:opacity-50"
                >
                  {carregandoAuth
                    ? 'Conectando...'
                    : modoAuth === 'CADASTRAR'
                    ? 'Criar Conta e Entrar'
                    : 'Entrar no White Dark Place'}
                </button>

                {modoAuth === 'LOGIN' && (
                  <button
                    type="button"
                    onClick={() => {
                      setModoRecuperar(true);
                      setPerguntaEncontrada('');
                      setRespostaSecreta('');
                      setNovaSenhaRecuperada('');
                      setErroAuth('');
                      setSucessoAuth('');
                    }}
                    className="block w-full pt-1 text-center text-xs text-zinc-400 underline hover:text-amber-400"
                  >
                    Esqueci minha senha
                  </button>
                )}
              </form>
            </>
          )}
        </div>
      </div>
    );
  }

  // ==================== TELA 2: LOBBY & CAMPANHAS SALVAS ====================
  if (!campanha) {
    return (
      <div className={`${tema.fundoPagina} p-6`}>
        <OrnamentosCantos />

        <header
          className={`mx-auto mb-8 flex max-w-5xl items-center justify-between border-b pb-4 ${
            ehMestre ? 'border-amber-500/35' : 'border-amber-500/25'
          }`}
        >
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-black tracking-wide text-white">
              WHITE <span className="text-amber-400">DARK PLACE</span>
            </h1>
            <span
              className={`rounded-lg border px-2.5 py-0.5 text-[10px] font-black uppercase ${tema.badgeDestaque}`}
            >
              {ehMestre ? 'Modo Mestre' : 'Modo Jogador'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setAbertoPerfil(true)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold ${tema.btnSecundario}`}
            >
              <img
                src={
                  usuario.avatarUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(usuario.nome)}&background=d97706&color=000`
                }
                alt="Avatar"
                className="h-6 w-6 rounded-full object-cover"
              />
              <span>{usuario.nome}</span>
              <span className="text-amber-400">• Perfil</span>
            </button>
            <button
              onClick={handleSair}
              className={`rounded-xl px-3 py-1.5 text-xs ${tema.btnSecundario}`}
            >
              Sair
            </button>
          </div>
        </header>

        <section className={`mx-auto mb-8 max-w-5xl rounded-2xl border p-6 ${tema.cardBg}`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black uppercase tracking-wide text-amber-400">
                Minhas Campanhas Salvas ({campanhasSalvas.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Clique em qualquer campanha abaixo para entrar direto, sem precisar digitar o código novamente.
              </p>
            </div>
          </div>

          {campanhasSalvas.length === 0 ? (
            <div className={`rounded-xl border p-6 text-center text-xs text-zinc-400 ${tema.subCardBg}`}>
              Você ainda não entrou em nenhuma campanha. Entre com um código abaixo ou crie uma mesa e ela ficará salva aqui automaticamente!
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {campanhasSalvas.map((c) => (
                <div
                  key={c.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition hover:border-amber-400 ${tema.subCardBg}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${tema.badgeDestaque}`}
                      >
                        {c.codigoConvite}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-zinc-400">
                        {c.sistemaBase === 'SOMA_2D6' ? '2D6 • Última Evidência' : 'D20 Completo'}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-black text-white">{c.titulo}</h3>
                    {c.mestreNome && (
                      <p className="mt-0.5 text-xs text-zinc-400">Mestre: {c.mestreNome}</p>
                    )}
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => selecionarCampanha(c, usuario)}
                      className={`flex-1 rounded-xl py-2 text-xs uppercase tracking-wider ${tema.btnPrimario}`}
                    >
                      Entrar na Mesa
                    </button>
                    <button
                      type="button"
                      onClick={() => removerCampanhaDoHistorico(c.id)}
                      className="rounded-xl border border-zinc-800 px-2.5 py-2 text-xs text-zinc-400 hover:border-red-500 hover:text-red-400"
                      title="Remover da minha lista"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-2">
          <form onSubmit={handleEntrarCampanha} className={`rounded-2xl border p-6 ${tema.cardBg}`}>
            <h2 className="mb-2 text-lg font-bold text-white">Entrar com Novo Código</h2>
            <p className="mb-4 text-xs text-zinc-400">
              Na primeira vez, digite o código enviado pelo Mestre. Depois ela ficará salva acima.
            </p>
            <input
              type="text"
              placeholder="EX: A1B2C3"
              value={codigoEntrada}
              onChange={(e) => setCodigoEntrada(e.target.value.toUpperCase())}
              className={`mb-4 w-full rounded-xl border px-4 py-3 text-center font-mono text-lg tracking-widest uppercase ${tema.inputBg}`}
              required
            />
            <button
              type="submit"
              className={`w-full rounded-xl py-3 text-sm uppercase ${tema.btnPrimario}`}
            >
              Entrar e Salvar Campanha
            </button>
          </form>

          {ehMestre && (
            <form onSubmit={handleCriarCampanha} className={`rounded-2xl border p-6 ${tema.cardBg}`}>
              <h2 className="mb-2 text-lg font-bold text-white">Criar Nova Campanha</h2>
              <p className="mb-4 text-xs text-zinc-400">
                Inicie uma mesa como Mestre e gere o código de convite.
              </p>
              <input
                type="text"
                placeholder="Nome da Campanha"
                value={tituloNovaCampanha}
                onChange={(e) => setTituloNovaCampanha(e.target.value)}
                className={`mb-3 w-full rounded-xl border px-3.5 py-2.5 text-sm ${tema.inputBg}`}
                required
              />
              <select
                value={sistemaNovaCampanha}
                onChange={(e) =>
                  setSistemaNovaCampanha(e.target.value as 'SOMA_2D6' | 'MAIOR_D20')
                }
                className={`mb-4 w-full rounded-xl border px-3.5 py-2.5 text-sm ${tema.inputBg}`}
              >
                <option value="MAIOR_D20">Sistema D20 (Ficha Completa + Maior d20)</option>
                <option value="SOMA_2D6">Sistema 2D6 (A Última Evidência — Soma 2d6)</option>
              </select>
              <button
                type="submit"
                className={`w-full rounded-xl py-3 text-sm uppercase ${tema.btnPrimario}`}
              >
                Criar Mesa
              </button>
            </form>
          )}
        </div>

        {erroCampanha && (
          <p className="mx-auto mt-4 max-w-5xl text-center text-sm text-red-400">{erroCampanha}</p>
        )}

        {abertoPerfil && (
          <PerfilModal
            usuario={usuario}
            onAtualizar={(u) => setUsuario(u)}
            onFechar={() => setAbertoPerfil(false)}
          />
        )}
      </div>
    );
  }

  // Separa Jogadores de Monstros/NPCs criados pelo Mestre
  const personagensVisiveis = personagens.filter(
    (p) => !p.id || !idsExcluidosLocal.includes(p.id)
  );
  const fichasJogadores = personagensVisiveis.filter((p) => {
    const tipoStr = String((p as PersonagemDTO & { tipo?: string }).tipo || 'JOGADOR').toUpperCase();
    return tipoStr !== 'MONSTRO' && tipoStr !== 'NPC';
  });
  const fichasNpcsEMonstros = personagensVisiveis.filter((p) => {
    const tipoStr = String((p as PersonagemDTO & { tipo?: string }).tipo || '').toUpperCase();
    return tipoStr === 'MONSTRO' || tipoStr === 'NPC';
  });

  const alvoSelecionado = fichasNpcsEMonstros.find((m) => m.id === alvoSelecionadoId) || null;
  const ehSistemaD20 = campanha.sistemaBase !== 'SOMA_2D6';

  // Cálculos ao vivo de pontos distribuídos do jogador atual
  const pontosAtributosUsados = calcularPontosAtributosUsados(
    ehSistemaD20,
    atributos,
    atributos2d6
  );
  const pontosPericiasUsados = calcularPontosPericiasUsados(ehSistemaD20, pericias);

  // ==================== TELA 3: MESA ATIVA (WHITE DARK PLACE) ====================
  return (
    <div className={tema.fundoPagina}>
      <OrnamentosCantos />

      {/* BANNER FLUTUANTE DE ROLAGEM NO TOPO */}
      {alertaRolagem && (
        <div
          className={`fixed top-4 right-4 left-4 z-50 mx-auto max-w-lg rounded-2xl border-2 p-4 backdrop-blur ${
            ehMestre
              ? 'border-amber-400 bg-[#08132e]/95 shadow-[0_0_28px_rgba(245,158,11,0.45)]'
              : 'border-amber-500 bg-[#0c0c0c]/95 shadow-[0_0_28px_rgba(245,158,11,0.4)]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="rounded bg-amber-500 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-black">
              Nova Rolagem de Dado
            </span>
            <button
              onClick={() => setAlertaRolagem(null)}
              className="text-xs text-zinc-400 hover:text-white"
            >
              ✕
            </button>
          </div>
          <p className="mt-1.5 text-sm font-bold text-white">
            {alertaRolagem.autor}{' '}
            <span className="font-normal text-zinc-300">rolou {alertaRolagem.descricao}</span>
          </p>
          <p className="mt-1 font-mono text-xl font-black text-amber-400">
            {alertaRolagem.resultado}
          </p>
        </div>
      )}

      {/* CABEÇALHO SUPERIOR */}
      <header className={tema.headerBg}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-lg font-black tracking-wide text-white">
              WHITE <span className="text-amber-400">DARK PLACE</span>
            </span>
            <span className="hidden text-zinc-600 sm:inline">|</span>
            <span className="text-sm font-bold text-amber-100">{campanha.titulo}</span>
            <span
              className={`rounded-lg border px-2.5 py-0.5 font-mono text-xs font-bold ${tema.badgeDestaque}`}
            >
              Código: {campanha.codigoConvite}
            </span>
            <span
              className={`rounded-lg border px-2 py-0.5 text-[10px] font-black uppercase ${
                ehMestre
                  ? 'border-blue-400/50 bg-blue-900/70 text-amber-300'
                  : 'border-amber-500/40 bg-zinc-900 text-amber-400'
              }`}
            >
              {ehMestre ? 'Mestre' : 'Jogador'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setAbertoPerfil(true)}
              className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold ${tema.btnSecundario}`}
            >
              <img
                src={
                  usuario.avatarUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(usuario.nome)}&background=d97706&color=000`
                }
                alt="Perfil"
                className="h-6 w-6 rounded-full object-cover"
              />
              <span>{usuario.nome}</span>
              <span className="text-amber-400">• Perfil</span>
            </button>
            <button
              onClick={() => setAbaAtiva('CAMPANHAS')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${tema.btnSecundario}`}
            >
              Campanhas ({campanhasSalvas.length})
            </button>
          </div>
        </div>
      </header>

      {/* LAYOUT PRINCIPAL */}
      <div className="mx-auto grid max-w-7xl gap-6 p-4 lg:grid-cols-12">
        <main className="space-y-4 lg:col-span-8">
          <div
            className={`flex flex-wrap gap-2 border-b pb-3 ${
              ehMestre ? 'border-blue-900/70' : 'border-zinc-800'
            }`}
          >
            {!ehMestre && (
              <button
                onClick={() => setAbaAtiva('FICHA')}
                className={`rounded-xl px-4 py-2 text-xs font-bold uppercase transition ${
                  abaAtiva === 'FICHA' ? tema.tabAtiva : tema.tabInativa
                }`}
              >
                Minha Ficha
              </button>
            )}
            <button
              onClick={() => setAbaAtiva('JOGADORES')}
              className={`rounded-xl px-4 py-2 text-xs font-bold uppercase transition ${
                abaAtiva === 'JOGADORES' ? tema.tabAtiva : tema.tabInativa
              }`}
            >
              {ehMestre ? 'Fichas & Monstros' : 'Grupo & Encontros'}
            </button>
            <button
              onClick={() => setAbaAtiva('PISTAS')}
              className={`rounded-xl px-4 py-2 text-xs font-bold uppercase transition ${
                abaAtiva === 'PISTAS' ? tema.tabAtiva : tema.tabInativa
              }`}
            >
              Pistas ({pistas.length})
            </button>
            <button
              onClick={() => setAbaAtiva('COMPENDIO')}
              className={`rounded-xl px-4 py-2 text-xs font-bold uppercase transition ${
                abaAtiva === 'COMPENDIO' ? tema.tabAtiva : tema.tabInativa
              }`}
            >
              Compêndio ({compendio.length})
            </button>
            <button
              onClick={() => setAbaAtiva('CAMPANHAS')}
              className={`rounded-xl px-4 py-2 text-xs font-bold uppercase transition ${
                abaAtiva === 'CAMPANHAS' ? tema.tabAtiva : tema.tabInativa
              }`}
            >
              Campanhas ({campanhasSalvas.length})
            </button>
          </div>

          {/* PAINEL DE COMBATE RÁPIDO PARA JOGADOR QUANDO HÁ ALVO SELECIONADO */}
          {!ehMestre && alvoSelecionado && (
            <div className="rounded-2xl border-2 border-amber-500/70 bg-amber-950/20 p-4 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                    Alvo Selecionado em Combate
                  </span>
                  <h3 className="text-base font-black text-white">
                    {alvoSelecionado.nome}{' '}
                    <span className="text-xs font-semibold text-zinc-300">
                      (PV: {alvoSelecionado.pvAtual}/{alvoSelecionado.pvMax})
                    </span>
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAlvoSelecionadoId(null)}
                  className="rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-bold text-zinc-400 hover:text-white"
                >
                  Limpar Alvo ✕
                </button>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[10px] font-bold uppercase text-zinc-400">
                    Perícia de Ataque
                  </label>
                  <select
                    value={periciaAtaqueJogador}
                    onChange={(e) => setPericiaAtaqueJogador(e.target.value)}
                    className={`w-full rounded-xl border px-2.5 py-2 text-xs font-bold ${tema.inputBg}`}
                  >
                    {(ehSistemaD20 ? Object.keys(pericias) : PERICIAS_2D6).map((nomeP) => {
                      const val = pericias[nomeP] ?? 0;
                      return (
                        <option key={nomeP} value={nomeP}>
                          {nomeP} ({val >= 0 ? `+${val}` : val})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="flex items-end sm:col-span-3">
                  <button
                    type="button"
                    onClick={() => {
                      const bonus = pericias[periciaAtaqueJogador] ?? 0;
                      const atrChave = obterAtributoDaPericiaD20(periciaAtaqueJogador);
                      const qtdDados = ehSistemaD20 ? Math.max(1, atributos[atrChave] || 1) : 1;
                      rolarTeste(
                        `Ataque (${periciaAtaqueJogador}) contra ${alvoSelecionado.nome}`,
                        bonus,
                        qtdDados
                      );
                    }}
                    className={`w-full rounded-xl py-2 text-xs uppercase ${tema.btnPrimario}`}
                  >
                    1. Rolar Acerto
                  </button>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[10px] font-bold uppercase text-zinc-400">
                    Dano
                  </label>
                  <input
                    type="text"
                    value={formulaDanoJogador}
                    onChange={(e) => setFormulaDanoJogador(e.target.value)}
                    placeholder="1d8+2"
                    className={`w-full rounded-xl border px-2.5 py-2 text-center text-xs font-bold ${tema.inputBg}`}
                  />
                </div>

                <div className="flex items-end sm:col-span-3">
                  <button
                    type="button"
                    onClick={async () => {
                      const autor = nomePersonagem.trim()
                        ? `${nomePersonagem} (${usuario.nome})`
                        : usuario.nome;
                      const danoCausado = await rolarExpressaoNaMesa(
                        autor,
                        `Dano em ${alvoSelecionado.nome}`,
                        formulaDanoJogador
                      );
                      await handleAlterarPvEntidade(
                        alvoSelecionado as PersonagemDTO & Record<string, unknown>,
                        -danoCausado
                      );
                    }}
                    className="w-full rounded-xl bg-red-600 py-2 text-xs font-black uppercase text-white hover:bg-red-700"
                  >
                    2. Rolar & Causar Dano
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ABA CAMPANHAS (TROCA RÁPIDA COM 1 CLIQUE) */}
          {abaAtiva === 'CAMPANHAS' && (
            <div className={`space-y-6 rounded-2xl border p-5 ${tema.cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-black uppercase text-amber-400">
                    Campanhas Salvas
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Troque de campanha com 1 clique ou entre em uma nova sem perder as anteriores.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => selecionarCampanha(null)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold ${tema.btnSecundario}`}
                >
                  Ir para Lobby Geral
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {campanhasSalvas.map((c) => {
                  const ehAtual = c.id === campanha.id;
                  return (
                    <div
                      key={c.id}
                      className={`rounded-xl border p-4 ${
                        ehAtual ? `border-2 ${tema.bordaDestaque} ${tema.subCardBg}` : tema.subCardBg
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${tema.badgeDestaque}`}
                        >
                          {c.codigoConvite}
                        </span>
                        {ehAtual && (
                          <span className="rounded bg-amber-500 px-2 py-0.5 text-[10px] font-black uppercase text-black">
                            Mesa Atual
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-base font-black text-white">{c.titulo}</h3>
                      <p className="text-xs text-zinc-400">
                        {c.sistemaBase === 'SOMA_2D6'
                          ? 'Sistema 2D6 (A Última Evidência)'
                          : 'Sistema D20 Completo'}
                        {c.mestreNome ? ` • Mestre: ${c.mestreNome}` : ''}
                      </p>
                      <div className="mt-3 flex gap-2">
                        {!ehAtual && (
                          <button
                            type="button"
                            onClick={() => selecionarCampanha(c, usuario)}
                            className={`flex-1 rounded-xl py-2 text-xs uppercase ${tema.btnPrimario}`}
                          >
                            Entrar Agora
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removerCampanhaDoHistorico(c.id)}
                          className="rounded-xl border border-zinc-800 px-3 py-2 text-xs text-zinc-400 hover:border-red-500 hover:text-red-400"
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-4 border-t border-zinc-800/80 pt-4 md:grid-cols-2">
                <form onSubmit={handleEntrarCampanha} className="space-y-2">
                  <label className="block text-xs font-bold uppercase text-amber-300">
                    Entrar em outra mesa (Código)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="EX: A1B2C3"
                      value={codigoEntrada}
                      onChange={(e) => setCodigoEntrada(e.target.value.toUpperCase())}
                      className={`flex-1 rounded-xl border px-3 py-2 font-mono text-xs uppercase ${tema.inputBg}`}
                      required
                    />
                    <button
                      type="submit"
                      className={`rounded-xl px-4 py-2 text-xs uppercase ${tema.btnPrimario}`}
                    >
                      Entrar
                    </button>
                  </div>
                </form>

                {ehMestre && (
                  <form onSubmit={handleCriarCampanha} className="space-y-2">
                    <label className="block text-xs font-bold uppercase text-amber-300">
                      Criar nova campanha
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        placeholder="Título da campanha"
                        value={tituloNovaCampanha}
                        onChange={(e) => setTituloNovaCampanha(e.target.value)}
                        className={`flex-1 rounded-xl border px-3 py-2 text-xs ${tema.inputBg}`}
                        required
                      />
                      <select
                        value={sistemaNovaCampanha}
                        onChange={(e) =>
                          setSistemaNovaCampanha(e.target.value as 'SOMA_2D6' | 'MAIOR_D20')
                        }
                        className={`rounded-xl border px-2.5 py-2 text-xs ${tema.inputBg}`}
                      >
                        <option value="MAIOR_D20">D20</option>
                        <option value="SOMA_2D6">2D6</option>
                      </select>
                      <button
                        type="submit"
                        className={`rounded-xl px-4 py-2 text-xs uppercase ${tema.btnPrimario}`}
                      >
                        Criar
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* ABA 1: MINHA FICHA (JOGADOR) */}
          {abaAtiva === 'FICHA' && !ehMestre && (
            <div className={`space-y-6 rounded-2xl border p-5 ${tema.cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    {ehSistemaD20
                      ? 'Ficha de Personagem (Sistema D20 Completo)'
                      : 'Ficha — A Última Evidência (Sistema 2D6)'}
                  </h2>
                  {feedbackFicha && (
                    <p
                      className={`mt-1 text-xs font-semibold ${
                        feedbackFicha.startsWith('Erro') ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {feedbackFicha}
                    </p>
                  )}
                </div>
                <button
                  onClick={handleSalvarFicha}
                  disabled={salvandoFicha}
                  className={`rounded-xl px-4 py-2 text-xs uppercase disabled:opacity-50 ${tema.btnPrimario}`}
                >
                  {salvandoFicha ? 'Salvando...' : 'Salvar Ficha na Mesa'}
                </button>
              </div>

              {/* BARRA DE PONTOS DE DISTRIBUIÇÃO & LIMITES DO MESTRE */}
              {regrasMesa.ativo && (
                <div className="grid gap-3 rounded-2xl border border-amber-500/40 bg-amber-950/15 p-3.5 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-black/60 px-3 py-2">
                    <div>
                      <span className="block text-[10px] font-black uppercase text-amber-400">
                        Pontos de Atributos
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        Máx. por atributo: {regrasMesa.maxPorAtributo}
                      </span>
                    </div>
                    <div className="text-right">
                      <span
                        className={`font-mono text-sm font-black ${
                          pontosAtributosUsados === regrasMesa.totalPontosAtributos
                            ? 'text-emerald-400'
                            : pontosAtributosUsados > regrasMesa.totalPontosAtributos
                            ? 'text-red-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {pontosAtributosUsados} / {regrasMesa.totalPontosAtributos}
                      </span>
                      <span className="block text-[10px] text-zinc-400">
                        {regrasMesa.totalPontosAtributos - pontosAtributosUsados >= 0
                          ? `Restam ${regrasMesa.totalPontosAtributos - pontosAtributosUsados}`
                          : `Excedeu ${pontosAtributosUsados - regrasMesa.totalPontosAtributos}`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-black/60 px-3 py-2">
                    <div>
                      <span className="block text-[10px] font-black uppercase text-amber-400">
                        Pontos de Perícias
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        Máx. por perícia: +{regrasMesa.maxPorPericia}
                      </span>
                    </div>
                    <div className="text-right">
                      <span
                        className={`font-mono text-sm font-black ${
                          pontosPericiasUsados === regrasMesa.totalPontosPericias
                            ? 'text-emerald-400'
                            : pontosPericiasUsados > regrasMesa.totalPontosPericias
                            ? 'text-red-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {pontosPericiasUsados} / {regrasMesa.totalPontosPericias}
                      </span>
                      <span className="block text-[10px] text-zinc-400">
                        {regrasMesa.totalPontosPericias - pontosPericiasUsados >= 0
                          ? `Restam ${regrasMesa.totalPontosPericias - pontosPericiasUsados}`
                          : `Excedeu ${pontosPericiasUsados - regrasMesa.totalPontosPericias}`}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* FOTO / RETRATO DO PERSONAGEM + IDENTIFICAÇÃO */}
              <div className={`flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center ${tema.subCardBg}`}>
                <div className="flex flex-col items-center gap-2">
                  <img
                    src={
                      fotoPersonagemUrl ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(
                        nomePersonagem || usuario.nome
                      )}&background=18181b&color=fbbf24&size=160`
                    }
                    alt="Foto do Personagem"
                    className="h-24 w-24 rounded-2xl border-2 border-amber-500/60 object-cover shadow-lg"
                  />
                  <label className={`cursor-pointer rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase ${tema.btnSecundario}`}>
                    Enviar Foto
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const base64 = await redimensionarImagemParaBase64(file);
                          setFotoPersonagemUrl(base64);
                        } catch {
                          // ignora
                        }
                      }}
                    />
                  </label>
                </div>

                <div className="flex-1 space-y-2.5">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-amber-400">
                      URL da Foto do Personagem (ou envie o arquivo ao lado)
                    </label>
                    <input
                      type="text"
                      placeholder="https://... (cole o link da imagem do personagem)"
                      value={fotoPersonagemUrl}
                      onChange={(e) => setFotoPersonagemUrl(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-xs ${tema.inputBg}`}
                    />
                  </div>

                  {ehSistemaD20 ? (
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-amber-400">
                          Nome
                        </label>
                        <input
                          type="text"
                          placeholder="Nome do Personagem"
                          value={nomePersonagem}
                          onChange={(e) => setNomePersonagem(e.target.value)}
                          className={`w-full rounded-xl border px-3 py-2 text-sm ${tema.inputBg}`}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-amber-400">
                          Classe
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: Combatente / Ocultista"
                          value={classePersonagem}
                          onChange={(e) => setClassePersonagem(e.target.value)}
                          className={`w-full rounded-xl border px-3 py-2 text-sm ${tema.inputBg}`}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-amber-400">
                          Nível
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: Nível 10 / 50%"
                          value={nivelPersonagem}
                          onChange={(e) => setNivelPersonagem(e.target.value)}
                          className={`w-full rounded-xl border px-3 py-2 text-sm ${tema.inputBg}`}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="Nome do Investigador / Personagem"
                        value={nomePersonagem}
                        onChange={(e) => setNomePersonagem(e.target.value)}
                        className={`rounded-xl border px-3.5 py-2 text-sm ${tema.inputBg}`}
                      />
                      <input
                        type="text"
                        placeholder="Ocupação / Arquétipo / Origem"
                        value={classePersonagem}
                        onChange={(e) => setClassePersonagem(e.target.value)}
                        className={`rounded-xl border px-3.5 py-2 text-sm ${tema.inputBg}`}
                      />
                    </div>
                  )}
                </div>
              </div>

              {ehSistemaD20 && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-amber-400">
                      Trilha
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Aniquilador / Graduado"
                      value={trilhaPersonagem}
                      onChange={(e) => setTrilhaPersonagem(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${tema.inputBg}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-amber-400">
                      Gênese
                    </label>
                    <input
                      type="text"
                      placeholder="Origem / Linhagem"
                      value={genesePersonagem}
                      onChange={(e) => setGenesePersonagem(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${tema.inputBg}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-amber-400">
                      Modificações
                    </label>
                    <input
                      type="text"
                      placeholder="Alterações / Cicatrizes"
                      value={modificacoesPersonagem}
                      onChange={(e) => setModificacoesPersonagem(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${tema.inputBg}`}
                    />
                  </div>
                </div>
              )}

              {/* PONTOS DE VIDA / PONTOS DE ESFORÇO / SANIDADE */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className={`rounded-xl border p-3 ${tema.subCardBg}`}>
                  <span className="text-xs font-bold text-red-400">➖ PONTOS VIDA (PV)</span>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="number"
                      value={pvAtual}
                      onChange={(e) => setPvAtual(Number(e.target.value))}
                      className="w-full rounded bg-zinc-900 px-2 py-1 text-center font-bold"
                    />
                    <span>/</span>
                    <input
                      type="number"
                      value={pvMax}
                      onChange={(e) => setPvMax(Number(e.target.value))}
                      className="w-full rounded bg-zinc-900 px-2 py-1 text-center"
                    />
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${tema.subCardBg}`}>
                  <span className="text-xs font-bold text-amber-400">➖ PONTOS ESFORÇO (PE)</span>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="number"
                      value={peAtual}
                      onChange={(e) => setPeAtual(Number(e.target.value))}
                      className="w-full rounded bg-zinc-900 px-2 py-1 text-center font-bold"
                    />
                    <span>/</span>
                    <input
                      type="number"
                      value={peMax}
                      onChange={(e) => setPeMax(Number(e.target.value))}
                      className="w-full rounded bg-zinc-900 px-2 py-1 text-center"
                    />
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${tema.subCardBg}`}>
                  <span className="text-xs font-bold text-sky-400">➖ SANIDADE (SAN)</span>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="number"
                      value={sanAtual}
                      onChange={(e) => setSanAtual(Number(e.target.value))}
                      className="w-full rounded bg-zinc-900 px-2 py-1 text-center font-bold"
                    />
                    <span>/</span>
                    <input
                      type="number"
                      value={sanMax}
                      onChange={(e) => setSanMax(Number(e.target.value))}
                      className="w-full rounded bg-zinc-900 px-2 py-1 text-center"
                    />
                  </div>
                </div>
              </div>

              {/* ATRIBUTOS: D20 vs 2D6 */}
              {ehSistemaD20 ? (
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                    ATRIBUTOS (base 1 • máximo {regrasMesa.maxPorAtributo} definido pelo Mestre)
                  </h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {(['FOR', 'VIG', 'AGI', 'INT', 'DOM'] as ChaveAtributoD20[]).map((attr) => (
                      <div
                        key={attr}
                        className={`flex flex-col items-center rounded-xl border p-3 ${tema.subCardBg}`}
                      >
                        <span className="text-xs font-black uppercase text-amber-300">{attr}</span>
                        <input
                          type="number"
                          min={0}
                          max={regrasMesa.ativo ? regrasMesa.maxPorAtributo : 20}
                          value={atributos[attr]}
                          onChange={(e) => {
                            let val = Number(e.target.value);
                            if (regrasMesa.ativo) {
                              val = Math.min(regrasMesa.maxPorAtributo, Math.max(0, val));
                            }
                            setAtributos((prev) => ({ ...prev, [attr]: val }));
                          }}
                          className="my-1.5 w-16 rounded-lg border border-zinc-800 bg-zinc-900 py-1 text-center text-lg font-black text-white"
                        />
                        <button
                          type="button"
                          onClick={() => rolarTeste(`Atributo ${attr}`, 0, atributos[attr])}
                          className={`w-full rounded-lg py-1 text-[11px] ${tema.btnPrimario}`}
                        >
                          Rolar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                    ATRIBUTOS — A ÚLTIMA EVIDÊNCIA (máximo {regrasMesa.maxPorAtributo} definido pelo Mestre)
                  </h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {(
                      ['Corpo', 'Intelecto', 'Instinto', 'Presenca', 'Vontade'] as ChaveAtributo2D6[]
                    ).map((attr) => (
                      <div
                        key={attr}
                        className={`flex flex-col items-center rounded-xl border p-3 ${tema.subCardBg}`}
                      >
                        <span className="text-xs font-black uppercase text-amber-300">
                          {LABELS_ATRIBUTOS_2D6[attr]}
                        </span>
                        <input
                          type="number"
                          min={-2}
                          max={regrasMesa.ativo ? regrasMesa.maxPorAtributo : 10}
                          value={atributos2d6[attr]}
                          onChange={(e) => {
                            let val = Number(e.target.value);
                            if (regrasMesa.ativo) {
                              val = Math.min(regrasMesa.maxPorAtributo, val);
                            }
                            setAtributos2d6((prev) => ({
                              ...prev,
                              [attr]: val,
                            }));
                          }}
                          className="my-1.5 w-16 rounded-lg border border-zinc-800 bg-zinc-900 py-1 text-center text-lg font-black text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            rolarTeste(
                              `Atributo ${LABELS_ATRIBUTOS_2D6[attr]}`,
                              atributos2d6[attr],
                              2
                            )
                          }
                          className={`w-full rounded-lg py-1 text-[11px] ${tema.btnPrimario}`}
                        >
                          Rolar 2d6
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PERÍCIAS: COMPLETA AGRUPADA (D20) OU SISTEMA 2D6 */}
              {ehSistemaD20 ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                      Perícias por Atributo (máx. +{regrasMesa.maxPorPericia} por perícia)
                    </h3>
                    <input
                      type="text"
                      placeholder="Filtrar perícia (ex: Ocultismo, Luta...)"
                      value={filtroPericia}
                      onChange={(e) => setFiltroPericia(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-1.5 text-xs sm:w-64 ${tema.inputBg}`}
                    />
                  </div>

                  {GRUPOS_PERICIAS_D20.map((grupo) => {
                    const itensFiltrados = grupo.itens.filter((nomeP) =>
                      nomeP.toLowerCase().includes(filtroPericia.trim().toLowerCase())
                    );
                    if (itensFiltrados.length === 0) return null;

                    return (
                      <div
                        key={grupo.titulo}
                        className={`space-y-2 rounded-2xl border p-4 ${tema.subCardBg}`}
                      >
                        <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
                          <h4 className={`text-xs font-black uppercase tracking-wider ${grupo.cor}`}>
                            *{grupo.titulo}* ({grupo.atributo}: {atributos[grupo.atributo]}d20)
                          </h4>
                          <span className="text-[10px] text-zinc-500">
                            {itensFiltrados.length} perícia(s)
                          </span>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                          {itensFiltrados.map((nomePericia) => {
                            const valor = pericias[nomePericia] ?? 0;
                            const qtdDadosAtributo = Math.max(1, atributos[grupo.atributo] || 1);

                            return (
                              <div
                                key={nomePericia}
                                className="flex items-center justify-between gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/70 px-2.5 py-2"
                              >
                                <span
                                  className="truncate text-xs font-semibold text-zinc-200"
                                  title={nomePericia}
                                >
                                  {nomePericia}
                                </span>
                                <div className="flex shrink-0 items-center gap-1">
                                  <input
                                    type="number"
                                    min={0}
                                    max={regrasMesa.ativo ? regrasMesa.maxPorPericia : 50}
                                    value={valor}
                                    onChange={(e) => {
                                      let val = Number(e.target.value);
                                      if (regrasMesa.ativo) {
                                        val = Math.min(regrasMesa.maxPorPericia, Math.max(0, val));
                                      }
                                      setPericias((prev) => ({
                                        ...prev,
                                        [nomePericia]: val,
                                      }));
                                    }}
                                    className="w-12 rounded border border-zinc-800 bg-zinc-950 px-1 py-1 text-center text-xs font-bold text-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      rolarTeste(
                                        `${nomePericia} (${grupo.atributo})`,
                                        valor,
                                        qtdDadosAtributo
                                      )
                                    }
                                    className={`rounded-lg px-2 py-1 text-[10px] ${tema.btnPrimario}`}
                                  >
                                    Rolar
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                      Perícias — A Última Evidência (máx. +{regrasMesa.maxPorPericia} por perícia)
                    </h3>
                    <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                      {PERICIAS_2D6.map((nomePericia) => {
                        const valor = pericias[nomePericia] ?? 0;
                        return (
                          <div
                            key={nomePericia}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2 ${tema.subCardBg}`}
                          >
                            <span className="text-xs font-semibold">{nomePericia}</span>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={regrasMesa.ativo ? regrasMesa.maxPorPericia : 20}
                                value={valor}
                                onChange={(e) => {
                                  let val = Number(e.target.value);
                                  if (regrasMesa.ativo) {
                                    val = Math.min(regrasMesa.maxPorPericia, Math.max(0, val));
                                  }
                                  setPericias((prev) => ({
                                    ...prev,
                                    [nomePericia]: val,
                                  }));
                                }}
                                className="w-14 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-1 text-center text-xs font-bold"
                              />
                              <button
                                type="button"
                                onClick={() => rolarTeste(`Perícia ${nomePericia}`, valor, 2)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] ${tema.btnPrimario}`}
                              >
                                Rolar
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-black uppercase tracking-wider text-amber-300">
                      Magias & Rituais (Boas, Profanas, Proteção, Cura, Ataque, Invocação)
                    </label>
                    <textarea
                      rows={3}
                      value={magias2d6}
                      onChange={(e) => setMagias2d6(e.target.value)}
                      placeholder="Liste suas magias, tipo (Cura, Proteção, Profana, Ataque...) e efeito/dano..."
                      className={`w-full rounded-xl border p-3 text-xs ${tema.inputBg}`}
                    />
                  </div>
                </div>
              )}

              {/* SEÇÕES ESPECÍFICAS DA FICHA D20 */}
              {ehSistemaD20 && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-black uppercase tracking-wider text-amber-300">
                      PROFICIÊNCIAS
                    </label>
                    <textarea
                      rows={3}
                      value={proficiencias}
                      onChange={(e) => setProficiencias(e.target.value)}
                      placeholder="- Armas simples, proteções leves..."
                      className={`w-full rounded-xl border p-3 text-xs ${tema.inputBg}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-black uppercase tracking-wider text-amber-300">
                      PASSIVA
                    </label>
                    <textarea
                      rows={3}
                      value={passiva}
                      onChange={(e) => setPassiva(e.target.value)}
                      placeholder="- Efeitos passivos permanentes..."
                      className={`w-full rounded-xl border p-3 text-xs ${tema.inputBg}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-black uppercase tracking-wider text-amber-300">
                      HABILIDADES
                    </label>
                    <textarea
                      rows={4}
                      value={habilidades}
                      onChange={(e) => setHabilidades(e.target.value)}
                      placeholder="- Habilidades de classe, trilha e gênese..."
                      className={`w-full rounded-xl border p-3 text-xs ${tema.inputBg}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-black uppercase tracking-wider text-amber-300">
                      PODERES
                    </label>
                    <textarea
                      rows={4}
                      value={poderes}
                      onChange={(e) => setPoderes(e.target.value)}
                      placeholder="- Poderes, rituais ou técnicas especiais..."
                      className={`w-full rounded-xl border p-3 text-xs ${tema.inputBg}`}
                    />
                  </div>
                </div>
              )}

              {/* INVENTÁRIO / EQUIPAMENTOS */}
              <div>
                <h3 className="mb-2 text-xs font-black uppercase tracking-wider text-amber-300">
                  INVENTÁRIO & EQUIPAMENTOS
                </h3>
                <div className="mb-3 flex flex-wrap gap-2">
                  <input
                    type="text"
                    placeholder="Nome do item / arma"
                    value={novoItemNome}
                    onChange={(e) => setNovoItemNome(e.target.value)}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs ${tema.inputBg}`}
                  />
                  <input
                    type="text"
                    placeholder="Dano / Efeito / Espaços"
                    value={novoItemDetalhes}
                    onChange={(e) => setNovoItemDetalhes(e.target.value)}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs ${tema.inputBg}`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!novoItemNome.trim()) return;
                      setEquipamentos((prev) => [
                        ...prev,
                        { nome: novoItemNome.trim(), detalhes: novoItemDetalhes.trim() },
                      ]);
                      setNovoItemNome('');
                      setNovoItemDetalhes('');
                    }}
                    className={`rounded-xl px-4 py-2 text-xs font-bold ${tema.btnSecundario}`}
                  >
                    + Adicionar
                  </button>
                </div>
                <div className="space-y-1.5">
                  {equipamentos.map((item, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${tema.subCardBg}`}
                    >
                      <div>
                        <span className="font-bold text-white">- {item.nome}</span>
                        {item.detalhes && (
                          <span className="ml-2 text-zinc-400">({item.detalhes})</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEquipamentos((prev) => prev.filter((_, index) => index !== idx))
                        }
                        className="text-zinc-500 hover:text-red-400"
                      >
                        Remover
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* ANOTAÇÕES GERAIS */}
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Anotações Gerais / História
                </h3>
                <textarea
                  rows={3}
                  value={anotacoes}
                  onChange={(e) => setAnotacoes(e.target.value)}
                  placeholder="Anotações extras da sessão ou história do personagem..."
                  className={`w-full rounded-xl border p-3 text-xs ${tema.inputBg}`}
                />
              </div>
            </div>
          )}

          {/* ABA 2: PAINEL DO MESTRE (REGRAS + MONSTROS/NPCs + FICHAS) */}
          {abaAtiva === 'JOGADORES' && (
            <div className="space-y-6">
              {/* CONTROLE DE LIMITES E PONTOS DO MESTRE */}
              {ehMestre && (
                <form
                  onSubmit={handleSalvarRegrasMesa}
                  className={`space-y-3 rounded-2xl border p-5 ${tema.cardBg}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-black uppercase tracking-wide text-amber-400">
                        Regras de Distribuição & Limites da Mesa
                      </h2>
                      <p className="text-xs text-blue-200/80">
                        Defina quantos pontos os jogadores recebem para distribuir e o teto máximo por nível (ex.: Nível 10 = máx. +5 nas perícias, 27 pts para distribuir, 4 pts em atributos).
                      </p>
                    </div>
                    {feedbackRegras && (
                      <span
                        className={`text-xs font-semibold ${
                          feedbackRegras.startsWith('Erro') ? 'text-red-400' : 'text-emerald-400'
                        }`}
                      >
                        {feedbackRegras}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className={`rounded-xl border p-2.5 ${tema.subCardBg}`}>
                      <label className="block text-[10px] font-bold uppercase text-amber-300">
                        Pts Atributos (Distribuir)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={regrasMesa.totalPontosAtributos}
                        onChange={(e) =>
                          setRegrasMesa((prev) => ({
                            ...prev,
                            totalPontosAtributos: Number(e.target.value),
                          }))
                        }
                        className="mt-1 w-full bg-transparent text-base font-black text-white focus:outline-none"
                      />
                    </div>

                    <div className={`rounded-xl border p-2.5 ${tema.subCardBg}`}>
                      <label className="block text-[10px] font-bold uppercase text-amber-300">
                        Máx. por Atributo
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={regrasMesa.maxPorAtributo}
                        onChange={(e) =>
                          setRegrasMesa((prev) => ({
                            ...prev,
                            maxPorAtributo: Number(e.target.value),
                          }))
                        }
                        className="mt-1 w-full bg-transparent text-base font-black text-white focus:outline-none"
                      />
                    </div>

                    <div className={`rounded-xl border p-2.5 ${tema.subCardBg}`}>
                      <label className="block text-[10px] font-bold uppercase text-emerald-300">
                        Pts Perícias (Distribuir)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={regrasMesa.totalPontosPericias}
                        onChange={(e) =>
                          setRegrasMesa((prev) => ({
                            ...prev,
                            totalPontosPericias: Number(e.target.value),
                          }))
                        }
                        className="mt-1 w-full bg-transparent text-base font-black text-white focus:outline-none"
                      />
                    </div>

                    <div className={`rounded-xl border p-2.5 ${tema.subCardBg}`}>
                      <label className="block text-[10px] font-bold uppercase text-emerald-300">
                        Máx. por Perícia (Nível)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={regrasMesa.maxPorPericia}
                        onChange={(e) =>
                          setRegrasMesa((prev) => ({
                            ...prev,
                            maxPorPericia: Number(e.target.value),
                          }))
                        }
                        className="mt-1 w-full bg-transparent text-base font-black text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-amber-100">
                      <input
                        type="checkbox"
                        checked={regrasMesa.ativo}
                        onChange={(e) =>
                          setRegrasMesa((prev) => ({ ...prev, ativo: e.target.checked }))
                        }
                        className="h-4 w-4 accent-amber-500"
                      />
                      Aplicar limite rígido nos campos da ficha dos jogadores
                    </label>
                    <button
                      type="submit"
                      disabled={salvandoRegras}
                      className={`rounded-xl px-4 py-2 text-xs uppercase disabled:opacity-50 ${tema.btnPrimario}`}
                    >
                      {salvandoRegras ? 'Salvando...' : 'Salvar Regras da Mesa'}
                    </button>
                  </div>
                </form>
              )}

              {/* CRIADOR / EDITOR DE MONSTROS & NPCs COM FOTO */}
              {ehMestre && (
                <form
                  onSubmit={handleSalvarNpcOuMonstro}
                  className={`space-y-3 rounded-2xl border p-5 ${tema.cardBg}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-black uppercase tracking-wide text-amber-400">
                        {npcEditandoId
                          ? `Editando Ficha: ${npcNome}`
                          : 'Criador Rápido de Monstros & NPCs'}
                      </h2>
                      <p className="text-xs text-blue-200/80">
                        {npcTipo === 'NPC'
                          ? 'Adicione retrato, perícias de auxílio (ex: Medicina, Apoio) e dados de cura para ajudar os jogadores.'
                          : 'Adicione retrato, PV, Defesa e vários ataques para enfrentar os jogadores.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {feedbackNpc && (
                        <span
                          className={`text-xs font-semibold ${
                            feedbackNpc.startsWith('Erro') ? 'text-red-400' : 'text-emerald-400'
                          }`}
                        >
                          {feedbackNpc}
                        </span>
                      )}
                      {npcEditandoId && (
                        <button
                          type="button"
                          onClick={handleCancelarEdicaoNpc}
                          className={`rounded-lg px-3 py-1 text-xs font-bold ${tema.btnSecundario}`}
                        >
                          Cancelar Edição
                        </button>
                      )}
                    </div>
                  </div>

                  {/* FOTO DO MONSTRO / NPC + NOME + TIPO */}
                  <div className={`flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center ${tema.subCardBg}`}>
                    <div className="flex flex-col items-center gap-1.5">
                      <img
                        src={
                          npcFotoUrl ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            npcNome || (npcTipo === 'NPC' ? 'NPC' : 'Monstro')
                          )}&background=0f172a&color=fbbf24&size=128`
                        }
                        alt="Retrato Monstro/NPC"
                        className="h-16 w-16 rounded-xl border border-amber-400/50 object-cover"
                      />
                      <label className={`cursor-pointer rounded px-2 py-0.5 text-[10px] font-bold uppercase ${tema.btnSecundario}`}>
                        Foto
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const base64 = await redimensionarImagemParaBase64(file);
                              setNpcFotoUrl(base64);
                            } catch {
                              // ignora
                            }
                          }}
                        />
                      </label>
                    </div>

                    <div className="flex-1 space-y-2">
                      <div className="grid gap-2 sm:grid-cols-3">
                        <input
                          type="text"
                          placeholder={
                            npcTipo === 'NPC'
                              ? 'Nome do NPC (ex: Dra. Helena)'
                              : 'Nome do Monstro (ex: Aberração)'
                          }
                          value={npcNome}
                          onChange={(e) => setNpcNome(e.target.value)}
                          className={`rounded-xl border px-3 py-2 text-xs sm:col-span-2 ${tema.inputBg}`}
                          required
                        />
                        <select
                          value={npcTipo}
                          onChange={(e) => setNpcTipo(e.target.value as 'MONSTRO' | 'NPC')}
                          className={`rounded-xl border px-3 py-2 text-xs ${tema.inputBg}`}
                        >
                          <option value="MONSTRO">Monstro / Ameaça</option>
                          <option value="NPC">NPC / Aliado (Auxílio & Cura)</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        placeholder="URL da foto do Monstro / NPC (ou clique em Foto ao lado)"
                        value={npcFotoUrl}
                        onChange={(e) => setNpcFotoUrl(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-1.5 text-xs ${tema.inputBg}`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {npcEditandoId && (
                      <div className={`rounded-xl border px-3 py-1.5 ${tema.subCardBg}`}>
                        <label className="block text-[10px] font-bold uppercase text-red-400">
                          PV Atual
                        </label>
                        <input
                          type="number"
                          value={npcPvAtual}
                          onChange={(e) => setNpcPvAtual(Number(e.target.value))}
                          className="w-full bg-transparent text-sm font-bold text-white focus:outline-none"
                        />
                      </div>
                    )}
                    <div className={`rounded-xl border px-3 py-1.5 ${tema.subCardBg}`}>
                      <label className="block text-[10px] font-bold uppercase text-red-400">
                        PV Máximo
                      </label>
                      <input
                        type="number"
                        value={npcPvMax}
                        onChange={(e) => setNpcPvMax(Number(e.target.value))}
                        className="w-full bg-transparent text-sm font-bold text-white focus:outline-none"
                      />
                    </div>
                    <div className={`rounded-xl border px-3 py-1.5 ${tema.subCardBg}`}>
                      <label className="block text-[10px] font-bold uppercase text-amber-400">
                        PE / Energia
                      </label>
                      <input
                        type="number"
                        value={npcPeMax}
                        onChange={(e) => setNpcPeMax(Number(e.target.value))}
                        className="w-full bg-transparent text-sm font-bold text-white focus:outline-none"
                      />
                    </div>
                    <div className={`rounded-xl border px-3 py-1.5 ${tema.subCardBg}`}>
                      <label className="block text-[10px] font-bold uppercase text-sky-400">
                        Defesa / CA
                      </label>
                      <input
                        type="number"
                        value={npcDefesa}
                        onChange={(e) => setNpcDefesa(Number(e.target.value))}
                        className="w-full bg-transparent text-sm font-bold text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* LISTA DE ATAQUES OU AÇÕES DE AUXÍLIO PERSONALIZADAS */}
                  <div className={`space-y-2 rounded-xl border p-3 ${tema.subCardBg}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        {npcTipo === 'NPC'
                          ? 'Ações de Auxílio & Testes do NPC (ex: Medicina, Apoio)'
                          : 'Ataques do Monstro'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setNpcAtaques((prev) => [
                            ...prev,
                            {
                              nome:
                                npcTipo === 'NPC'
                                  ? `Auxílio ${prev.length + 1}`
                                  : `Ataque ${prev.length + 1}`,
                              formulaAcerto: ehSistemaD20 ? '1d20+3' : '2d6+2',
                              dano: '1d6+2',
                            },
                          ])
                        }
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${tema.btnSecundario}`}
                      >
                        {npcTipo === 'NPC' ? '+ Adicionar Auxílio' : '+ Adicionar Ataque'}
                      </button>
                    </div>

                    {npcAtaques.map((atq, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5">
                        <input
                          type="text"
                          placeholder={
                            npcTipo === 'NPC'
                              ? 'Ação (ex: Medicina / Primeiros Socorros)'
                              : `Ataque ${idx + 1} (ex: Mordida)`
                          }
                          value={atq.nome}
                          onChange={(e) =>
                            setNpcAtaques((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, nome: e.target.value } : item
                              )
                            )
                          }
                          className={`col-span-5 rounded-lg border px-2.5 py-1.5 text-xs ${tema.inputBg}`}
                        />
                        <input
                          type="text"
                          placeholder={ehSistemaD20 ? 'Teste (1d20+5)' : 'Teste (2d6+3)'}
                          value={atq.formulaAcerto}
                          onChange={(e) =>
                            setNpcAtaques((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, formulaAcerto: e.target.value } : item
                              )
                            )
                          }
                          className={`col-span-3 rounded-lg border px-2 py-1.5 text-center font-mono text-xs ${tema.inputBg}`}
                        />
                        <input
                          type="text"
                          placeholder={npcTipo === 'NPC' ? 'Cura (1d8+2)' : 'Dano (2d6+3)'}
                          value={atq.dano}
                          onChange={(e) =>
                            setNpcAtaques((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, dano: e.target.value } : item
                              )
                            )
                          }
                          className={`col-span-3 rounded-lg border px-2 py-1.5 text-center font-mono text-xs ${tema.inputBg}`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setNpcAtaques((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="col-span-1 rounded-lg bg-zinc-900 text-xs font-bold text-zinc-500 hover:text-red-400"
                          title="Remover"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      placeholder="Habilidades, especialidades ou notas rápidas..."
                      value={npcNotas}
                      onChange={(e) => setNpcNotas(e.target.value)}
                      className={`flex-1 rounded-xl border px-3 py-2 text-xs ${tema.inputBg}`}
                    />
                    <button
                      type="submit"
                      disabled={salvandoNpc}
                      className={`rounded-xl px-4 py-2 text-xs uppercase disabled:opacity-50 ${tema.btnPrimario}`}
                    >
                      {salvandoNpc
                        ? 'Salvando...'
                        : npcEditandoId
                        ? 'Salvar Alterações'
                        : '+ Criar na Mesa'}
                    </button>
                  </div>
                </form>
              )}

              {/* LISTA DE MONSTROS & NPCs EM CENA COM FOTO */}
              {fichasNpcsEMonstros.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-black uppercase tracking-wider text-amber-400">
                    Monstros & NPCs em Cena ({fichasNpcsEMonstros.length})
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {fichasNpcsEMonstros.map((npc, idx) => {
                      const npcRaw = npc as PersonagemDTO & Record<string, unknown>;
                      const dadosNpc = extrairDadosFicha(npcRaw);
                      const tipoLabel = String(npcRaw.tipo || 'MONSTRO').toUpperCase();
                      const ehNpcAliado = tipoLabel === 'NPC';
                      const ehAlvo = npc.id !== undefined && npc.id === alvoSelecionadoId;

                      const chaveEntidade = String(npc.id ?? `${npc.nome}-${idx}`);
                      const chaveJogadorAlvo = alvosPorEntidadeMestre[chaveEntidade] || '';
                      const jogadorAlvo =
                        fichasJogadores.find(
                          (j, jIdx) => String(j.id ?? `${j.nome}-${jIdx}`) === chaveJogadorAlvo
                        ) || null;

                      return (
                        <div
                          key={npc.id || idx}
                          className={`rounded-2xl border p-4 transition ${
                            ehAlvo ? `border-2 ${tema.bordaDestaque} ${tema.cardBg}` : tema.cardBg
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-3">
                              <img
                                src={
                                  dadosNpc.fotoUrl ||
                                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                    npc.nome
                                  )}&background=${ehNpcAliado ? '064e3b' : '450a0a'}&color=fbbf24`
                                }
                                alt={npc.nome}
                                className="h-14 w-14 shrink-0 rounded-xl border border-amber-500/40 object-cover"
                              />
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`rounded px-2 py-0.5 text-[10px] font-black uppercase ${
                                      ehNpcAliado
                                        ? 'border border-emerald-700/50 bg-emerald-950 text-emerald-300'
                                        : 'border border-red-800/50 bg-red-950 text-red-400'
                                    }`}
                                  >
                                    {ehNpcAliado ? 'NPC ALIADO' : 'MONSTRO'}
                                  </span>
                                  {dadosNpc.defesaNpc !== undefined && (
                                    <span className="rounded bg-black/60 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                                      Defesa {dadosNpc.defesaNpc}
                                    </span>
                                  )}
                                </div>
                                <h4 className="mt-1 text-base font-bold text-white">{npc.nome}</h4>
                              </div>
                            </div>

                            {ehMestre ? (
                              <div className="flex flex-col gap-1 sm:flex-row">
                                <button
                                  type="button"
                                  onClick={() => abrirInspecaoFicha(npc)}
                                  className={`rounded-lg px-2 py-1 text-[10px] font-bold ${tema.btnSecundario}`}
                                >
                                  Ver
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleIniciarEdicaoNpc(npc)}
                                  className="rounded-lg bg-amber-500/20 px-2 py-1 text-[10px] font-bold text-amber-300 hover:bg-amber-500/30"
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleExcluirEntidade(npc)}
                                  className="rounded-lg bg-red-950/70 px-2 py-1 text-[10px] font-bold text-red-400 hover:bg-red-900/70"
                                >
                                  Excluir
                                </button>
                              </div>
                            ) : (
                              npc.id !== undefined && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAlvoSelecionadoId(ehAlvo ? null : npc.id!)
                                  }
                                  className={`rounded-lg px-2.5 py-1 text-[11px] uppercase ${
                                    ehAlvo ? tema.btnPrimario : tema.btnSecundario
                                  }`}
                                >
                                  {ehAlvo ? 'Alvo Selecionado ✓' : 'Selecionar Alvo'}
                                </button>
                              )
                            )}
                          </div>

                          {/* SELETOR DE JOGADOR ALVO */}
                          {ehMestre && (
                            <div
                              className={`mt-2.5 rounded-xl border p-2.5 ${
                                ehNpcAliado
                                  ? 'border-emerald-700/50 bg-emerald-950/20'
                                  : 'border-amber-500/40 bg-blue-950/40'
                              }`}
                            >
                              <label
                                className={`mb-1 block text-[10px] font-black uppercase tracking-wider ${
                                  ehNpcAliado ? 'text-emerald-300' : 'text-amber-300'
                                }`}
                              >
                                {ehNpcAliado
                                  ? 'Selecionar Jogador para Auxiliar:'
                                  : 'Selecionar Jogador Alvo para Atacar:'}
                              </label>
                              <select
                                value={chaveJogadorAlvo}
                                onChange={(e) =>
                                  setAlvosPorEntidadeMestre((prev) => ({
                                    ...prev,
                                    [chaveEntidade]: e.target.value,
                                  }))
                                }
                                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-bold ${tema.inputBg}`}
                              >
                                <option value="">
                                  {fichasJogadores.length === 0
                                    ? 'Nenhum jogador com ficha na mesa'
                                    : '-- Escolha um jogador --'}
                                </option>
                                {fichasJogadores.map((jog, jIdx) => {
                                  const chaveJog = String(jog.id ?? `${jog.nome}-${jIdx}`);
                                  return (
                                    <option key={chaveJog} value={chaveJog}>
                                      {jog.nome} (PV: {jog.pvAtual}/{jog.pvMax})
                                    </option>
                                  );
                                })}
                              </select>
                            </div>
                          )}

                          <div
                            className={`mt-2.5 flex items-center justify-between rounded-xl border p-2.5 ${tema.subCardBg}`}
                          >
                            <div>
                              <span className="block text-[10px] font-bold text-red-400">
                                VIDA (PV)
                              </span>
                              <strong className="text-sm text-white">
                                {npc.pvAtual} / {npc.pvMax}
                              </strong>
                            </div>

                            {ehMestre && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleAlterarPvEntidade(npcRaw, -5)}
                                  className="rounded bg-red-950/70 px-2 py-1 text-xs font-bold text-red-400 hover:bg-red-900/70"
                                >
                                  -5
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAlterarPvEntidade(npcRaw, -1)}
                                  className="rounded bg-blue-950 px-2 py-1 text-xs font-bold text-white hover:bg-blue-900"
                                >
                                  -1
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAlterarPvEntidade(npcRaw, 1)}
                                  className="rounded bg-blue-950 px-2 py-1 text-xs font-bold text-white hover:bg-blue-900"
                                >
                                  +1
                                </button>
                              </div>
                            )}
                          </div>

                          {dadosNpc.ataquesNpc && dadosNpc.ataquesNpc.length > 0 && (
                            <div className="mt-2.5 space-y-1.5">
                              {dadosNpc.ataquesNpc.map((atq, aIdx) => (
                                <div
                                  key={aIdx}
                                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${tema.subCardBg}`}
                                >
                                  <div>
                                    <span className="font-bold text-white">{atq.nome}</span>
                                    <span className="ml-1.5 font-mono text-[11px] text-amber-200/80">
                                      ({atq.formulaAcerto} | {ehNpcAliado ? 'Cura' : 'Dano'}{' '}
                                      {atq.dano})
                                    </span>
                                  </div>
                                  {ehMestre && (
                                    <div className="flex gap-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const acaoDesc = jogadorAlvo
                                            ? ehNpcAliado
                                              ? `${atq.nome} (Auxílio para ${jogadorAlvo.nome})`
                                              : `${atq.nome} (Acerto contra ${jogadorAlvo.nome})`
                                            : `${atq.nome} (${ehNpcAliado ? 'Teste' : 'Acerto'})`;
                                          rolarExpressaoNaMesa(npc.nome, acaoDesc, atq.formulaAcerto);
                                        }}
                                        className={`rounded px-2 py-1 text-[10px] ${
                                          ehNpcAliado
                                            ? 'bg-emerald-600 font-bold text-white hover:bg-emerald-500'
                                            : tema.btnPrimario
                                        }`}
                                      >
                                        {ehNpcAliado ? 'Teste' : 'Acerto'}
                                      </button>
                                      {atq.dano && (
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            if (ehNpcAliado) {
                                              const rotuloCura = jogadorAlvo
                                                ? `${atq.nome} (Cura/Apoio em ${jogadorAlvo.nome})`
                                                : `${atq.nome} (Cura/Apoio)`;
                                              const valorCura = await rolarExpressaoNaMesa(
                                                npc.nome,
                                                rotuloCura,
                                                atq.dano
                                              );
                                              if (jogadorAlvo) {
                                                await handleAlterarPvEntidade(
                                                  jogadorAlvo as PersonagemDTO &
                                                    Record<string, unknown>,
                                                  valorCura
                                                );
                                              }
                                            } else {
                                              const rotuloDano = jogadorAlvo
                                                ? `${atq.nome} (Dano em ${jogadorAlvo.nome})`
                                                : `${atq.nome} (Dano)`;
                                              const valorDano = await rolarExpressaoNaMesa(
                                                npc.nome,
                                                rotuloDano,
                                                atq.dano
                                              );
                                              if (jogadorAlvo) {
                                                await handleAlterarPvEntidade(
                                                  jogadorAlvo as PersonagemDTO &
                                                    Record<string, unknown>,
                                                  -valorDano
                                                );
                                              }
                                            }
                                          }}
                                          className={`rounded px-2 py-1 text-[10px] font-bold text-white ${
                                            ehNpcAliado
                                              ? 'bg-sky-600 hover:bg-sky-500'
                                              : 'bg-red-600 hover:bg-red-700'
                                          }`}
                                        >
                                          {ehNpcAliado ? 'Curar PV' : 'Dano'}
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* LISTA DE FICHAS DOS JOGADORES COM FOTO + AUDITORIA DE LIMITES */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-white">
                    {ehMestre ? 'Fichas dos Jogadores' : 'Personagens na Mesa'}
                  </h2>
                  <span className="text-xs text-amber-300/80">
                    {fichasJogadores.length} jogador(es)
                  </span>
                </div>

                {fichasJogadores.length === 0 ? (
                  <div className={`rounded-2xl border p-8 text-center text-sm text-zinc-400 ${tema.cardBg}`}>
                    Nenhum jogador salvou a ficha nesta campanha ainda.
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {fichasJogadores.map((p, index) => {
                      const pRaw = p as PersonagemDTO & Record<string, unknown>;
                      const dadosCard = extrairDadosFicha(pRaw);
                      const peCardAtual = Number(pRaw.recursoAtual ?? p.peAtual ?? 0);
                      const peCardMax = Number(pRaw.recursoMax ?? p.peMax ?? 0);

                      const atrUsados = calcularPontosAtributosUsados(
                        ehSistemaD20,
                        dadosCard.atributos,
                        dadosCard.atributos2d6
                      );
                      const perUsadas = calcularPontosPericiasUsados(
                        ehSistemaD20,
                        dadosCard.pericias
                      );
                      const atrOk = atrUsados === regrasMesa.totalPontosAtributos;
                      const perOk = perUsadas === regrasMesa.totalPontosPericias;

                      return (
                        <div
                          key={p.id || index}
                          onClick={() => ehMestre && abrirInspecaoFicha(p)}
                          className={`rounded-2xl border p-4 transition ${tema.cardBg} ${
                            ehMestre ? 'cursor-pointer hover:border-amber-400' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-3">
                              <img
                                src={
                                  dadosCard.fotoUrl ||
                                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                    p.nome
                                  )}&background=18181b&color=fbbf24`
                                }
                                alt={p.nome}
                                className="h-14 w-14 shrink-0 rounded-xl border border-amber-500/40 object-cover"
                              />
                              <div>
                                <h3 className="text-base font-bold text-white">{p.nome}</h3>
                                <p className="text-xs text-zinc-300">
                                  Jogador:{' '}
                                  <strong className="text-amber-300">{dadosCard.jogadorNome}</strong>
                                  {dadosCard.classeOuArquetipo
                                    ? ` • ${dadosCard.classeOuArquetipo}`
                                    : ''}
                                  {dadosCard.nivel ? ` (${dadosCard.nivel})` : ''}
                                </p>
                              </div>
                            </div>
                            {ehMestre && (
                              <div
                                className="flex flex-col gap-1 sm:flex-row"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => abrirInspecaoFicha(p)}
                                  className={`rounded-lg px-2.5 py-1 text-[11px] uppercase ${tema.btnPrimario}`}
                                >
                                  Abrir
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleExcluirEntidade(p)}
                                  className="rounded-lg bg-red-950/70 px-2 py-1 text-[11px] font-bold text-red-400 hover:bg-red-900/70"
                                  title="Excluir ficha do jogador"
                                >
                                  Excluir
                                </button>
                              </div>
                            )}
                          </div>

                          {/* SELOS DE AUDITORIA DE DISTRIBUIÇÃO PARA O MESTRE */}
                          {ehMestre && regrasMesa.ativo && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-bold">
                              <span
                                className={`rounded border px-2 py-0.5 ${
                                  atrOk
                                    ? 'border-emerald-700/60 bg-emerald-950/50 text-emerald-300'
                                    : atrUsados > regrasMesa.totalPontosAtributos
                                    ? 'border-red-700/60 bg-red-950/50 text-red-300'
                                    : 'border-amber-700/60 bg-amber-950/50 text-amber-300'
                                }`}
                              >
                                Atributos: {atrUsados}/{regrasMesa.totalPontosAtributos}{' '}
                                {atrOk ? '✓' : ''}
                              </span>
                              <span
                                className={`rounded border px-2 py-0.5 ${
                                  perOk
                                    ? 'border-emerald-700/60 bg-emerald-950/50 text-emerald-300'
                                    : perUsadas > regrasMesa.totalPontosPericias
                                    ? 'border-red-700/60 bg-red-950/50 text-red-300'
                                    : 'border-amber-700/60 bg-amber-950/50 text-amber-300'
                                }`}
                              >
                                Perícias: {perUsadas}/{regrasMesa.totalPontosPericias}{' '}
                                {perOk ? '✓' : ''}
                              </span>
                            </div>
                          )}

                          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                            <div className={`rounded-lg border p-2 ${tema.subCardBg}`}>
                              <span className="block text-[10px] text-red-400">PV</span>
                              <strong>
                                {p.pvAtual}/{p.pvMax}
                              </strong>
                            </div>
                            <div className={`rounded-lg border p-2 ${tema.subCardBg}`}>
                              <span className="block text-[10px] text-amber-400">PE</span>
                              <strong>
                                {peCardAtual}/{peCardMax}
                              </strong>
                            </div>
                            <div className={`rounded-lg border p-2 ${tema.subCardBg}`}>
                              <span className="block text-[10px] text-sky-400">SAN</span>
                              <strong>
                                {dadosCard.sanAtual}/{dadosCard.sanMax}
                              </strong>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ABA 3: PISTAS */}
          {abaAtiva === 'PISTAS' && (
            <div className={`space-y-4 rounded-2xl border p-5 ${tema.cardBg}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-amber-400">Mural de Pistas</h2>
                {feedbackPista && (
                  <span
                    className={`text-xs font-semibold ${
                      feedbackPista.startsWith('Erro') ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    {feedbackPista}
                  </span>
                )}
              </div>

              {ehMestre && (
                <form onSubmit={handleAdicionarPista} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    placeholder="Título da pista"
                    value={novaPistaTitulo}
                    onChange={(e) => setNovaPistaTitulo(e.target.value)}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs ${tema.inputBg}`}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Descrição"
                    value={novaPistaDesc}
                    onChange={(e) => setNovaPistaDesc(e.target.value)}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs ${tema.inputBg}`}
                  />
                  <button
                    type="submit"
                    disabled={salvandoPista}
                    className={`rounded-xl px-4 py-2 text-xs uppercase disabled:opacity-50 ${tema.btnPrimario}`}
                  >
                    {salvandoPista ? 'Salvando...' : 'Adicionar Pista'}
                  </button>
                </form>
              )}

              {pistas.length === 0 ? (
                <p className="py-4 text-center text-xs text-zinc-400">
                  Nenhuma pista revelada nesta campanha ainda.
                </p>
              ) : (
                <div className="space-y-2">
                  {pistas.map((pista, idx) => (
                    <div
                      key={pista.id || idx}
                      className={`rounded-xl border p-3 ${tema.subCardBg}`}
                    >
                      <h4 className="text-sm font-bold text-amber-300">{pista.titulo}</h4>
                      {pista.descricao && (
                        <p className="mt-1 whitespace-pre-wrap text-xs text-zinc-200">
                          {pista.descricao}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ABA 4: COMPÊNDIO */}
          {abaAtiva === 'COMPENDIO' && (
            <div className={`space-y-4 rounded-2xl border p-5 ${tema.cardBg}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-amber-400">Compêndio da Campanha</h2>
                {feedbackComp && (
                  <span
                    className={`text-xs font-semibold ${
                      feedbackComp.startsWith('Erro') ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    {feedbackComp}
                  </span>
                )}
              </div>

              {ehMestre && (
                <form onSubmit={handleSalvarCompendio} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    placeholder="Título / Regra / Item"
                    value={novoCompTitulo}
                    onChange={(e) => setNovoCompTitulo(e.target.value)}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs ${tema.inputBg}`}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Conteúdo"
                    value={novoCompDesc}
                    onChange={(e) => setNovoCompDesc(e.target.value)}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs ${tema.inputBg}`}
                  />
                  <button
                    type="submit"
                    disabled={salvandoComp}
                    className={`rounded-xl px-4 py-2 text-xs uppercase disabled:opacity-50 ${tema.btnPrimario}`}
                  >
                    {salvandoComp ? 'Salvando...' : 'Salvar no Compêndio'}
                  </button>
                </form>
              )}

              {compendio.length === 0 ? (
                <p className="py-4 text-center text-xs text-zinc-400">
                  Nenhum registro no compêndio ainda.
                </p>
              ) : (
                <div className="space-y-2">
                  {compendio.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className={`rounded-xl border p-3 ${tema.subCardBg}`}
                    >
                      <h4 className="text-sm font-bold text-amber-300">{item.titulo}</h4>
                      {item.descricao && (
                        <p className="mt-1 whitespace-pre-wrap text-xs text-zinc-200">
                          {item.descricao}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>

        {/* COLUNA LATERAL DIREITA: ROLADOR LIVRE + ROLAGENS AO VIVO + LIMPAR HISTÓRICO */}
        <aside className="space-y-4 lg:col-span-4">
          <div className={`sticky top-20 space-y-4 rounded-2xl border p-4 shadow-xl ${tema.cardBg}`}>
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <h2 className="text-sm font-black uppercase tracking-wider text-amber-300">
                  Rolagens Ao Vivo
                </h2>
              </div>

              {rolagens.length > 0 && (
                <button
                  type="button"
                  onClick={handleLimparHistoricoRolagens}
                  className={`rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase ${tema.btnSecundario}`}
                >
                  Limpar Histórico
                </button>
              )}
            </div>

            <form
              onSubmit={rolarDadoPersonalizado}
              className={`space-y-2 rounded-xl border p-3 ${tema.subCardBg}`}
            >
              <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-300/80">
                Rolar Dados Rápidos (Dano / Teste)
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={qtdDadoCustom}
                  onChange={(e) => setQtdDadoCustom(Number(e.target.value))}
                  title="Quantidade de dados"
                  className={`rounded-lg border px-2 py-1.5 text-center text-xs font-bold ${tema.inputBg}`}
                />
                <select
                  value={facesDadoCustom}
                  onChange={(e) => setFacesDadoCustom(Number(e.target.value))}
                  className={`rounded-lg border px-2 py-1.5 text-center text-xs font-bold ${tema.inputBg}`}
                >
                  <option value={4}>d4</option>
                  <option value={6}>d6</option>
                  <option value={8}>d8</option>
                  <option value={10}>d10</option>
                  <option value={12}>d12</option>
                  <option value={20}>d20</option>
                  <option value={100}>d100</option>
                </select>
                <input
                  type="number"
                  value={bonusDadoCustom}
                  onChange={(e) => setBonusDadoCustom(Number(e.target.value))}
                  placeholder="+Bônus"
                  title="Bônus fixo"
                  className={`rounded-lg border px-2 py-1.5 text-center text-xs font-bold ${tema.inputBg}`}
                />
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Motivo (ex: Dano Espada)"
                  value={rotuloDadoCustom}
                  onChange={(e) => setRotuloDadoCustom(e.target.value)}
                  className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs ${tema.inputBg}`}
                />
                <button
                  type="submit"
                  className={`rounded-lg px-3 py-1.5 text-xs uppercase ${tema.btnPrimario}`}
                >
                  Rolar
                </button>
              </div>
            </form>

            <div className="max-h-[55vh] space-y-2.5 overflow-y-auto pr-1">
              {rolagens.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-400">
                  Nenhuma rolagem registrada ainda.
                </p>
              ) : (
                rolagens.map((r, idx) => (
                  <div
                    key={r.id || idx}
                    className={`rounded-xl border p-3 ${
                      idx === 0 ? `border-2 ${tema.bordaDestaque} ${tema.subCardBg}` : tema.subCardBg
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">{r.autor}</span>
                      {idx === 0 && (
                        <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-black uppercase text-black">
                          Última
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-300">{r.descricao}</p>
                    <p className="mt-1 font-mono text-base font-black text-amber-400">
                      {r.resultado}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* MODAL DE INSPEÇÃO COMPLETA DA FICHA PELO MESTRE */}
      {fichaInspecionada &&
        (() => {
          const pRaw = fichaInspecionada as PersonagemDTO & Record<string, unknown>;
          const dados = extrairDadosFicha(pRaw);
          const peInspAtual = Number(pRaw.recursoAtual ?? fichaInspecionada.peAtual ?? 0);
          const peInspMax = Number(pRaw.recursoMax ?? fichaInspecionada.peMax ?? 0);
          const tipoInsp = String(pRaw.tipo || 'JOGADOR').toUpperCase();
          const ehJogadorInsp = tipoInsp !== 'MONSTRO' && tipoInsp !== 'NPC';

          const atrUsadosInsp = calcularPontosAtributosUsados(
            ehSistemaD20,
            dados.atributos,
            dados.atributos2d6
          );
          const perUsadasInsp = calcularPontosPericiasUsados(ehSistemaD20, dados.pericias);

          const entradasAtributos = ehSistemaD20
            ? Object.entries(dados.atributos)
            : Object.entries(dados.atributos2d6 || {}).map(([k, v]) => [
                LABELS_ATRIBUTOS_2D6[k as ChaveAtributo2D6] || k,
                v,
              ]);

          const entradasPericias = ehSistemaD20
            ? Object.entries(dados.pericias)
            : PERICIAS_2D6.map((nome) => [nome, Number(dados.pericias[nome] ?? 0)] as [string, number]);

          return (
            <div
              onClick={fecharInspecaoFicha}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border-2 border-amber-400/60 p-6 text-amber-50 shadow-2xl ${
                  ehMestre ? 'bg-[#071129]' : 'bg-[#0b0b0b]'
                }`}
              >
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-blue-900/70 pb-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        dados.fotoUrl ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(
                          fichaInspecionada.nome
                        )}&background=18181b&color=fbbf24&size=160`
                      }
                      alt={fichaInspecionada.nome}
                      className="h-20 w-20 shrink-0 rounded-2xl border-2 border-amber-400/60 object-cover"
                    />
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        Visão do Mestre — Ficha Completa ({ehSistemaD20 ? 'Sistema D20' : 'Sistema 2D6'})
                      </span>
                      <h2 className="text-xl font-black text-white">{fichaInspecionada.nome}</h2>
                      <p className="text-xs text-zinc-300">
                        Criador / Jogador:{' '}
                        <strong className="text-amber-300">{dados.jogadorNome}</strong>
                        {dados.classeOuArquetipo
                          ? ` • Classe/Ocupação: ${dados.classeOuArquetipo}`
                          : ''}
                        {ehSistemaD20 && dados.trilha ? ` • Trilha: ${dados.trilha}` : ''}
                        {ehSistemaD20 && dados.nivel ? ` • Nível: ${dados.nivel}` : ''}
                      </p>
                      {ehSistemaD20 && (dados.genese || dados.modificacoes) && (
                        <p className="mt-0.5 text-xs text-zinc-300">
                          {dados.genese ? `Gênese: ${dados.genese}` : ''}
                          {dados.genese && dados.modificacoes ? ' • ' : ''}
                          {dados.modificacoes ? `Modificações: ${dados.modificacoes}` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleExcluirEntidade(fichaInspecionada);
                      }}
                      className="rounded-lg bg-red-950/80 px-3 py-1.5 text-xs font-bold text-red-400 hover:bg-red-900/80"
                    >
                      Excluir Ficha
                    </button>
                    <button
                      type="button"
                      onClick={fecharInspecaoFicha}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold ${tema.btnSecundario}`}
                    >
                      Fechar ✕
                    </button>
                  </div>
                </div>

                {/* RESUMO DE AUDITORIA PARA O MESTRE */}
                {ehJogadorInsp && regrasMesa.ativo && (
                  <div className="mb-4 grid gap-2 rounded-xl border border-amber-500/40 bg-blue-950/40 p-3 sm:grid-cols-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-amber-200">
                        Pontos de Atributos Distribuídos:
                      </span>
                      <span
                        className={`font-mono font-black ${
                          atrUsadosInsp === regrasMesa.totalPontosAtributos
                            ? 'text-emerald-400'
                            : 'text-red-400'
                        }`}
                      >
                        {atrUsadosInsp} / {regrasMesa.totalPontosAtributos} (Máx.{regrasMesa.maxPorAtributo})
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-amber-200">
                        Pontos de Perícias Distribuídos:
                      </span>
                      <span
                        className={`font-mono font-black ${
                          perUsadasInsp === regrasMesa.totalPontosPericias
                            ? 'text-emerald-400'
                            : 'text-red-400'
                        }`}
                      >
                        {perUsadasInsp} / {regrasMesa.totalPontosPericias} (Máx.+{regrasMesa.maxPorPericia})
                      </span>
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className={`rounded-xl border p-3 ${tema.subCardBg}`}>
                      <span className="text-xs font-bold text-red-400">PONTOS VIDA (PV)</span>
                      <p className="text-lg font-black text-white">
                        {fichaInspecionada.pvAtual} / {fichaInspecionada.pvMax}
                      </p>
                    </div>
                    <div className={`rounded-xl border p-3 ${tema.subCardBg}`}>
                      <span className="text-xs font-bold text-amber-400">PONTOS ESFORÇO (PE)</span>
                      <p className="text-lg font-black text-white">
                        {peInspAtual} / {peInspMax}
                      </p>
                    </div>
                    <div className={`rounded-xl border p-3 ${tema.subCardBg}`}>
                      <span className="text-xs font-bold text-sky-400">SANIDADE (SAN)</span>
                      <p className="text-lg font-black text-white">
                        {dados.sanAtual} / {dados.sanMax}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2 text-xs font-bold uppercase text-amber-400">ATRIBUTOS</h4>
                    <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
                      {entradasAtributos.map(([k, v]) => {
                        const acimaMax = ehJogadorInsp && regrasMesa.ativo && Number(v) > regrasMesa.maxPorAtributo;
                        return (
                          <div
                            key={k}
                            className={`rounded-xl border p-2 ${
                              acimaMax ? 'border-red-500 bg-red-950/40' : tema.subCardBg
                            }`}
                          >
                            <span className="block text-[10px] font-bold uppercase text-amber-300">
                              {k}
                            </span>
                            <span className="text-base font-black text-white">{String(v)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2 text-xs font-bold uppercase text-amber-400">Perícias</h4>
                    {entradasPericias.length === 0 ? (
                      <p className="text-xs text-zinc-400">Nenhuma perícia preenchida ainda.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {entradasPericias.map(([k, v]) => {
                          const acimaMax =
                            ehJogadorInsp && regrasMesa.ativo && Number(v) > regrasMesa.maxPorPericia;
                          return (
                            <div
                              key={k}
                              className={`flex justify-between rounded-lg border px-2.5 py-1 text-xs ${
                                acimaMax ? 'border-red-500 bg-red-950/40' : tema.subCardBg
                              }`}
                            >
                              <span className="truncate text-zinc-200">{k}</span>
                              <strong className={`ml-2 ${acimaMax ? 'text-red-400' : 'text-amber-400'}`}>
                                {Number(v) >= 0 ? `+${v}` : String(v)}
                              </strong>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {!ehSistemaD20 && dados.magias2d6 && (
                    <div className={`rounded-xl border p-3 ${tema.subCardBg}`}>
                      <h4 className="mb-1 text-[11px] font-black uppercase text-amber-400">
                        MAGIAS & RITUAIS
                      </h4>
                      <p className="whitespace-pre-wrap text-xs text-zinc-200">{dados.magias2d6}</p>
                    </div>
                  )}

                  {ehSistemaD20 &&
                    (dados.proficiencias ||
                      dados.passiva ||
                      dados.habilidades ||
                      dados.poderes) && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {dados.proficiencias && (
                          <div className={`rounded-xl border p-3 ${tema.subCardBg}`}>
                            <h4 className="mb-1 text-[11px] font-black uppercase text-amber-400">
                              PROFICIÊNCIAS
                            </h4>
                            <p className="whitespace-pre-wrap text-xs text-zinc-200">
                              {dados.proficiencias}
                            </p>
                          </div>
                        )}
                        {dados.passiva && (
                          <div className={`rounded-xl border p-3 ${tema.subCardBg}`}>
                            <h4 className="mb-1 text-[11px] font-black uppercase text-amber-400">
                              PASSIVA
                            </h4>
                            <p className="whitespace-pre-wrap text-xs text-zinc-200">
                              {dados.passiva}
                            </p>
                          </div>
                        )}
                        {dados.habilidades && (
                          <div className={`rounded-xl border p-3 ${tema.subCardBg}`}>
                            <h4 className="mb-1 text-[11px] font-black uppercase text-amber-400">
                              HABILIDADES
                            </h4>
                            <p className="whitespace-pre-wrap text-xs text-zinc-200">
                              {dados.habilidades}
                            </p>
                          </div>
                        )}
                        {dados.poderes && (
                          <div className={`rounded-xl border p-3 ${tema.subCardBg}`}>
                            <h4 className="mb-1 text-[11px] font-black uppercase text-amber-400">
                              PODERES
                            </h4>
                            <p className="whitespace-pre-wrap text-xs text-zinc-200">
                              {dados.poderes}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                  <div>
                    <h4 className="mb-2 text-xs font-bold uppercase text-amber-400">
                      INVENTÁRIO & EQUIPAMENTOS
                    </h4>
                    {dados.equipamentos.length === 0 ? (
                      <p className="text-xs text-zinc-400">Nenhum item equipado.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {dados.equipamentos.map((item, i) => (
                          <div
                            key={i}
                            className={`rounded-lg border px-3 py-2 text-xs ${tema.subCardBg}`}
                          >
                            <strong className="text-white">- {item.nome}</strong>
                            {item.detalhes && (
                              <span className="ml-2 text-zinc-300">— {item.detalhes}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {dados.anotacoes && (
                    <div>
                      <h4 className="mb-1 text-xs font-bold uppercase text-amber-400">
                        Anotações Gerais
                      </h4>
                      <p
                        className={`whitespace-pre-wrap rounded-xl border p-3 text-xs text-zinc-200 ${tema.subCardBg}`}
                      >
                        {dados.anotacoes}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

      {/* MODAL DE PERFIL */}
      {abertoPerfil && (
        <PerfilModal
          usuario={usuario}
          onAtualizar={(u) => setUsuario(u)}
          onFechar={() => setAbertoPerfil(false)}
        />
      )}
    </div>
  );
}

export default App;