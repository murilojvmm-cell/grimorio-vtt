import React, { useState, useEffect, useCallback } from 'react';
import {
  Dices,
  Shield,
  Backpack,
  BookOpen,
  Skull,
  Eye,
  Lock,
  Plus,
  User,
  Trash2,
  ChevronUp,
  ChevronDown,
  History,
  Sparkles,
  Swords,
  RotateCcw,
  Flame,
  Search,
  CheckSquare,
  Square,
  AlertTriangle,
  Play,
  Share2,
  Wifi,
  WifiOff,
  Save,
  LogOut
} from 'lucide-react';
import { rolarDados, type RollResult } from './utils/diceRoller';
import { mesaApi, type CampanhaDTO, type UsuarioDTO } from './service/api';
import { TelaAuth } from './components/TelaAuth';
type PapelUsuario = 'JOGADOR' | 'MESTRE';
type AbaAtiva = 'FICHA' | 'PISTAS' | 'COMPENDIO' | 'INVENTARIO' | 'NPCS';

interface Atributo {
  id: string;
  nome: string;
  valor: number;
}

interface Pericia {
  id: string;
  nome: string;
  bonus: number;
}

interface ItemCompendio {
  id: string;
  categoria: 'PERICIA' | 'ARMA' | 'MAGIA' | 'PODER' | 'ITEM';
  nome: string;
  formula: string;
  descricao: string;
}

interface ItemInventarioGrupo {
  id: string;
  nome: string;
  qtd: number;
}

interface SubTarefaPista {
  id: string;
  texto: string;
  concluida: boolean;
}

interface PistaCard {
  id: string;
  titulo: string;
  origem: string;
  tipo: 'PISTA CHAVE' | 'SUSPEITO' | 'RITUAL / OCULTO' | 'LOCAL';
  status: 'EM ANÁLISE' | 'CONECTADA' | 'DESCARTADA';
  descricao: string;
  ocultaDoGrupo: boolean;
  checklist: SubTarefaPista[];
}

interface AtaqueNpc {
  id: string;
  nome: string;
  categoria: 'CORPO A CORPO' | 'DISTÂNCIA' | 'ATAQUE MÚLTIPLO' | 'HABILIDADE / MAGIA' | 'REAÇÃO';
  dadoAcerto: string;
  dadoDano: string;
  descricao: string;
}

interface NpcFicha {
  id: string;
  nome: string;
  pvAtual: number;
  pvMax: number;
  iniciativa: number;
  nota: string;
  ataques: AtaqueNpc[];
}

interface CombatenteTurno {
  id: string;
  nome: string;
  iniciativa: number;
  tipo: 'JOGADOR' | 'AMEAÇA';
}

interface CompendioApiRecord {
  id: number;
  categoria: ItemCompendio['categoria'];
  nome: string;
  formula?: string;
  descricao?: string;
}

interface PistaApiRecord {
  id: number;
  titulo: string;
  origem?: string;
  tipo?: PistaCard['tipo'];
  status?: PistaCard['status'];
  descricao?: string;
  ocultaDoGrupo?: boolean;
  checklistJson?: string;
}

interface RolagemApiRecord {
  id: number;
  personagem: string;
  rotulo: string;
  formula: string;
  dadosRolados?: string;
  total: number;
  faixa2d6?: RollResult['faixa2d6'];
  criadoEm?: string;
}

interface PersonagemApiRecord {
  id: number;
  nome: string;
  tipo: string;
  pvAtual: number;
  pvMax: number;
  iniciativa: number;
  notaMestre?: string;
  dadosJson?: string;
}

const CONDICOES_PADRAO: string[] = [
  'Sangrando',
  'Abalado',
  'Ferido Grave',
  'Atordoado',
  'Furtivo',
  'Amaldiçoado'
];

export default function App() {
  const [usuarioLogado, setUsuarioLogado] = useState<UsuarioDTO | null>(() => {
    const salvo = localStorage.getItem('grimorio_usuario');
    return salvo ? (JSON.parse(salvo) as UsuarioDTO) : null;
  });

  const [papel, setPapel] = useState<PapelUsuario>(() => {
    const salvo = localStorage.getItem('grimorio_usuario');
    if (salvo) {
      return (JSON.parse(salvo) as UsuarioDTO).papel;
    }
    return 'JOGADOR';
  });

  const [aba, setAba] = useState<AbaAtiva>('FICHA');
  const [sistema, setSistema] = useState<'SOMA_2D6' | 'MAIOR_D20'>('SOMA_2D6');

  // --- ESTADO DA SALA ONLINE ---
  const [salaAtiva, setSalaAtiva] = useState<CampanhaDTO | null>(null);
  const [fichaDbId, setFichaDbId] = useState<number | null>(null);
  const [painelSalaAberto, setPainelSalaAberto] = useState(false);
  const [tituloNovaSala, setTituloNovaSala] = useState('');
  const [codigoEntrada, setCodigoEntrada] = useState('');
  const [salvandoBanco, setSalvandoBanco] = useState(false);

  // Ficha do Jogador
  const [nomeChar, setNomeChar] = useState<string>(
    () => localStorage.getItem('rpg_nome') || 'Investigador'
  );
  const [pv, setPv] = useState<{ atual: number; max: number }>(() => {
    const salvo = localStorage.getItem('rpg_pv');
    return salvo ? (JSON.parse(salvo) as { atual: number; max: number }) : { atual: 18, max: 20 };
  });
  const [recurso, setRecurso] = useState<{ nome: string; atual: number; max: number }>(() => {
    const salvo = localStorage.getItem('rpg_recurso');
    return salvo
      ? (JSON.parse(salvo) as { nome: string; atual: number; max: number })
      : { nome: 'Vontade / PE', atual: 10, max: 12 };
  });
  const [condicoesAtivas, setCondicoesAtivas] = useState<string[]>(() => {
    const salvo = localStorage.getItem('rpg_condicoes');
    return salvo ? (JSON.parse(salvo) as string[]) : [];
  });

  const [atributos, setAtributos] = useState<Atributo[]>(() => {
    const salvo = localStorage.getItem('rpg_atributos');
    return salvo
      ? (JSON.parse(salvo) as Atributo[])
      : [
          { id: 'a1', nome: 'Corpo', valor: 2 },
          { id: 'a2', nome: 'Instinto', valor: 3 },
          { id: 'a3', nome: 'Presença', valor: 1 },
          { id: 'a4', nome: 'Vontade', valor: 2 }
        ];
  });
  const [novoAttrNome, setNovoAttrNome] = useState('');

  const [pericias, setPericias] = useState<Pericia[]>(() => {
    const salvo = localStorage.getItem('rpg_pericias');
    return salvo
      ? (JSON.parse(salvo) as Pericia[])
      : [
          { id: 'p1', nome: 'Investigação', bonus: 2 },
          { id: 'p2', nome: 'Medicina', bonus: 1 },
          { id: 'p3', nome: 'Furtividade', bonus: 3 },
          { id: 'p4', nome: 'Combate', bonus: 1 }
        ];
  });
  const [novaPericiaNome, setNovaPericiaNome] = useState('');

  // Equipamentos e Magias vinculados à Ficha
  const [equipados, setEquipados] = useState<ItemCompendio[]>(() => {
    const salvo = localStorage.getItem('rpg_equipados');
    return salvo ? (JSON.parse(salvo) as ItemCompendio[]) : [];
  });

  // Mural de Pistas & Investigação
  const [pistas, setPistas] = useState<PistaCard[]>(() => {
    const salvo = localStorage.getItem('rpg_pistas_v1');
    return salvo
      ? (JSON.parse(salvo) as PistaCard[])
      : [
          {
            id: 'pis1',
            titulo: 'Símbolo Talhado na Porta do Porão',
            origem: 'Mansão Blackwood — Sala Subterrânea',
            tipo: 'RITUAL / OCULTO',
            status: 'EM ANÁLISE',
            descricao:
              'Um círculo invertido com três marcas de garra. Parece reagir à proximidade de sangue.',
            ocultaDoGrupo: false,
            checklist: [
              { id: 'sub1', texto: 'Comparar com os livros da biblioteca', concluida: true },
              { id: 'sub2', texto: 'Descobrir quem desenhou o selo', concluida: false }
            ]
          }
        ];
  });
  const [novaPista, setNovaPista] = useState({
    titulo: '',
    origem: '',
    tipo: 'PISTA CHAVE' as PistaCard['tipo'],
    descricao: '',
    ocultaDoGrupo: false
  });
  const [novaSubTarefaTexto, setNovaSubTarefaTexto] = useState<Record<string, string>>({});
  const [filtroPista, setFiltroPista] = useState<string>('TODAS');

  // Compêndio Homebrew do Mestre
  const [compendio, setCompendio] = useState<ItemCompendio[]>(() => {
    const salvo = localStorage.getItem('rpg_compendio');
    return salvo
      ? (JSON.parse(salvo) as ItemCompendio[])
      : [
          {
            id: 'c1',
            categoria: 'MAGIA',
            nome: 'Selo de Contenção Profana',
            formula: '2d6+2',
            descricao: 'Magia de proteção que cria uma barreira de sangue contra entidades.'
          },
          {
            id: 'c2',
            categoria: 'ARMA',
            nome: 'Revólver Calibre .38',
            formula: '1d8+2',
            descricao: 'Arma de fogo padrão de curto/médio alcance.'
          }
        ];
  });

  const [novoItem, setNovoItem] = useState({
    categoria: 'MAGIA' as ItemCompendio['categoria'],
    nome: '',
    formula: '2d6+1',
    descricao: ''
  });

  // Inventário Compartilhado
  const [inventarioGrupo, setInventarioGrupo] = useState<ItemInventarioGrupo[]>(() => {
    const salvo = localStorage.getItem('rpg_inv_grupo');
    return salvo
      ? (JSON.parse(salvo) as ItemInventarioGrupo[])
      : [
          { id: 'i1', nome: 'Lanterna Tática', qtd: 2 },
          { id: 'i2', nome: 'Kit de Primeiros Socorros', qtd: 1 }
        ];
  });
  const [novoItemInv, setNovoItemInv] = useState('');

  // NPCs e Monstros
  const [npcs, setNpcs] = useState<NpcFicha[]>(() => {
    const salvo = localStorage.getItem('rpg_npcs_v2');
    return salvo
      ? (JSON.parse(salvo) as NpcFicha[])
      : [
          {
            id: 'n1',
            nome: 'Sombra Rastejante',
            pvAtual: 45,
            pvMax: 45,
            iniciativa: 14,
            nota: 'Vulnerável a luz intensa. Escala paredes.',
            ataques: [
              {
                id: 'atk1',
                nome: 'Frenesi de Garras',
                categoria: 'ATAQUE MÚLTIPLO',
                dadoAcerto: '3d20kh1+5',
                dadoDano: '2d6+4',
                descricao: 'Realiza dois ataques seguidos contra o mesmo alvo ou alvos adjacentes.'
              }
            ]
          }
        ];
  });

  const [novoNpc, setNovoNpc] = useState({
    nome: '',
    pvMax: 30,
    iniciativa: 10,
    nota: ''
  });

  const [npcEditandoAtaqueId, setNpcEditandoAtaqueId] = useState<string | null>(null);
  const [novoAtaque, setNovoAtaque] = useState({
    nome: '',
    categoria: 'CORPO A CORPO' as AtaqueNpc['categoria'],
    dadoAcerto: '1d20+5',
    dadoDano: '1d8+3',
    descricao: ''
  });

  // Rastreador de Turnos / Combate
  const [turnos, setTurnos] = useState<CombatenteTurno[]>([]);
  const [turnoAtualIdx, setTurnoAtualIdx] = useState(0);
  const [rodada, setRodada] = useState(1);
  const [novoCombatente, setNovoCombatente] = useState({ nome: '', iniciativa: 12 });

  // Histórico e Rolagem Avulsa
  const [historico, setHistorico] = useState<RollResult[]>([]);
  const [gavetaAberta, setGavetaAberta] = useState(false);
  const [formulaLivre, setFormulaLivre] = useState('');

  // Salvamento local automático
  useEffect(() => {
    localStorage.setItem('rpg_nome', nomeChar);
    localStorage.setItem('rpg_pv', JSON.stringify(pv));
    localStorage.setItem('rpg_recurso', JSON.stringify(recurso));
    localStorage.setItem('rpg_condicoes', JSON.stringify(condicoesAtivas));
    localStorage.setItem('rpg_atributos', JSON.stringify(atributos));
    localStorage.setItem('rpg_pericias', JSON.stringify(pericias));
    localStorage.setItem('rpg_equipados', JSON.stringify(equipados));
    localStorage.setItem('rpg_pistas_v1', JSON.stringify(pistas));
    localStorage.setItem('rpg_compendio', JSON.stringify(compendio));
    localStorage.setItem('rpg_inv_grupo', JSON.stringify(inventarioGrupo));
    localStorage.setItem('rpg_npcs_v2', JSON.stringify(npcs));
  }, [
    nomeChar,
    pv,
    recurso,
    condicoesAtivas,
    atributos,
    pericias,
    equipados,
    pistas,
    compendio,
    inventarioGrupo,
    npcs
  ]);

  // --- SINCRONIZAÇÃO COM O BACK-END ---
  const sincronizarSala = useCallback(async () => {
    if (!salaAtiva) return;
    try {
      const estado = await mesaApi.buscarEstado(salaAtiva.id);

      if (Array.isArray(estado.compendio) && estado.compendio.length > 0) {
        setCompendio(
          (estado.compendio as CompendioApiRecord[]).map((c: CompendioApiRecord) => ({
            id: String(c.id),
            categoria: c.categoria,
            nome: c.nome,
            formula: c.formula || '',
            descricao: c.descricao || ''
          }))
        );
      }

      if (Array.isArray(estado.pistas) && estado.pistas.length > 0) {
        setPistas(
          (estado.pistas as PistaApiRecord[]).map((p: PistaApiRecord) => ({
            id: String(p.id),
            titulo: p.titulo,
            origem: p.origem || 'Mesa Online',
            tipo: p.tipo || 'PISTA CHAVE',
            status: p.status || 'EM ANÁLISE',
            descricao: p.descricao || '',
            ocultaDoGrupo: Boolean(p.ocultaDoGrupo),
            checklist: p.checklistJson ? (JSON.parse(p.checklistJson) as SubTarefaPista[]) : []
          }))
        );
      }

      if (Array.isArray(estado.rolagens) && estado.rolagens.length > 0) {
        setHistorico(
          (estado.rolagens as RolagemApiRecord[]).map((r: RolagemApiRecord) => ({
            id: String(r.id),
            personagem: r.personagem,
            rotulo: r.rotulo,
            formula: r.formula,
            dadosRolados: r.dadosRolados ? (JSON.parse(r.dadosRolados) as number[]) : [],
            modificador: 0,
            total: r.total,
            faixa2d6: r.faixa2d6 || undefined,
            timestamp: r.criadoEm
              ? new Date(r.criadoEm).toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit'
                })
              : ''
          }))
        );
      }

      if (Array.isArray(estado.personagens)) {
        const monstrosDb = (estado.personagens as PersonagemApiRecord[]).filter(
          (p: PersonagemApiRecord) => p.tipo === 'NPC_AMEACA'
        );
        if (monstrosDb.length > 0) {
          setNpcs(
            monstrosDb.map((m: PersonagemApiRecord) => ({
              id: String(m.id),
              nome: m.nome,
              pvAtual: m.pvAtual,
              pvMax: m.pvMax,
              iniciativa: m.iniciativa,
              nota: m.notaMestre || '',
              ataques: m.dadosJson ? (JSON.parse(m.dadosJson) as AtaqueNpc[]) : []
            }))
          );
        }
      }
    } catch {
      // Falha silenciosa durante polling
    }
  }, [salaAtiva]);

  useEffect(() => {
    if (!salaAtiva) return;
    sincronizarSala();
    const timer = setInterval(sincronizarSala, 3000);
    return () => clearInterval(timer);
  }, [salaAtiva, sincronizarSala]);

  // Trava de autenticação antes de abrir o VTT
  if (!usuarioLogado) {
    return (
      <TelaAuth
        onAutenticado={(user: UsuarioDTO) => {
          setUsuarioLogado(user);
          setPapel(user.papel);
          setNomeChar(user.nome);
        }}
      />
    );
  }

  const handleCriarSalaOnline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tituloNovaSala.trim()) return;
    try {
      const criada = await mesaApi.criarCampanha({
        titulo: tituloNovaSala.trim(),
        sistemaBase: sistema,
        mestreNome: usuarioLogado.nome || nomeChar || 'Mestre'
      });
      setSalaAtiva(criada);
      setPapel('MESTRE');
      setPainelSalaAberto(false);
      setTituloNovaSala('');
    } catch {
      alert('Não foi possível conectar na API Java. Verifique se o servidor está ativo.');
    }
  };

  const handleEntrarSalaOnline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codigoEntrada.trim()) return;
    try {
      const encontrada = await mesaApi.entrarPorCodigo(codigoEntrada);
      setSalaAtiva(encontrada);
      setSistema(encontrada.sistemaBase);
      setPainelSalaAberto(false);
      setCodigoEntrada('');
    } catch {
      alert('Código de sala não encontrado ou API offline.');
    }
  };

  const salvarFichaNoMysql = async () => {
    if (!salaAtiva) return;
    setSalvandoBanco(true);
    try {
      const salva = await mesaApi.salvarPersonagem(salaAtiva.id, {
        id: fichaDbId,
        nome: nomeChar,
        tipo: 'JOGADOR',
        donoNome: usuarioLogado.login,
        pvAtual: pv.atual,
        pvMax: pv.max,
        recursoNome: recurso.nome,
        recursoAtual: recurso.atual,
        recursoMax: recurso.max,
        iniciativa: 0,
        dadosJson: JSON.stringify({
          atributos,
          pericias,
          condicoesAtivas,
          equipados
        })
      });
      setFichaDbId(salva.id);
      alert('Ficha salva no banco com sucesso!');
    } catch {
      alert('Erro ao salvar ficha no banco.');
    } finally {
      setSalvandoBanco(false);
    }
  };

  const podeEditarFicha = papel === 'JOGADOR';

  const dispararRolagem = async (
    rotulo: string,
    valorBonus: number,
    formulaCustom?: string,
    forcarModoPadrao?: boolean
  ) => {
    let formulaFinal = formulaCustom;
    if (!formulaFinal) {
      if (sistema === 'SOMA_2D6') {
        formulaFinal = `2d6${valorBonus >= 0 ? `+${valorBonus}` : valorBonus}`;
      } else {
        const qtdDados = Math.max(1, valorBonus);
        formulaFinal = `${qtdDados}d20kh1`;
      }
    }

    const modoExecucao = forcarModoPadrao ? 'D20_PADRAO' : sistema;

    try {
      const resultado = rolarDados(
        formulaFinal,
        papel === 'MESTRE' ? `Mestre (${usuarioLogado.nome})` : nomeChar,
        rotulo,
        modoExecucao
      );
      setHistorico((prev) => [resultado, ...prev.slice(0, 14)]);

      if (salaAtiva) {
        await mesaApi.registrarRolagem(salaAtiva.id, {
          personagem: resultado.personagem,
          rotulo: resultado.rotulo,
          formula: resultado.formula,
          dadosRolados: JSON.stringify(resultado.dadosRolados),
          total: resultado.total,
          faixa2d6: resultado.faixa2d6 || null
        });
      }
    } catch {
      alert(
        `Fórmula inválida: "${formulaFinal}". Use padrões como 1d20+6, 2d6+3, 3d20kh1 ou 2d8+4.`
      );
    }
  };

  const alternarCondicao = (condicao: string) => {
    if (!podeEditarFicha) return;
    if (condicoesAtivas.includes(condicao)) {
      setCondicoesAtivas(condicoesAtivas.filter((c: string) => c !== condicao));
    } else {
      setCondicoesAtivas([...condicoesAtivas, condicao]);
    }
  };

  const adicionarSubTarefa = (pistaId: string) => {
    const texto = (novaSubTarefaTexto[pistaId] || '').trim();
    if (!texto) return;

    setPistas(
      pistas.map((p: PistaCard) => {
        if (p.id !== pistaId) return p;
        return {
          ...p,
          checklist: [...p.checklist, { id: crypto.randomUUID(), texto, concluida: false }]
        };
      })
    );
    setNovaSubTarefaTexto({ ...novaSubTarefaTexto, [pistaId]: '' });
  };

  const alternarSubTarefa = (pistaId: string, subId: string) => {
    setPistas(
      pistas.map((p: PistaCard) => {
        if (p.id !== pistaId) return p;
        return {
          ...p,
          checklist: p.checklist.map((s: SubTarefaPista) =>
            s.id === subId ? { ...s, concluida: !s.concluida } : s
          )
        };
      })
    );
  };

  const salvarNovoAtaqueNoNpc = async (e: React.FormEvent, npcId: string) => {
    e.preventDefault();
    if (!novoAtaque.nome.trim()) return;

    const atualizados = npcs.map((npc: NpcFicha) => {
      if (npc.id !== npcId) return npc;
      return {
        ...npc,
        ataques: [
          ...npc.ataques,
          {
            id: crypto.randomUUID(),
            nome: novoAtaque.nome.trim(),
            categoria: novoAtaque.categoria,
            dadoAcerto: novoAtaque.dadoAcerto.trim(),
            dadoDano: novoAtaque.dadoDano.trim(),
            descricao: novoAtaque.descricao.trim()
          }
        ]
      };
    });

    setNpcs(atualizados);

    if (salaAtiva) {
      const alvo = atualizados.find((n: NpcFicha) => n.id === npcId);
      if (alvo) {
        await mesaApi.salvarPersonagem(salaAtiva.id, {
          id: Number(alvo.id) || null,
          nome: alvo.nome,
          tipo: 'NPC_AMEACA',
          pvAtual: alvo.pvAtual,
          pvMax: alvo.pvMax,
          iniciativa: alvo.iniciativa,
          notaMestre: alvo.nota,
          dadosJson: JSON.stringify(alvo.ataques)
        });
      }
    }

    setNovoAtaque({
      nome: '',
      categoria: 'CORPO A CORPO',
      dadoAcerto: '1d20+5',
      dadoDano: '1d8+3',
      descricao: ''
    });
    setNpcEditandoAtaqueId(null);
  };

  const avancarTurno = () => {
    if (turnos.length === 0) return;
    if (turnoAtualIdx + 1 >= turnos.length) {
      setTurnoAtualIdx(0);
      setRodada(rodada + 1);
    } else {
      setTurnoAtualIdx(turnoAtualIdx + 1);
    }
  };

  const resetarDadosLocais = () => {
    if (confirm('Deseja restaurar os dados locais da ficha para os valores iniciais?')) {
      const contaAtual = localStorage.getItem('grimorio_usuario');
      localStorage.clear();
      if (contaAtual) localStorage.setItem('grimorio_usuario', contaAtual);
      window.location.reload();
    }
  };

  const pctPv = Math.min(100, Math.max(0, (pv.atual / (pv.max || 1)) * 100));
  const pctRecurso = Math.min(100, Math.max(0, (recurso.atual / (recurso.max || 1)) * 100));

  const pistasVisiveis = pistas.filter((p: PistaCard) => {
    if (papel === 'JOGADOR' && p.ocultaDoGrupo) return false;
    if (filtroPista !== 'TODAS' && p.tipo !== filtroPista) return false;
    return true;
  });

  const turnosOrdenados = [...turnos].sort((a, b) => b.iniciativa - a.iniciativa);

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-100 pb-40 font-sans selection:bg-red-900 selection:text-white">
      {/* CABEÇALHO SANGUE & OBSIDIANA */}
      <header className="sticky top-0 z-20 bg-black/95 backdrop-blur border-b border-red-950/70 px-3 py-2.5 space-y-2 shadow-lg shadow-red-950/10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-red-950/50 border border-red-800/50">
              <Dices className="text-red-500 w-5 h-5" />
            </div>
            <div>
              <span className="font-black tracking-wider uppercase text-sm sm:text-base text-zinc-100 block leading-none">
                Grimório <span className="text-red-600">VTT</span>
              </span>
              <span className="text-[10px] text-zinc-500 uppercase tracking-widest">
                {salaAtiva
                  ? `${salaAtiva.titulo} • Cód: ${salaAtiva.codigoConvite}`
                  : `${usuarioLogado.nome} • ${sistema === 'SOMA_2D6' ? '2d6' : 'd20'}`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <button
              onClick={() => setPainelSalaAberto(!painelSalaAberto)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold border text-[11px] transition ${
                salaAtiva
                  ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-400'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-red-800'
              }`}
            >
              {salaAtiva ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {salaAtiva ? salaAtiva.codigoConvite : 'Sala'}
            </button>

            <select
              value={sistema}
              onChange={(e) => setSistema(e.target.value as 'SOMA_2D6' | 'MAIOR_D20')}
              className="bg-zinc-950 border border-red-950/80 rounded-lg px-2 py-1.5 text-zinc-200 text-[11px] max-w-[95px] sm:max-w-none focus:outline-none focus:border-red-600"
            >
              <option value="SOMA_2D6">Evidências (2d6)</option>
              <option value="MAIOR_D20">Coroa / Invertido (d20)</option>
            </select>

            <button
              onClick={() => setPapel(papel === 'JOGADOR' ? 'MESTRE' : 'JOGADOR')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold transition text-[11px] ${
                papel === 'MESTRE'
                  ? 'bg-red-700 text-white border border-red-500 shadow-sm shadow-red-600/40'
                  : 'bg-zinc-900 text-red-400 border border-red-900/60 hover:bg-red-950/40'
              }`}
            >
              {papel === 'MESTRE' ? <Shield className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
              {papel === 'MESTRE' ? 'Mestre' : 'Jogador'}
            </button>

            <button
              onClick={() => {
                localStorage.removeItem('grimorio_usuario');
                setUsuarioLogado(null);
                setSalaAtiva(null);
              }}
              title="Sair da conta"
              className="bg-zinc-900 border border-zinc-800 hover:border-red-800 text-zinc-400 hover:text-red-400 p-1.5 rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* PAINEL EXPANSÍVEL DE CONEXÃO COM O SERVIDOR */}
        {painelSalaAberto && (
          <div className="bg-zinc-950 border border-red-900/60 rounded-xl p-3 space-y-3 text-xs">
            {salaAtiva ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-emerald-400">
                    Conectado à Mesa: {salaAtiva.titulo}
                  </div>
                  <div className="text-zinc-400 text-[11px]">
                    Código de convite para os jogadores:{' '}
                    <strong className="text-white bg-zinc-900 px-2 py-0.5 rounded select-all">
                      {salaAtiva.codigoConvite}
                    </strong>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setSalaAtiva(null);
                    setFichaDbId(null);
                  }}
                  className="bg-red-950/60 border border-red-800/60 text-red-300 px-3 py-1.5 rounded-lg font-bold flex items-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sair da Sala
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <form onSubmit={handleCriarSalaOnline} className="space-y-1.5">
                  <div className="font-bold text-red-400 uppercase text-[10px]">
                    Criar Nova Mesa (Mestre)
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      placeholder="Nome da Campanha..."
                      value={tituloNovaSala}
                      onChange={(e) => setTituloNovaSala(e.target.value)}
                      className="flex-1 bg-black border border-zinc-800 rounded-lg px-2.5 py-1.5"
                    />
                    <button
                      type="submit"
                      className="bg-red-700 hover:bg-red-600 text-white font-bold px-3 rounded-lg"
                    >
                      Criar
                    </button>
                  </div>
                </form>

                <form onSubmit={handleEntrarSalaOnline} className="space-y-1.5">
                  <div className="font-bold text-zinc-400 uppercase text-[10px]">
                    Entrar em Mesa (Jogador)
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      placeholder="Código (ex: A1B2C3)"
                      value={codigoEntrada}
                      onChange={(e) => setCodigoEntrada(e.target.value)}
                      className="flex-1 bg-black border border-zinc-800 rounded-lg px-2.5 py-1.5 uppercase"
                    />
                    <button
                      type="submit"
                      className="bg-zinc-800 hover:bg-zinc-700 text-white font-bold px-3 rounded-lg"
                    >
                      Entrar
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}
      </header>

      {/* BARRA DE NAVEGAÇÃO MOBILE (5 ABAS) */}
      <nav className="grid grid-cols-5 bg-zinc-950 border-b border-red-950/50 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider">
        <button
          onClick={() => setAba('FICHA')}
          className={`py-2.5 flex flex-col items-center gap-1 border-b-2 transition ${
            aba === 'FICHA'
              ? 'border-red-600 text-red-500 bg-red-950/15'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <User className="w-4 h-4" />
          Ficha
        </button>
        <button
          onClick={() => setAba('PISTAS')}
          className={`py-2.5 flex flex-col items-center gap-1 border-b-2 transition ${
            aba === 'PISTAS'
              ? 'border-red-600 text-red-500 bg-red-950/15'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <Search className="w-4 h-4" />
          Pistas
        </button>
        <button
          onClick={() => setAba('COMPENDIO')}
          className={`py-2.5 flex flex-col items-center gap-1 border-b-2 transition ${
            aba === 'COMPENDIO'
              ? 'border-red-600 text-red-500 bg-red-950/15'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Grimório
        </button>
        <button
          onClick={() => setAba('INVENTARIO')}
          className={`py-2.5 flex flex-col items-center gap-1 border-b-2 transition ${
            aba === 'INVENTARIO'
              ? 'border-red-600 text-red-500 bg-red-950/15'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <Backpack className="w-4 h-4" />
          Grupo
        </button>
        <button
          onClick={() => setAba('NPCS')}
          className={`py-2.5 flex flex-col items-center gap-1 border-b-2 transition ${
            aba === 'NPCS'
              ? 'border-red-600 text-red-500 bg-red-950/15'
              : 'border-transparent text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <Skull className="w-4 h-4" />
          Combate
        </button>
      </nav>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="max-w-3xl mx-auto p-3 sm:p-4 space-y-4">
        {aba === 'FICHA' && (
          <div className="space-y-4">
            {!podeEditarFicha && (
              <div className="flex items-center gap-2 bg-red-950/30 border border-red-800/50 text-red-200 text-xs px-3 py-2 rounded-lg">
                <Eye className="w-4 h-4 text-red-500 shrink-0" />
                Visão do Mestre: Acompanhando ficha em modo somente leitura.
              </div>
            )}

            <div className="bg-zinc-950 border border-red-950/60 rounded-xl p-4 space-y-4 shadow-md">
              <div className="flex items-center justify-between gap-2 border-b border-red-950/50 pb-2">
                <input
                  disabled={!podeEditarFicha}
                  value={nomeChar}
                  onChange={(e) => setNomeChar(e.target.value)}
                  className="w-full bg-transparent text-xl font-black tracking-tight text-zinc-100 focus:outline-none disabled:opacity-90"
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  {salaAtiva && podeEditarFicha && (
                    <button
                      onClick={salvarFichaNoMysql}
                      disabled={salvandoBanco}
                      className="bg-red-700 hover:bg-red-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {salvandoBanco ? 'Salvando...' : 'Salvar no Banco'}
                    </button>
                  )}
                  <button
                    onClick={resetarDadosLocais}
                    title="Resetar dados locais"
                    className="text-zinc-600 hover:text-red-500 p-1"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* PV */}
                <div className="bg-black p-3 rounded-lg border border-red-950/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-red-500">
                      Vitalidade (PV)
                    </span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        disabled={!podeEditarFicha}
                        value={pv.atual}
                        onChange={(e) => setPv({ ...pv, atual: Number(e.target.value) })}
                        className="w-12 bg-zinc-900 border border-red-900/50 rounded px-1.5 py-0.5 text-center font-black text-red-500 text-sm"
                      />
                      <span className="text-zinc-600">/</span>
                      <input
                        type="number"
                        disabled={!podeEditarFicha}
                        value={pv.max}
                        onChange={(e) => setPv({ ...pv, max: Number(e.target.value) })}
                        className="w-12 bg-zinc-900 border border-zinc-800 rounded px-1.5 py-0.5 text-center text-zinc-400 text-sm"
                      />
                    </div>
                  </div>
                  <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-red-900 to-red-600 transition-all duration-300"
                      style={{ width: `${pctPv}%` }}
                    />
                  </div>
                  {podeEditarFicha && (
                    <div className="flex justify-end gap-1 pt-1">
                      {[-5, -1, 1, 5].map((delta: number) => (
                        <button
                          key={delta}
                          onClick={() =>
                            setPv({ ...pv, atual: Math.max(0, Math.min(pv.max, pv.atual + delta)) })
                          }
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            delta < 0
                              ? 'bg-red-950/40 border-red-900/50 text-red-400'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-300'
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Vontade / PE */}
                <div className="bg-black p-3 rounded-lg border border-zinc-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <input
                      disabled={!podeEditarFicha}
                      value={recurso.nome}
                      onChange={(e) => setRecurso({ ...recurso, nome: e.target.value })}
                      className="bg-transparent text-xs font-bold uppercase tracking-wider text-zinc-300 w-28 focus:outline-none"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        disabled={!podeEditarFicha}
                        value={recurso.atual}
                        onChange={(e) => setRecurso({ ...recurso, atual: Number(e.target.value) })}
                        className="w-12 bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-center font-black text-zinc-100 text-sm"
                      />
                      <span className="text-zinc-600">/</span>
                      <input
                        type="number"
                        disabled={!podeEditarFicha}
                        value={recurso.max}
                        onChange={(e) => setRecurso({ ...recurso, max: Number(e.target.value) })}
                        className="w-12 bg-zinc-900 border border-zinc-800 rounded px-1.5 py-0.5 text-center text-zinc-400 text-sm"
                      />
                    </div>
                  </div>
                  <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-zinc-600 to-zinc-300 transition-all duration-300"
                      style={{ width: `${pctRecurso}%` }}
                    />
                  </div>
                  {podeEditarFicha && (
                    <div className="flex justify-end gap-1 pt-1">
                      {[-3, -1, 1, 3].map((delta: number) => (
                        <button
                          key={delta}
                          onClick={() =>
                            setRecurso({
                              ...recurso,
                              atual: Math.max(0, Math.min(recurso.max, recurso.atual + delta))
                            })
                          }
                          className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-900 border border-zinc-800 text-zinc-300"
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Condições / Estados */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 text-red-500" /> Condições & Estados
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CONDICOES_PADRAO.map((cond: string) => {
                    const ativa = condicoesAtivas.includes(cond);
                    return (
                      <button
                        key={cond}
                        onClick={() => alternarCondicao(cond)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                          ativa
                            ? 'bg-red-700 border-red-500 text-white shadow-sm shadow-red-600/30'
                            : 'bg-black border-zinc-800 text-zinc-500 hover:border-zinc-700'
                        }`}
                      >
                        {cond}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Atributos */}
            <div className="bg-zinc-950 border border-red-950/60 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-red-500 uppercase tracking-widest">
                  Atributos
                </h2>
                {podeEditarFicha && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!novoAttrNome.trim()) return;
                      setAtributos([
                        ...atributos,
                        { id: crypto.randomUUID(), nome: novoAttrNome.trim(), valor: 1 }
                      ]);
                      setNovoAttrNome('');
                    }}
                    className="flex gap-1"
                  >
                    <input
                      placeholder="Novo atributo..."
                      value={novoAttrNome}
                      onChange={(e) => setNovoAttrNome(e.target.value)}
                      className="bg-black border border-red-950/70 rounded-lg px-2 py-1 text-xs w-28 focus:outline-none focus:border-red-600"
                    />
                    <button
                      type="submit"
                      className="bg-red-950/60 hover:bg-red-900/60 text-red-400 border border-red-800/50 px-2.5 py-1 rounded-lg text-xs font-bold"
                    >
                      +
                    </button>
                  </form>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {atributos.map((attr: Atributo, idx: number) => (
                  <div
                    key={attr.id}
                    className="relative bg-black border border-red-950/70 rounded-lg p-3 flex flex-col items-center gap-2"
                  >
                    {podeEditarFicha && (
                      <button
                        onClick={() =>
                          setAtributos(atributos.filter((a: Atributo) => a.id !== attr.id))
                        }
                        className="absolute top-1.5 right-1.5 text-zinc-700 hover:text-red-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      {attr.nome}
                    </span>
                    <input
                      type="number"
                      disabled={!podeEditarFicha}
                      value={attr.valor}
                      onChange={(e) => {
                        const copia = [...atributos];
                        copia[idx].valor = Number(e.target.value);
                        setAtributos(copia);
                      }}
                      className="w-16 text-center text-xl font-black bg-zinc-950 border border-zinc-800 rounded py-1 text-zinc-100"
                    />
                    <button
                      onClick={() => dispararRolagem(`Teste de ${attr.nome}`, attr.valor)}
                      className="w-full text-xs bg-red-700 hover:bg-red-600 active:scale-95 text-white font-bold py-1.5 rounded flex items-center justify-center gap-1 transition"
                    >
                      <Dices className="w-3.5 h-3.5" /> Rolar
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Perícias */}
            <div className="bg-zinc-950 border border-red-950/60 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-red-500 uppercase tracking-widest">
                  Perícias
                </h2>
                {podeEditarFicha && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!novaPericiaNome.trim()) return;
                      setPericias([
                        ...pericias,
                        { id: crypto.randomUUID(), nome: novaPericiaNome.trim(), bonus: 1 }
                      ]);
                      setNovaPericiaNome('');
                    }}
                    className="flex gap-1"
                  >
                    <input
                      placeholder="Nova perícia..."
                      value={novaPericiaNome}
                      onChange={(e) => setNovaPericiaNome(e.target.value)}
                      className="bg-black border border-red-950/70 rounded-lg px-2 py-1 text-xs w-32 focus:outline-none focus:border-red-600"
                    />
                    <button
                      type="submit"
                      className="bg-red-950/60 hover:bg-red-900/60 text-red-400 border border-red-800/50 px-2.5 py-1 rounded-lg text-xs font-bold"
                    >
                      +
                    </button>
                  </form>
                )}
              </div>

              <div className="space-y-2">
                {pericias.map((pericia: Pericia, idx: number) => (
                  <div
                    key={pericia.id}
                    className="flex items-center justify-between bg-black border border-zinc-900 px-3 py-2 rounded-lg"
                  >
                    <div className="flex items-center gap-2">
                      {podeEditarFicha && (
                        <button
                          onClick={() =>
                            setPericias(pericias.filter((p: Pericia) => p.id !== pericia.id))
                          }
                          className="text-zinc-700 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <span className="font-semibold text-sm text-zinc-200">{pericia.nome}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        disabled={!podeEditarFicha}
                        value={pericia.bonus}
                        onChange={(e) => {
                          const copia = [...pericias];
                          copia[idx].bonus = Number(e.target.value);
                          setPericias(copia);
                        }}
                        className="w-12 text-center text-sm font-bold bg-zinc-950 border border-zinc-800 rounded py-1"
                      />
                      <button
                        onClick={() => dispararRolagem(pericia.nome, pericia.bonus)}
                        className="bg-red-700 hover:bg-red-600 active:scale-95 text-white font-bold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1 transition"
                      >
                        <Dices className="w-3.5 h-3.5" />
                        {sistema === 'SOMA_2D6'
                          ? `2d6+${pericia.bonus}`
                          : `${Math.max(1, pericia.bonus)}d20`}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Armas, Magias & Poderes Equipados */}
            <div className="bg-zinc-950 border border-red-950/60 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-red-500 uppercase tracking-widest flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Magias, Armas & Poderes Equipados
                </h2>
                <button
                  onClick={() => setAba('COMPENDIO')}
                  className="text-[11px] text-red-400 hover:underline"
                >
                  + Pegar do Grimório
                </button>
              </div>

              {equipados.length === 0 ? (
                <p className="text-xs text-zinc-600">
                  Nenhum item equipado. Vá na aba <strong>Grimório</strong> para equipar magias ou
                  armas criadas pelo Mestre.
                </p>
              ) : (
                <div className="space-y-2">
                  {equipados.map((eq: ItemCompendio) => (
                    <div
                      key={eq.id}
                      className="bg-black border border-red-950/50 rounded-lg p-3 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase text-red-500">
                          {eq.categoria}
                        </span>
                        <div className="font-bold text-sm text-zinc-100">{eq.nome}</div>
                        <p className="text-xs text-zinc-500">{eq.descricao}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {eq.formula && (
                          <button
                            onClick={() => dispararRolagem(eq.nome, 0, eq.formula, true)}
                            className="bg-red-700 hover:bg-red-600 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1"
                          >
                            <Dices className="w-3.5 h-3.5" /> {eq.formula}
                          </button>
                        )}
                        {podeEditarFicha && (
                          <button
                            onClick={() =>
                              setEquipados(equipados.filter((e: ItemCompendio) => e.id !== eq.id))
                            }
                            className="p-1.5 text-zinc-600 hover:text-red-500"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ABA 2: MURAL DE INVESTIGAÇÃO & PISTAS */}
        {aba === 'PISTAS' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!novaPista.titulo.trim()) return;

                const payload = {
                  titulo: novaPista.titulo.trim(),
                  origem: novaPista.origem.trim() || 'Descoberta em campo',
                  tipo: novaPista.tipo,
                  status: 'EM ANÁLISE' as const,
                  descricao: novaPista.descricao.trim(),
                  ocultaDoGrupo: papel === 'MESTRE' ? novaPista.ocultaDoGrupo : false,
                  checklist: []
                };

                if (salaAtiva) {
                  try {
                    await mesaApi.salvarPista(salaAtiva.id, {
                      ...payload,
                      checklistJson: '[]'
                    });
                    await sincronizarSala();
                  } catch {
                    alert('Erro ao salvar pista no banco.');
                  }
                } else {
                  setPistas([{ id: crypto.randomUUID(), ...payload }, ...pistas]);
                }

                setNovaPista({
                  titulo: '',
                  origem: '',
                  tipo: 'PISTA CHAVE',
                  descricao: '',
                  ocultaDoGrupo: false
                });
              }}
              className="bg-zinc-950 border border-red-900/50 rounded-xl p-4 space-y-3"
            >
              <h2 className="text-xs font-bold uppercase tracking-widest text-red-500 flex items-center gap-1.5">
                <Search className="w-4 h-4" /> Registrar Nova Pista / Evidência
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  placeholder="Título da pista (ex: Carta Rasgada)"
                  value={novaPista.titulo}
                  onChange={(e) => setNovaPista({ ...novaPista, titulo: e.target.value })}
                  className="sm:col-span-2 bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs"
                />
                <select
                  value={novaPista.tipo}
                  onChange={(e) =>
                    setNovaPista({ ...novaPista, tipo: e.target.value as PistaCard['tipo'] })
                  }
                  className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200"
                >
                  <option value="PISTA CHAVE">Pista Chave</option>
                  <option value="SUSPEITO">Suspeito / NPC</option>
                  <option value="RITUAL / OCULTO">Ritual / Oculto</option>
                  <option value="LOCAL">Local / Cena</option>
                </select>
              </div>

              <input
                placeholder="Onde foi encontrada / Fonte (ex: Escritório do Diretor)"
                value={novaPista.origem}
                onChange={(e) => setNovaPista({ ...novaPista, origem: e.target.value })}
                className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs"
              />

              <textarea
                placeholder="Detalhes da evidência, símbolos, testemunhos ou conexões..."
                value={novaPista.descricao}
                onChange={(e) => setNovaPista({ ...novaPista, descricao: e.target.value })}
                className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs h-16"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                {papel === 'MESTRE' ? (
                  <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={novaPista.ocultaDoGrupo}
                      onChange={(e) =>
                        setNovaPista({ ...novaPista, ocultaDoGrupo: e.target.checked })
                      }
                      className="accent-red-600"
                    />
                    Manter oculta dos jogadores até ser descoberta
                  </label>
                ) : (
                  <span />
                )}

                <button
                  type="submit"
                  className="bg-red-700 hover:bg-red-600 text-white font-bold px-4 py-2 rounded-lg text-xs uppercase tracking-wider"
                >
                  Fixar no Mural
                </button>
              </div>
            </form>

            {/* Filtros */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {['TODAS', 'PISTA CHAVE', 'SUSPEITO', 'RITUAL / OCULTO', 'LOCAL'].map(
                (cat: string) => (
                  <button
                    key={cat}
                    onClick={() => setFiltroPista(cat)}
                    className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${
                      filtroPista === cat
                        ? 'bg-red-700 border-red-500 text-white'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>

            {/* Cartões de Evidência */}
            <div className="space-y-3">
              {pistasVisiveis.map((pista: PistaCard) => (
                <div
                  key={pista.id}
                  className={`bg-zinc-950 border rounded-xl p-4 space-y-3 ${
                    pista.ocultaDoGrupo ? 'border-amber-600/50' : 'border-red-950/70'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-red-950 text-red-400 border border-red-900/40">
                          {pista.tipo}
                        </span>
                        {pista.ocultaDoGrupo && (
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-amber-950 text-amber-400 border border-amber-800/50">
                            Oculta (Só Mestre)
                          </span>
                        )}
                      </div>
                      <h3 className="font-black text-base text-zinc-100">{pista.titulo}</h3>
                      <p className="text-[11px] text-zinc-500">Origem: {pista.origem}</p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={pista.status}
                        onChange={(e) =>
                          setPistas(
                            pistas.map((p: PistaCard) =>
                              p.id === pista.id
                                ? { ...p, status: e.target.value as PistaCard['status'] }
                                : p
                            )
                          )
                        }
                        className="bg-black border border-zinc-800 rounded px-2 py-1 text-[10px] font-bold text-zinc-300"
                      >
                        <option value="EM ANÁLISE">Em Análise</option>
                        <option value="CONECTADA">Conectada</option>
                        <option value="DESCARTADA">Descartada</option>
                      </select>

                      {papel === 'MESTRE' && pista.ocultaDoGrupo && (
                        <button
                          onClick={async () => {
                            if (salaAtiva && !isNaN(Number(pista.id))) {
                              await mesaApi.revelarPista(Number(pista.id));
                              await sincronizarSala();
                            } else {
                              setPistas(
                                pistas.map((p: PistaCard) =>
                                  p.id === pista.id ? { ...p, ocultaDoGrupo: false } : p
                                )
                              );
                            }
                          }}
                          className="bg-red-800 hover:bg-red-700 text-white px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1"
                        >
                          <Share2 className="w-3 h-3" /> Revelar
                        </button>
                      )}

                      <button
                        onClick={async () => {
                          if (salaAtiva && !isNaN(Number(pista.id))) {
                            await mesaApi.deletarPista(Number(pista.id));
                            await sincronizarSala();
                          } else {
                            setPistas(pistas.filter((p: PistaCard) => p.id !== pista.id));
                          }
                        }}
                        className="text-zinc-700 hover:text-red-500 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {pista.descricao && (
                    <p className="text-xs text-zinc-300 bg-black/70 p-2.5 rounded-lg border border-zinc-900">
                      {pista.descricao}
                    </p>
                  )}

                  <div className="space-y-1.5 pt-1 border-t border-zinc-900">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                      Passos de Investigação
                    </span>
                    {pista.checklist.map((sub: SubTarefaPista) => (
                      <div
                        key={sub.id}
                        onClick={() => alternarSubTarefa(pista.id, sub.id)}
                        className="flex items-center gap-2 text-xs cursor-pointer py-0.5 text-zinc-300 hover:text-white"
                      >
                        {sub.concluida ? (
                          <CheckSquare className="w-3.5 h-3.5 text-red-500 shrink-0" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                        )}
                        <span className={sub.concluida ? 'line-through text-zinc-600' : ''}>
                          {sub.texto}
                        </span>
                      </div>
                    ))}

                    <div className="flex gap-1.5 pt-1">
                      <input
                        placeholder="Adicionar etapa (ex: Interrogar testemunha)..."
                        value={novaSubTarefaTexto[pista.id] || ''}
                        onChange={(e) =>
                          setNovaSubTarefaTexto({
                            ...novaSubTarefaTexto,
                            [pista.id]: e.target.value
                          })
                        }
                        className="flex-1 bg-black border border-zinc-800 rounded px-2.5 py-1 text-[11px]"
                      />
                      <button
                        onClick={() => adicionarSubTarefa(pista.id)}
                        className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-red-400 px-2.5 py-1 rounded text-xs font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ABA 3: GRIMÓRIO / COMPÊNDIO HOMEBREW */}
        {aba === 'COMPENDIO' && (
          <div className="space-y-4">
            {papel === 'MESTRE' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!novoItem.nome.trim()) return;

                  if (salaAtiva) {
                    try {
                      await mesaApi.salvarItemCompendio(salaAtiva.id, novoItem);
                      await sincronizarSala();
                    } catch {
                      alert('Erro ao salvar no banco.');
                    }
                  } else {
                    setCompendio([...compendio, { ...novoItem, id: crypto.randomUUID() }]);
                  }

                  setNovoItem({ categoria: 'MAGIA', nome: '', formula: '2d6+1', descricao: '' });
                }}
                className="bg-zinc-950 border border-red-800/50 rounded-xl p-4 space-y-3"
              >
                <h2 className="text-xs font-bold uppercase tracking-widest text-red-500 flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Forjar Novo Item / Magia na Campanha
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={novoItem.categoria}
                    onChange={(e) =>
                      setNovoItem({
                        ...novoItem,
                        categoria: e.target.value as ItemCompendio['categoria']
                      })
                    }
                    className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200"
                  >
                    <option value="MAGIA">Magia / Ritual</option>
                    <option value="ARMA">Arma</option>
                    <option value="PODER">Poder / Habilidade</option>
                    <option value="PERICIA">Perícia Customizada</option>
                    <option value="ITEM">Artefato / Item</option>
                  </select>
                  <input
                    placeholder="Dado (ex: 2d6+2 ou 1d8)"
                    value={novoItem.formula}
                    onChange={(e) => setNovoItem({ ...novoItem, formula: e.target.value })}
                    className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                <input
                  placeholder="Nome (ex: Ritual de Sangue)"
                  value={novoItem.nome}
                  onChange={(e) => setNovoItem({ ...novoItem, nome: e.target.value })}
                  className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs"
                />
                <textarea
                  placeholder="Efeito, custo de vida/vontade ou descrição..."
                  value={novoItem.descricao}
                  onChange={(e) => setNovoItem({ ...novoItem, descricao: e.target.value })}
                  className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs h-20"
                />
                <button
                  type="submit"
                  className="w-full bg-red-700 hover:bg-red-600 text-white font-bold py-2.5 rounded-lg text-xs uppercase tracking-wider"
                >
                  Adicionar ao Grimório da Mesa
                </button>
              </form>
            )}

            <div className="space-y-2.5">
              {compendio.map((item: ItemCompendio) => {
                const jaEquipado = equipados.some((e: ItemCompendio) => e.id === item.id);
                return (
                  <div
                    key={item.id}
                    className="bg-zinc-950 border border-red-950/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-red-950/60 text-red-400 border border-red-900/40">
                        {item.categoria}
                      </span>
                      <h3 className="font-bold text-base mt-1.5 text-zinc-100">{item.nome}</h3>
                      <p className="text-xs text-zinc-400 mt-1">{item.descricao}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {podeEditarFicha && (
                        <button
                          disabled={jaEquipado}
                          onClick={() => setEquipados([...equipados, item])}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                            jaEquipado
                              ? 'border-zinc-800 text-zinc-600 bg-black'
                              : 'border-red-800/60 text-red-300 bg-red-950/30 hover:bg-red-900/40'
                          }`}
                        >
                          {jaEquipado ? 'Equipado' : '+ Ficha'}
                        </button>
                      )}
                      {item.formula && (
                        <button
                          onClick={() => dispararRolagem(item.nome, 0, item.formula, true)}
                          className="bg-red-700 hover:bg-red-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1"
                        >
                          <Dices className="w-3.5 h-3.5" /> {item.formula}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ABA 4: INVENTÁRIO COMPARTILHADO */}
        {aba === 'INVENTARIO' && (
          <div className="bg-zinc-950 border border-red-950/60 rounded-xl p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-widest text-red-500">
              Inventário Compartilhado do Grupo
            </h2>
            <div className="flex gap-2">
              <input
                placeholder="Adicionar suprimento, chave ou artefato..."
                value={novoItemInv}
                onChange={(e) => setNovoItemInv(e.target.value)}
                className="flex-1 bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs"
              />
              <button
                onClick={() => {
                  if (!novoItemInv.trim()) return;
                  setInventarioGrupo([
                    ...inventarioGrupo,
                    { id: crypto.randomUUID(), nome: novoItemInv, qtd: 1 }
                  ]);
                  setNovoItemInv('');
                }}
                className="bg-red-700 hover:bg-red-600 text-white font-bold px-4 rounded-lg text-sm"
              >
                +
              </button>
            </div>
            <ul className="divide-y divide-zinc-900">
              {inventarioGrupo.map((item: ItemInventarioGrupo, idx: number) => (
                <li key={item.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="text-zinc-200">{item.nome}</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        const copia = [...inventarioGrupo];
                        if (copia[idx].qtd > 1) {
                          copia[idx].qtd -= 1;
                          setInventarioGrupo(copia);
                        } else {
                          setInventarioGrupo(
                            inventarioGrupo.filter((i: ItemInventarioGrupo) => i.id !== item.id)
                          );
                        }
                      }}
                      className="bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded text-xs font-bold"
                    >
                      -
                    </button>
                    <span className="text-xs font-black text-red-400 w-6 text-center">
                      {item.qtd}
                    </span>
                    <button
                      onClick={() => {
                        const copia = [...inventarioGrupo];
                        copia[idx].qtd += 1;
                        setInventarioGrupo(copia);
                      }}
                      className="bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 rounded text-xs font-bold"
                    >
                      +
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ABA 5: COMBATE, TURNOS & AMEAÇAS */}
        {aba === 'NPCS' && (
          <div className="space-y-4">
            <div className="bg-zinc-950 border border-red-950/70 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-widest text-red-500">
                  Ordem de Turnos • Rodada {rodada}
                </h2>
                <div className="flex gap-1.5">
                  <button
                    onClick={avancarTurno}
                    className="bg-red-700 hover:bg-red-600 text-white px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" /> Próximo Turno
                  </button>
                  <button
                    onClick={() => {
                      setTurnos([]);
                      setTurnoAtualIdx(0);
                      setRodada(1);
                    }}
                    className="bg-zinc-900 border border-zinc-800 text-zinc-400 px-2.5 py-1 rounded-lg text-xs"
                  >
                    Limpar
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!novoCombatente.nome.trim()) return;
                  setTurnos([
                    ...turnos,
                    {
                      id: crypto.randomUUID(),
                      nome: novoCombatente.nome.trim(),
                      iniciativa: novoCombatente.iniciativa,
                      tipo: 'JOGADOR'
                    }
                  ]);
                  setNovoCombatente({ nome: '', iniciativa: 10 });
                }}
                className="flex gap-2"
              >
                <input
                  placeholder="Nome na iniciativa..."
                  value={novoCombatente.nome}
                  onChange={(e) => setNovoCombatente({ ...novoCombatente, nome: e.target.value })}
                  className="flex-1 bg-black border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  placeholder="Ini"
                  value={novoCombatente.iniciativa}
                  onChange={(e) =>
                    setNovoCombatente({ ...novoCombatente, iniciativa: Number(e.target.value) })
                  }
                  className="w-16 bg-black border border-zinc-800 rounded-lg px-2 py-1.5 text-xs text-center"
                />
                <button
                  type="submit"
                  className="bg-zinc-800 hover:bg-zinc-700 text-red-400 px-3 rounded-lg text-xs font-bold"
                >
                  +
                </button>
              </form>

              {turnosOrdenados.length > 0 && (
                <div className="space-y-1.5">
                  {turnosOrdenados.map((c: CombatenteTurno, idx: number) => {
                    const ativo = idx === turnoAtualIdx;
                    return (
                      <div
                        key={c.id}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${
                          ativo
                            ? 'bg-red-950/40 border-red-600 text-white font-bold'
                            : 'bg-black border-zinc-900 text-zinc-400'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black bg-zinc-900 px-1.5 py-0.5 rounded text-red-400">
                            {c.iniciativa}
                          </span>
                          <span>{c.nome}</span>
                          {ativo && (
                            <span className="text-[9px] uppercase bg-red-600 text-white px-1.5 py-0.5 rounded">
                              Turno Atual
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() =>
                            setTurnos(turnos.filter((t: CombatenteTurno) => t.id !== c.id))
                          }
                          className="text-zinc-600 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {papel !== 'MESTRE' ? (
              <div className="bg-zinc-950 border border-red-950/60 rounded-xl p-6 text-center text-zinc-500 text-xs space-y-2">
                <Lock className="w-6 h-6 mx-auto text-red-800" />
                <p className="font-semibold text-zinc-400">Fichas de Monstros & NPCs Ocultas</p>
                <p>
                  Alterne para a visão de Mestre no topo para gerenciar criaturas e ataques
                  múltiplos.
                </p>
              </div>
            ) : (
              <>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!novoNpc.nome.trim()) return;

                    if (salaAtiva) {
                      try {
                        await mesaApi.salvarPersonagem(salaAtiva.id, {
                          nome: novoNpc.nome.trim(),
                          tipo: 'NPC_AMEACA',
                          pvAtual: novoNpc.pvMax,
                          pvMax: novoNpc.pvMax,
                          iniciativa: novoNpc.iniciativa,
                          notaMestre: novoNpc.nota,
                          dadosJson: '[]'
                        });
                        await sincronizarSala();
                      } catch {
                        alert('Erro ao salvar criatura no banco.');
                      }
                    } else {
                      setNpcs([
                        ...npcs,
                        {
                          id: crypto.randomUUID(),
                          nome: novoNpc.nome.trim(),
                          pvAtual: novoNpc.pvMax,
                          pvMax: novoNpc.pvMax,
                          iniciativa: novoNpc.iniciativa,
                          nota: novoNpc.nota,
                          ataques: []
                        }
                      ]);
                    }

                    setNovoNpc({ nome: '', pvMax: 30, iniciativa: 10, nota: '' });
                  }}
                  className="bg-zinc-950 border border-red-800/50 rounded-xl p-4 space-y-3"
                >
                  <h2 className="text-xs font-bold uppercase tracking-widest text-red-500 flex items-center gap-1.5">
                    <Swords className="w-4 h-4" /> Criar Ficha Rápida de Ameaça / NPC
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input
                      placeholder="Nome (ex: Carniçal)"
                      value={novoNpc.nome}
                      onChange={(e) => setNovoNpc({ ...novoNpc, nome: e.target.value })}
                      className="col-span-2 bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      placeholder="PV Máximo"
                      value={novoNpc.pvMax}
                      onChange={(e) => setNovoNpc({ ...novoNpc, pvMax: Number(e.target.value) })}
                      className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Iniciativa"
                      value={novoNpc.iniciativa}
                      onChange={(e) =>
                        setNovoNpc({ ...novoNpc, iniciativa: Number(e.target.value) })
                      }
                      className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                  <input
                    placeholder="Passivas, fraquezas, deslocamento ou notas secretas..."
                    value={novoNpc.nota}
                    onChange={(e) => setNovoNpc({ ...novoNpc, nota: e.target.value })}
                    className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full bg-red-700 hover:bg-red-600 text-white font-bold py-2.5 rounded-lg text-xs uppercase tracking-wider"
                  >
                    Criar Ficha da Criatura
                  </button>
                </form>

                <div className="space-y-4">
                  {[...npcs]
                    .sort((a, b) => b.iniciativa - a.iniciativa)
                    .map((npc: NpcFicha) => {
                      const idxOriginal = npcs.findIndex((item: NpcFicha) => item.id === npc.id);
                      const formularioAberto = npcEditandoAtaqueId === npc.id;

                      return (
                        <div
                          key={npc.id}
                          className="bg-zinc-950 border border-red-950/70 rounded-xl p-4 space-y-3 shadow-md"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-900 pb-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black bg-red-950 text-red-400 border border-red-900/50 px-2 py-0.5 rounded">
                                  INI {npc.iniciativa}
                                </span>
                                <h3 className="font-black text-base text-zinc-100">{npc.nome}</h3>
                                <button
                                  onClick={() =>
                                    setTurnos([
                                      ...turnos,
                                      {
                                        id: crypto.randomUUID(),
                                        nome: npc.nome,
                                        iniciativa: npc.iniciativa,
                                        tipo: 'AMEAÇA'
                                      }
                                    ])
                                  }
                                  className="text-[10px] bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 px-2 py-0.5 rounded"
                                >
                                  + Turno
                                </button>
                                <button
                                  onClick={async () => {
                                    if (salaAtiva && !isNaN(Number(npc.id))) {
                                      await mesaApi.deletarPersonagem(Number(npc.id));
                                      await sincronizarSala();
                                    } else {
                                      setNpcs(npcs.filter((n: NpcFicha) => n.id !== npc.id));
                                    }
                                  }}
                                  className="text-zinc-600 hover:text-red-500"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              {npc.nota && <p className="text-xs text-zinc-400">{npc.nota}</p>}
                            </div>

                            <div className="flex items-center gap-1.5 bg-black px-2.5 py-1.5 rounded-lg border border-red-950/60 text-xs">
                              <span className="text-red-500 font-bold">PV:</span>
                              <input
                                type="number"
                                value={npc.pvAtual}
                                onChange={(e) => {
                                  const copia = [...npcs];
                                  copia[idxOriginal].pvAtual = Number(e.target.value);
                                  setNpcs(copia);
                                }}
                                className="w-12 bg-zinc-900 border border-red-900/50 rounded px-1 py-0.5 text-center font-black text-red-500"
                              />
                              <span className="text-zinc-600">/ {npc.pvMax}</span>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                                Ataques & Ações Especiais
                              </span>
                              <button
                                onClick={() =>
                                  setNpcEditandoAtaqueId(formularioAberto ? null : npc.id)
                                }
                                className="text-[11px] font-bold text-red-400 hover:text-red-300 flex items-center gap-1 bg-red-950/30 border border-red-900/50 px-2 py-1 rounded"
                              >
                                <Plus className="w-3 h-3" />
                                {formularioAberto ? 'Cancelar' : 'Novo Ataque'}
                              </button>
                            </div>

                            {formularioAberto && (
                              <form
                                onSubmit={(e) => salvarNovoAtaqueNoNpc(e, npc.id)}
                                className="bg-black border border-red-900/50 rounded-lg p-3 space-y-2.5"
                              >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <input
                                    placeholder="Nome (ex: Investida / Mordida)"
                                    value={novoAtaque.nome}
                                    onChange={(e) =>
                                      setNovoAtaque({ ...novoAtaque, nome: e.target.value })
                                    }
                                    className="bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs"
                                  />
                                  <select
                                    value={novoAtaque.categoria}
                                    onChange={(e) =>
                                      setNovoAtaque({
                                        ...novoAtaque,
                                        categoria: e.target.value as AtaqueNpc['categoria']
                                      })
                                    }
                                    className="bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-zinc-200"
                                  >
                                    <option value="CORPO A CORPO">Corpo a Corpo</option>
                                    <option value="DISTÂNCIA">À Distância</option>
                                    <option value="ATAQUE MÚLTIPLO">Ataque Múltiplo</option>
                                    <option value="HABILIDADE / MAGIA">Habilidade / Ritual</option>
                                    <option value="REAÇÃO">Reação / Contra-ataque</option>
                                  </select>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-[10px] text-zinc-500 mb-1">
                                      Dado de Acerto (ex: 1d20+7 ou 2d6+4)
                                    </label>
                                    <input
                                      placeholder="1d20+6"
                                      value={novoAtaque.dadoAcerto}
                                      onChange={(e) =>
                                        setNovoAtaque({ ...novoAtaque, dadoAcerto: e.target.value })
                                      }
                                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] text-zinc-500 mb-1">
                                      Dado de Dano (ex: 2d8+4 ou 3d6)
                                    </label>
                                    <input
                                      placeholder="2d8+4"
                                      value={novoAtaque.dadoDano}
                                      onChange={(e) =>
                                        setNovoAtaque({ ...novoAtaque, dadoDano: e.target.value })
                                      }
                                      className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs"
                                    />
                                  </div>
                                </div>

                                <textarea
                                  placeholder="Descreva o ataque (ex: Faz 2 ataques de garra; se acertar ambos, derruba o alvo...)"
                                  value={novoAtaque.descricao}
                                  onChange={(e) =>
                                    setNovoAtaque({ ...novoAtaque, descricao: e.target.value })
                                  }
                                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs h-16"
                                />

                                <button
                                  type="submit"
                                  className="w-full bg-red-700 hover:bg-red-600 text-white font-bold py-1.5 rounded text-xs"
                                >
                                  Salvar Ataque na Criatura
                                </button>
                              </form>
                            )}

                            {npc.ataques.map((atk: AtaqueNpc) => (
                              <div
                                key={atk.id}
                                className="bg-black border border-zinc-900 rounded-lg p-3 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <span className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-red-950/60 text-red-400 border border-red-900/40">
                                      {atk.categoria}
                                    </span>
                                    <h4 className="font-bold text-sm text-zinc-100 mt-1">
                                      {atk.nome}
                                    </h4>
                                  </div>
                                  <button
                                    onClick={() =>
                                      setNpcs(
                                        npcs.map((n: NpcFicha) =>
                                          n.id === npc.id
                                            ? {
                                                ...n,
                                                ataques: n.ataques.filter(
                                                  (a: AtaqueNpc) => a.id !== atk.id
                                                )
                                              }
                                            : n
                                        )
                                      )
                                    }
                                    className="text-zinc-700 hover:text-red-500"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {atk.descricao && (
                                  <p className="text-xs text-zinc-400 leading-relaxed">
                                    {atk.descricao}
                                  </p>
                                )}

                                <div className="flex flex-wrap gap-2 pt-1">
                                  {atk.dadoAcerto && (
                                    <button
                                      onClick={() =>
                                        dispararRolagem(
                                          `${npc.nome} • ${atk.nome} (Acerto)`,
                                          0,
                                          atk.dadoAcerto,
                                          true
                                        )
                                      }
                                      className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1"
                                    >
                                      <Dices className="w-3.5 h-3.5 text-red-500" />
                                      Acerto: {atk.dadoAcerto}
                                    </button>
                                  )}

                                  {atk.dadoDano && (
                                    <button
                                      onClick={() =>
                                        dispararRolagem(
                                          `${npc.nome} • ${atk.nome} (Dano)`,
                                          0,
                                          atk.dadoDano,
                                          true
                                        )
                                      }
                                      className="bg-red-800/80 hover:bg-red-700 border border-red-600/50 text-white px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1"
                                    >
                                      <Flame className="w-3.5 h-3.5" />
                                      Dano: {atk.dadoDano}
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* RODAPÉ FIXO: ROLADOR LIVRE + ÚLTIMO RESULTADO + HISTÓRICO */}
      <footer className="fixed bottom-0 inset-x-0 bg-black/95 backdrop-blur border-t border-red-950/80 z-30">
        {gavetaAberta && historico.length > 0 && (
          <div className="max-w-3xl mx-auto max-h-52 overflow-y-auto px-4 py-3 border-b border-red-950/60 space-y-2 bg-zinc-950">
            <div className="flex items-center justify-between text-xs text-zinc-400 font-bold">
              <span className="flex items-center gap-1.5 text-red-400">
                <History className="w-3.5 h-3.5" /> Registro de Sangue (Últimas 15)
              </span>
              <button onClick={() => setHistorico([])} className="text-red-500 hover:underline">
                Limpar
              </button>
            </div>
            {historico.slice(1).map((item: RollResult) => (
              <div
                key={item.id}
                className="flex items-center justify-between text-xs bg-black px-3 py-2 rounded-lg border border-zinc-900"
              >
                <div>
                  <span className="text-zinc-600 mr-2">{item.timestamp}</span>
                  <strong className="text-zinc-200">{item.personagem}</strong> • {item.rotulo} [
                  {item.dadosRolados.join(', ')}]
                </div>
                <span className="font-black text-red-500 text-sm">{item.total}</span>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!formulaLivre.trim()) return;
            dispararRolagem('Dado Avulso', 0, formulaLivre, true);
            setFormulaLivre('');
          }}
          className="max-w-3xl mx-auto px-3 pt-2 flex gap-1.5"
        >
          <input
            placeholder="Rolagem rápida (ex: 1d20+6, 2d6+3, 3d20kh1, 2d8+4)..."
            value={formulaLivre}
            onChange={(e) => setFormulaLivre(e.target.value)}
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1 text-xs text-zinc-200 focus:outline-none focus:border-red-700"
          />
          <button
            type="submit"
            className="bg-red-950/80 hover:bg-red-800 border border-red-800/60 text-red-200 px-3 py-1 rounded-lg text-xs font-bold"
          >
            Rolar
          </button>
        </form>

        <div
          onClick={() => historico.length > 0 && setGavetaAberta(!gavetaAberta)}
          className={`px-3 py-2.5 ${historico.length > 0 ? 'cursor-pointer' : ''}`}
        >
          {historico.length === 0 ? (
            <p className="text-[11px] text-center text-zinc-600">
              Toque em qualquer atributo, perícia ou ataque para rolar os dados.
            </p>
          ) : (
            <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-zinc-400 truncate flex items-center gap-1">
                  {gavetaAberta ? (
                    <ChevronDown className="w-3.5 h-3.5 text-red-500" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5 text-red-500" />
                  )}
                  <strong className="text-zinc-100">{historico[0].personagem}</strong> •{' '}
                  {historico[0].rotulo} ({historico[0].formula})
                </div>
                <div className="text-[11px] text-zinc-500">
                  Dados: [{historico[0].dadosRolados.join(', ')}]
                  {historico[0].faixa2d6 && (
                    <span
                      className={`ml-2 font-black ${
                        historico[0].faixa2d6 === 'SUCESSO'
                          ? 'text-zinc-100'
                          : historico[0].faixa2d6 === 'PARCIAL'
                          ? 'text-amber-400'
                          : 'text-red-500'
                      }`}
                    >
                      • {historico[0].faixa2d6}
                    </span>
                  )}
                </div>
              </div>
              <div className="text-2xl font-black text-red-500 bg-zinc-950 border border-red-900/60 px-3.5 py-0.5 rounded-xl shadow-inner">
                {historico[0].total}
              </div>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}