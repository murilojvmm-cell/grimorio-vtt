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

interface AtributosFicha {
  forca: number;
  agilidade: number;
  intelecto: number;
  vigor: number;
  presenca: number;
}

interface ItemEquipamento {
  nome: string;
  detalhes: string;
}

interface ItemMural {
  id: number;
  titulo: string;
  descricao: string;
}

// Normaliza qualquer formato de rolagem vindo do backend Java
function normalizarRolagem(raw: Record<string, unknown>): RolagemDTO {
  const autor = String(
    raw.autor ?? raw.personagemOuJogador ?? raw.jogador ?? raw.nomeJogador ?? 'Jogador'
  );
  const descricao = String(
    raw.descricao ?? raw.teste ?? raw.pericia ?? raw.titulo ?? 'Rolagem de Dado'
  );
  const resultado = String(
    raw.resultado ??
      (raw.detalhe && raw.valorFinal !== undefined
        ? `${raw.detalhe} = ${raw.valorFinal}`
        : raw.detalhe ?? raw.valorFinal ?? '')
  );
  return {
    id: typeof raw.id === 'number' ? raw.id : undefined,
    autor,
    descricao,
    resultado,
  };
}

// Extrai atributos, perícias e equipamentos mesmo se o backend usar nomes de campos antigos
function extrairDadosFicha(p: PersonagemDTO & Record<string, unknown>) {
  let dadosExtras: Record<string, unknown> = {};
  const brutoFicha = p.fichaJson ?? p.dadosJson ?? p.conteudoJson;
  if (typeof brutoFicha === 'string' && brutoFicha.trim().startsWith('{')) {
    try {
      dadosExtras = JSON.parse(brutoFicha);
    } catch {
      // ignora JSON inválido
    }
  }

  const parseObj = (val: unknown): Record<string, number> => {
    if (!val) return {};
    if (typeof val === 'object' && !Array.isArray(val)) return val as Record<string, number>;
    if (typeof val === 'string' && val.trim().startsWith('{')) {
      try {
        return JSON.parse(val);
      } catch {
        return {};
      }
    }
    return {};
  };

  const parseArr = (val: unknown): ItemEquipamento[] => {
    if (!val) return [];
    if (Array.isArray(val)) return val as ItemEquipamento[];
    if (typeof val === 'string' && val.trim().startsWith('[')) {
      try {
        return JSON.parse(val);
      } catch {
        return [];
      }
    }
    return [];
  };

  const jogador = String(
    p.jogadorNome ?? p.jogador ?? p.dono ?? p.usuarioNome ?? dadosExtras.jogadorNome ?? 'Jogador'
  );

  const atributosObj = {
    ...parseObj(dadosExtras.atributos),
    ...parseObj(p.atributos),
    ...parseObj(p.atributosJson),
  };

  const periciasObj = {
    ...parseObj(dadosExtras.pericias),
    ...parseObj(p.pericias),
    ...parseObj(p.periciasJson),
  };

  const itensArr = [
    ...parseArr(dadosExtras.equipamentos),
    ...parseArr(dadosExtras.inventario),
    ...parseArr(p.equipamentos),
    ...parseArr(p.inventarioJson),
  ];

  const notas = String(p.anotacoes ?? p.notas ?? dadosExtras.anotacoes ?? '');

  return { jogador, atributosObj, periciasObj, itensArr, notas };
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

  // Recuperação de Senha ("Esqueci minha senha")
  const [modoRecuperar, setModoRecuperar] = useState(false);
  const [perguntaEncontrada, setPerguntaEncontrada] = useState('');
  const [novaSenhaRecuperada, setNovaSenhaRecuperada] = useState('');
  const [buscandoPergunta, setBuscandoPergunta] = useState(false);

  // Campanha persistida no localStorage para não perder ao dar F5
  const [campanha, setCampanha] = useState<CampanhaDTO | null>(() => {
    const salva = localStorage.getItem('wdp_campanha');
    return salva ? JSON.parse(salva) : null;
  });
  const [tituloNovaCampanha, setTituloNovaCampanha] = useState('');
  const [sistemaNovaCampanha, setSistemaNovaCampanha] = useState<'SOMA_2D6' | 'MAIOR_D20'>('MAIOR_D20');
  const [codigoEntrada, setCodigoEntrada] = useState('');
  const [erroCampanha, setErroCampanha] = useState('');

  // Estado sincronizado da Mesa
  const [personagens, setPersonagens] = useState<PersonagemDTO[]>([]);
  const [pistas, setPistas] = useState<ItemMural[]>([]);
  const [compendio, setCompendio] = useState<ItemMural[]>([]);
  const [rolagens, setRolagens] = useState<RolagemDTO[]>([]);

  // Navegação de Abas da Mesa
  const [abaAtiva, setAbaAtiva] = useState<'FICHA' | 'JOGADORES' | 'PISTAS' | 'COMPENDIO'>(() => {
    const salvo = localStorage.getItem('grimorio_usuario');
    if (salvo) {
      const u = JSON.parse(salvo) as UsuarioDTO;
      return u.papel === 'MESTRE' ? 'JOGADORES' : 'FICHA';
    }
    return 'FICHA';
  });

  // Ficha Editável do Jogador
  const [fichaId, setFichaId] = useState<number | undefined>(undefined);
  const [nomePersonagem, setNomePersonagem] = useState('');
  const [classePersonagem, setClassePersonagem] = useState('');
  const [pvAtual, setPvAtual] = useState(20);
  const [pvMax, setPvMax] = useState(20);
  const [peAtual, setPeAtual] = useState(10);
  const [peMax, setPeMax] = useState(10);
  const [sanAtual, setSanAtual] = useState(20);
  const [sanMax, setSanMax] = useState(20);
  const [atributos, setAtributos] = useState<AtributosFicha>({
    forca: 1,
    agilidade: 1,
    intelecto: 1,
    vigor: 1,
    presenca: 1,
  });
  const [pericias, setPericias] = useState<Record<string, number>>({
    Luta: 0,
    Pontaria: 0,
    Reflexos: 0,
    Fortitude: 0,
    Vontade: 0,
    Investigação: 0,
    Percepção: 0,
    Furtividade: 0,
    Intimidação: 0,
    Enganação: 0,
    Medicina: 0,
    Ocultismo: 0,
  });
  const [equipamentos, setEquipamentos] = useState<ItemEquipamento[]>([]);
  const [novoItemNome, setNovoItemNome] = useState('');
  const [novoItemDetalhes, setNovoItemDetalhes] = useState('');
  const [anotacoes, setAnotacoes] = useState('');
  const [salvandoFicha, setSalvandoFicha] = useState(false);
  const [feedbackFicha, setFeedbackFicha] = useState('');
  const fichaCarregadaRef = useRef(false);

  // Visão do Mestre: Jogador selecionado para inspecionar ficha completa
  const [fichaInspecionada, setFichaInspecionada] = useState<PersonagemDTO | null>(null);

  // Alerta Flutuante de Rolagem em Tempo Real (estático, sem animação pulando)
  const [alertaRolagem, setAlertaRolagem] = useState<RolagemDTO | null>(null);
  const ultimaRolagemIdRef = useRef<number | string | null>(null);

  // Pistas e Compêndio
  const [novaPistaTitulo, setNovaPistaTitulo] = useState('');
  const [novaPistaDesc, setNovaPistaDesc] = useState('');
  const [novoCompTitulo, setNovoCompTitulo] = useState('');
  const [novoCompDesc, setNovoCompDesc] = useState('');

  const selecionarCampanha = (novaCampanha: CampanhaDTO | null) => {
    setCampanha(novaCampanha);
    fichaCarregadaRef.current = false;
    if (novaCampanha) {
      localStorage.setItem('wdp_campanha', JSON.stringify(novaCampanha));
    } else {
      localStorage.removeItem('wdp_campanha');
    }
  };

  // Sincronização em tempo real a cada 3 segundos
  useEffect(() => {
    if (!campanha) return;

    const carregar = async () => {
      try {
        const estado = await mesaApi.buscarEstado(campanha.id);
        const listaPersonagens: PersonagemDTO[] = estado.personagens || [];
        const listaRolagensBruta: Record<string, unknown>[] = estado.rolagens || [];
        const listaRolagens: RolagemDTO[] = listaRolagensBruta.map(normalizarRolagem);

        setPersonagens(listaPersonagens);
        setPistas(estado.pistas || []);
        setCompendio(estado.compendio || []);
        setRolagens(listaRolagens);

        // Atualiza a ficha inspecionada pelo Mestre caso o jogador edite algo ao vivo
        if (fichaInspecionada) {
          const atualizada = listaPersonagens.find(
            (p) =>
              (p.id && p.id === fichaInspecionada.id) ||
              p.nome === fichaInspecionada.nome
          );
          if (atualizada) setFichaInspecionada(atualizada);
        }

        // Dispara banner de destaque no topo se houver nova rolagem
        if (listaRolagens.length > 0) {
          const maisRecente = listaRolagens[listaRolagens.length - 1];
          const chave =
            maisRecente.id ?? `${maisRecente.autor}-${maisRecente.resultado}-${listaRolagens.length}`;
          if (ultimaRolagemIdRef.current !== null && ultimaRolagemIdRef.current !== chave) {
            setAlertaRolagem(maisRecente);
          }
          ultimaRolagemIdRef.current = chave;
        }
      } catch (e) {
        console.error(e);
      }
    };

    carregar();
    const timer = setInterval(carregar, 3000);
    return () => clearInterval(timer);
  }, [campanha, fichaInspecionada]);

  // Auto-esconde o banner flutuante após 7 segundos
  useEffect(() => {
    if (!alertaRolagem) return;
    const t = setTimeout(() => setAlertaRolagem(null), 7000);
    return () => clearTimeout(t);
  }, [alertaRolagem]);

  // Carrega a ficha do jogador logado ao entrar ou recarregar a página
  useEffect(() => {
    if (!campanha || !usuario || usuario.papel !== 'JOGADOR' || fichaCarregadaRef.current) return;
    mesaApi.buscarEstado(campanha.id).then((estado) => {
      const lista: (PersonagemDTO & Record<string, unknown>)[] = estado.personagens || [];
      const minha = lista.find((p) => {
        const dados = extrairDadosFicha(p);
        return (
          dados.jogador.trim().toLowerCase() === usuario.nome.trim().toLowerCase() ||
          dados.jogador.trim().toLowerCase() === usuario.login.trim().toLowerCase()
        );
      });
      if (minha) {
        fichaCarregadaRef.current = true;
        const dados = extrairDadosFicha(minha);
        setFichaId(minha.id);
        setNomePersonagem(minha.nome || '');
        setClassePersonagem(minha.classeOuArquetipo || '');
        setPvAtual(minha.pvAtual ?? 20);
        setPvMax(minha.pvMax ?? 20);
        setPeAtual(minha.peAtual ?? 10);
        setPeMax(minha.peMax ?? 10);
        setSanAtual(minha.sanAtual ?? 20);
        setSanMax(minha.sanMax ?? 20);
        setAnotacoes(dados.notas);
        if (Object.keys(dados.atributosObj).length > 0) {
          setAtributos((prev) => ({ ...prev, ...dados.atributosObj }));
        }
        if (Object.keys(dados.periciasObj).length > 0) {
          setPericias((prev) => ({ ...prev, ...dados.periciasObj }));
        }
        if (dados.itensArr.length > 0) {
          setEquipamentos(dados.itensArr);
        }
      }
    });
  }, [campanha, usuario]);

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
      selecionarCampanha(nova);
      setAbaAtiva('JOGADORES');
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
      selecionarCampanha(encontrada);
      setAbaAtiva(usuario?.papel === 'MESTRE' ? 'JOGADORES' : 'FICHA');
    } catch (err: unknown) {
      setErroCampanha(err instanceof Error ? err.message : 'Campanha não encontrada');
    }
  };

  // Salvar Ficha Atualizada e recarregar lista imediatamente
  const handleSalvarFicha = async () => {
    if (!campanha || !usuario) return;
    setSalvandoFicha(true);
    setFeedbackFicha('');
    try {
      const payload = {
        id: fichaId,
        nome: nomePersonagem.trim() || usuario.nome,
        jogadorNome: usuario.nome,
        jogador: usuario.nome,
        classeOuArquetipo: classePersonagem,
        pvAtual: Number(pvAtual),
        pvMax: Number(pvMax),
        peAtual: Number(peAtual),
        peMax: Number(peMax),
        sanAtual: Number(sanAtual),
        sanMax: Number(sanMax),
        atributosJson: JSON.stringify(atributos),
        periciasJson: JSON.stringify(pericias),
        inventarioJson: JSON.stringify(equipamentos),
        fichaJson: JSON.stringify({
          jogadorNome: usuario.nome,
          atributos,
          pericias,
          equipamentos,
          anotacoes,
        }),
        anotacoes,
      };
      const salva = await mesaApi.salvarPersonagem(campanha.id, payload);
      if (salva?.id) setFichaId(salva.id);
      fichaCarregadaRef.current = true;

      const estadoAtualizado = await mesaApi.buscarEstado(campanha.id);
      setPersonagens(estadoAtualizado.personagens || []);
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

  // Rola sempre usando o valor ATUAL dos estados (atributos/pericias) e atualiza a lista na hora
  const rolarTeste = async (rotulo: string, bonusAtual: number, qtdDados = 1) => {
    if (!campanha || !usuario) return;
    const bonusNumerico = Number(bonusAtual) || 0;
    const nomeAutor = nomePersonagem.trim()
      ? `${nomePersonagem} (${usuario.nome})`
      : usuario.nome;

    if (campanha.sistemaBase === 'SOMA_2D6') {
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const total = d1 + d2 + bonusNumerico;
      const sinal = bonusNumerico >= 0 ? `+${bonusNumerico}` : `${bonusNumerico}`;
      const resultadoTexto = `2d6 (${d1}, ${d2}) ${sinal} = ${total}`;

      const payload = {
        autor: nomeAutor,
        personagemOuJogador: nomeAutor,
        descricao: rotulo,
        teste: rotulo,
        resultado: resultadoTexto,
        detalhe: resultadoTexto,
        valorFinal: total,
      };
      const normalizada = normalizarRolagem(payload);
      setAlertaRolagem(normalizada);
      setRolagens((prev) => [...prev, normalizada]);
      await mesaApi.registrarRolagem(campanha.id, payload);
    } else {
      const dadosQtd = Math.max(1, Number(qtdDados) || 1);
      const rolagensD20 = Array.from({ length: dadosQtd }, () => Math.floor(Math.random() * 20) + 1);
      const maior = Math.max(...rolagensD20);
      const total = maior + bonusNumerico;
      const sinal = bonusNumerico >= 0 ? `+${bonusNumerico}` : `${bonusNumerico}`;
      const resultadoTexto = `${dadosQtd}d20 [${rolagensD20.join(', ')}] ${sinal} = ${total}`;

      const payload = {
        autor: nomeAutor,
        personagemOuJogador: nomeAutor,
        descricao: rotulo,
        teste: rotulo,
        resultado: resultadoTexto,
        detalhe: resultadoTexto,
        valorFinal: total,
      };
      const normalizada = normalizarRolagem(payload);
      setAlertaRolagem(normalizada);
      setRolagens((prev) => [...prev, normalizada]);
      await mesaApi.registrarRolagem(campanha.id, payload);
    }
  };

  // ==================== TELA 1: LOGIN / CADASTRO / ESQUECI SENHA ====================
  if (!usuario) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 p-4 text-zinc-100">
        <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/60 p-8 shadow-2xl">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-red-800/50 bg-red-950/40 text-xl font-black text-red-500">
              WDP
            </div>
            <h1 className="text-2xl font-black tracking-wide text-white">
              WHITE <span className="text-red-600">DARK PLACE</span>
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
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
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
                  <div className="rounded-xl border border-amber-800/50 bg-amber-950/20 p-3">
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
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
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
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={carregandoAuth}
                    className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold uppercase tracking-wider text-white hover:bg-emerald-700 disabled:opacity-50"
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
              <div className="mb-5 grid grid-cols-2 rounded-xl bg-zinc-950 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setModoAuth('LOGIN');
                    setErroAuth('');
                    setSucessoAuth('');
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    modoAuth === 'LOGIN' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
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
                      ? 'bg-red-600 text-white'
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
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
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
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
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
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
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
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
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
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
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
                          ? 'border-red-600 bg-red-950/30 text-white'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                      }`}
                    >
                      Jogador
                    </button>
                    <button
                      type="button"
                      onClick={() => setPapelAuth('MESTRE')}
                      className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                        papelAuth === 'MESTRE'
                          ? 'border-red-600 bg-red-950/30 text-white'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                      }`}
                    >
                      Mestre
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
                  className="w-full rounded-xl bg-red-600 py-3 text-sm font-bold uppercase tracking-wider text-white hover:bg-red-700 disabled:opacity-50"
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
                    className="block w-full pt-1 text-center text-xs text-zinc-400 underline hover:text-red-400"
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

  // ==================== TELA 2: LOBBY DE CAMPANHAS ====================
  if (!campanha) {
    return (
      <div className="min-h-screen bg-zinc-950 p-6 text-zinc-100">
        <header className="mx-auto mb-10 flex max-w-4xl items-center justify-between border-b border-zinc-800 pb-4">
          <h1 className="text-xl font-black tracking-wide">
            WHITE <span className="text-red-600">DARK PLACE</span>
          </h1>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setAbertoPerfil(true)}
              className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold hover:border-red-600"
            >
              <img
                src={
                  usuario.avatarUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(usuario.nome)}&background=dc2626&color=fff`
                }
                alt="Avatar"
                className="h-6 w-6 rounded-full object-cover"
              />
              <span>{usuario.nome}</span>
              <span className="rounded bg-red-950 px-1.5 py-0.5 text-[10px] text-red-400">
                Perfil
              </span>
            </button>
            <button
              onClick={handleSair}
              className="rounded-xl border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
            >
              Sair
            </button>
          </div>
        </header>

        <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
          <form
            onSubmit={handleEntrarCampanha}
            className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6"
          >
            <h2 className="mb-2 text-lg font-bold">Entrar em uma Mesa</h2>
            <p className="mb-4 text-xs text-zinc-400">Digite o código de convite enviado pelo Mestre.</p>
            <input
              type="text"
              placeholder="EX: A1B2C3"
              value={codigoEntrada}
              onChange={(e) => setCodigoEntrada(e.target.value.toUpperCase())}
              className="mb-4 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-center font-mono text-lg tracking-widest uppercase focus:border-red-600 focus:outline-none"
              required
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-red-600 py-3 text-sm font-bold uppercase hover:bg-red-700"
            >
              Entrar com Código
            </button>
          </form>

          {usuario.papel === 'MESTRE' && (
            <form
              onSubmit={handleCriarCampanha}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6"
            >
              <h2 className="mb-2 text-lg font-bold">Criar Nova Campanha</h2>
              <p className="mb-4 text-xs text-zinc-400">Inicie uma mesa como Mestre e gere o código.</p>
              <input
                type="text"
                placeholder="Nome da Campanha"
                value={tituloNovaCampanha}
                onChange={(e) => setTituloNovaCampanha(e.target.value)}
                className="mb-3 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
                required
              />
              <select
                value={sistemaNovaCampanha}
                onChange={(e) =>
                  setSistemaNovaCampanha(e.target.value as 'SOMA_2D6' | 'MAIOR_D20')
                }
                className="mb-4 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
              >
                <option value="MAIOR_D20">Sistema D20 (Maior dado + Bônus)</option>
                <option value="SOMA_2D6">Sistema 2D6 (Soma + Bônus)</option>
              </select>
              <button
                type="submit"
                className="w-full rounded-xl bg-zinc-100 py-3 text-sm font-bold uppercase text-zinc-950 hover:bg-white"
              >
                Criar Mesa
              </button>
            </form>
          )}
        </div>

        {erroCampanha && (
          <p className="mx-auto mt-4 max-w-4xl text-center text-sm text-red-400">{erroCampanha}</p>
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

  // ==================== TELA 3: MESA ATIVA (WHITE DARK PLACE) ====================
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* BANNER FLUTUANTE DE ROLAGEM NO TOPO (ESTÁTICO, SEM PULAR) */}
      {alertaRolagem && (
        <div className="fixed top-4 right-4 left-4 z-50 mx-auto max-w-lg rounded-2xl border-2 border-red-500 bg-zinc-900/95 p-4 shadow-[0_0_25px_rgba(239,68,68,0.4)] backdrop-blur">
          <div className="flex items-center justify-between">
            <span className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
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
            <span className="font-normal text-zinc-400">rolou {alertaRolagem.descricao}</span>
          </p>
          <p className="mt-1 font-mono text-xl font-black text-red-400">{alertaRolagem.resultado}</p>
        </div>
      )}

      {/* CABEÇALHO SUPERIOR */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/90 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-lg font-black tracking-wide">
              WHITE <span className="text-red-600">DARK PLACE</span>
            </span>
            <span className="hidden text-zinc-600 sm:inline">|</span>
            <span className="text-sm font-semibold text-zinc-300">{campanha.titulo}</span>
            <span className="rounded-lg border border-red-800/50 bg-red-950/40 px-2.5 py-0.5 font-mono text-xs font-bold text-red-400">
              Código: {campanha.codigoConvite}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setAbertoPerfil(true)}
              className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold hover:border-red-600"
            >
              <img
                src={
                  usuario.avatarUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(usuario.nome)}&background=dc2626&color=fff`
                }
                alt="Perfil"
                className="h-6 w-6 rounded-full object-cover"
              />
              <span>{usuario.nome}</span>
              <span className="text-red-400">• Perfil</span>
            </button>
            <button
              onClick={() => selecionarCampanha(null)}
              className="rounded-xl border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
            >
              Trocar Mesa
            </button>
          </div>
        </div>
      </header>

      {/* LAYOUT PRINCIPAL */}
      <div className="mx-auto grid max-w-7xl gap-6 p-4 lg:grid-cols-12">
        <main className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-3">
            {usuario.papel === 'JOGADOR' && (
              <button
                onClick={() => setAbaAtiva('FICHA')}
                className={`rounded-xl px-4 py-2 text-xs font-bold uppercase ${
                  abaAtiva === 'FICHA' ? 'bg-red-600 text-white' : 'bg-zinc-900 text-zinc-400'
                }`}
              >
                Minha Ficha
              </button>
            )}
            <button
              onClick={() => setAbaAtiva('JOGADORES')}
              className={`rounded-xl px-4 py-2 text-xs font-bold uppercase ${
                abaAtiva === 'JOGADORES' ? 'bg-red-600 text-white' : 'bg-zinc-900 text-zinc-400'
              }`}
            >
              {usuario.papel === 'MESTRE' ? 'Fichas dos Jogadores' : 'Grupo'}
            </button>
            <button
              onClick={() => setAbaAtiva('PISTAS')}
              className={`rounded-xl px-4 py-2 text-xs font-bold uppercase ${
                abaAtiva === 'PISTAS' ? 'bg-red-600 text-white' : 'bg-zinc-900 text-zinc-400'
              }`}
            >
              Pistas
            </button>
            <button
              onClick={() => setAbaAtiva('COMPENDIO')}
              className={`rounded-xl px-4 py-2 text-xs font-bold uppercase ${
                abaAtiva === 'COMPENDIO' ? 'bg-red-600 text-white' : 'bg-zinc-900 text-zinc-400'
              }`}
            >
              Compêndio
            </button>
          </div>

          {/* ABA 1: MINHA FICHA (JOGADOR) */}
          {abaAtiva === 'FICHA' && usuario.papel === 'JOGADOR' && (
            <div className="space-y-6 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">Ficha de Personagem</h2>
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
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {salvandoFicha ? 'Salvando...' : 'Salvar Ficha na Mesa'}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Nome do Personagem"
                  value={nomePersonagem}
                  onChange={(e) => setNomePersonagem(e.target.value)}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  placeholder="Classe / Arquétipo / Origem"
                  value={classePersonagem}
                  onChange={(e) => setClassePersonagem(e.target.value)}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                  <span className="text-xs font-bold text-red-400">VIDA (PV)</span>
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
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                  <span className="text-xs font-bold text-amber-400">ESFORÇO (PE)</span>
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
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                  <span className="text-xs font-bold text-sky-400">SANIDADE (SAN)</span>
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

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Atributos (clique para rolar com o valor atual)
                </h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {(Object.keys(atributos) as (keyof AtributosFicha)[]).map((attr) => (
                    <div
                      key={attr}
                      className="flex flex-col items-center rounded-xl border border-zinc-800 bg-zinc-950 p-3"
                    >
                      <span className="text-[11px] font-bold uppercase text-zinc-400">{attr}</span>
                      <input
                        type="number"
                        value={atributos[attr]}
                        onChange={(e) =>
                          setAtributos((prev) => ({ ...prev, [attr]: Number(e.target.value) }))
                        }
                        className="my-1.5 w-16 rounded-lg border border-zinc-800 bg-zinc-900 py-1 text-center text-lg font-black text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          rolarTeste(`Atributo ${attr.toUpperCase()}`, atributos[attr], atributos[attr])
                        }
                        className="w-full rounded-lg bg-red-600/90 py-1 text-[11px] font-bold text-white hover:bg-red-600"
                      >
                        Rolar
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Perícias (Bônus atualizado em tempo real)
                </h3>
                <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                  {Object.entries(pericias).map(([nomePericia, valor]) => (
                    <div
                      key={nomePericia}
                      className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2"
                    >
                      <span className="text-xs font-semibold">{nomePericia}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          value={valor}
                          onChange={(e) =>
                            setPericias((prev) => ({
                              ...prev,
                              [nomePericia]: Number(e.target.value),
                            }))
                          }
                          className="w-14 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-1 text-center text-xs font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => rolarTeste(`Perícia ${nomePericia}`, valor, 1)}
                          className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                        >
                          Rolar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Equipamentos & Itens em Uso
                </h3>
                <div className="mb-3 flex flex-wrap gap-2">
                  <input
                    type="text"
                    placeholder="Nome do item / arma"
                    value={novoItemNome}
                    onChange={(e) => setNovoItemNome(e.target.value)}
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Dano / Efeito / Peso"
                    value={novoItemDetalhes}
                    onChange={(e) => setNovoItemDetalhes(e.target.value)}
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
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
                    className="rounded-xl bg-zinc-800 px-4 py-2 text-xs font-bold hover:bg-zinc-700"
                  >
                    + Adicionar
                  </button>
                </div>
                <div className="space-y-1.5">
                  {equipamentos.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-white">{item.nome}</span>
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

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Habilidades, Poderes e Anotações
                </h3>
                <textarea
                  rows={3}
                  value={anotacoes}
                  onChange={(e) => setAnotacoes(e.target.value)}
                  placeholder="Descreva habilidades, rituais, poderes ou notas do personagem..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs"
                />
              </div>
            </div>
          )}

          {/* ABA 2: PAINEL DE VISÃO DO MESTRE NAS FICHAS DOS JOGADORES */}
          {abaAtiva === 'JOGADORES' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">
                  {usuario.papel === 'MESTRE'
                    ? 'Painel do Mestre — Fichas dos Jogadores'
                    : 'Personagens na Mesa'}
                </h2>
                <span className="text-xs text-zinc-400">{personagens.length} ficha(s) ativa(s)</span>
              </div>

              {personagens.length === 0 ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-sm text-zinc-400">
                  Nenhum jogador salvou a ficha nesta campanha ainda.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {personagens.map((p, index) => {
                    const dadosCard = extrairDadosFicha(
                      p as PersonagemDTO & Record<string, unknown>
                    );
                    return (
                      <div
                        key={p.id || index}
                        onClick={() => usuario.papel === 'MESTRE' && setFichaInspecionada(p)}
                        className={`rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 transition ${
                          usuario.papel === 'MESTRE'
                            ? 'cursor-pointer hover:border-red-600 hover:bg-zinc-900'
                            : ''
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="text-base font-bold text-white">{p.nome}</h3>
                            <p className="text-xs text-zinc-400">
                              Jogador: <strong className="text-zinc-200">{dadosCard.jogador}</strong>
                              {p.classeOuArquetipo ? ` • ${p.classeOuArquetipo}` : ''}
                            </p>
                          </div>
                          {usuario.papel === 'MESTRE' && (
                            <span className="rounded-lg bg-red-600/20 px-2.5 py-1 text-[11px] font-bold text-red-400">
                              Abrir Ficha
                            </span>
                          )}
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                          <div className="rounded-lg bg-zinc-950 p-2">
                            <span className="block text-[10px] text-red-400">PV</span>
                            <strong>
                              {p.pvAtual}/{p.pvMax}
                            </strong>
                          </div>
                          <div className="rounded-lg bg-zinc-950 p-2">
                            <span className="block text-[10px] text-amber-400">PE</span>
                            <strong>
                              {p.peAtual ?? 0}/{p.peMax ?? 0}
                            </strong>
                          </div>
                          <div className="rounded-lg bg-zinc-950 p-2">
                            <span className="block text-[10px] text-sky-400">SAN</span>
                            <strong>
                              {p.sanAtual ?? 0}/{p.sanMax ?? 0}
                            </strong>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ABA 3: PISTAS */}
          {abaAtiva === 'PISTAS' && (
            <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
              <h2 className="text-lg font-bold">Mural de Pistas</h2>
              {usuario.papel === 'MESTRE' && (
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    placeholder="Título da pista"
                    value={novaPistaTitulo}
                    onChange={(e) => setNovaPistaTitulo(e.target.value)}
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Descrição"
                    value={novaPistaDesc}
                    onChange={(e) => setNovaPistaDesc(e.target.value)}
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <button
                    onClick={async () => {
                      if (!novaPistaTitulo.trim()) return;
                      await mesaApi.salvarPista(campanha.id, {
                        titulo: novaPistaTitulo,
                        descricao: novaPistaDesc,
                        revelada: true,
                      });
                      setNovaPistaTitulo('');
                      setNovaPistaDesc('');
                    }}
                    className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold"
                  >
                    Adicionar Pista
                  </button>
                </div>
              )}
              <div className="space-y-2">
                {pistas.map((pista) => (
                  <div key={pista.id} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                    <h4 className="text-sm font-bold">{pista.titulo}</h4>
                    <p className="text-xs text-zinc-400">{pista.descricao}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ABA 4: COMPÊNDIO */}
          {abaAtiva === 'COMPENDIO' && (
            <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
              <h2 className="text-lg font-bold">Compêndio da Campanha</h2>
              {usuario.papel === 'MESTRE' && (
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    placeholder="Título / Regra / Item"
                    value={novoCompTitulo}
                    onChange={(e) => setNovoCompTitulo(e.target.value)}
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Conteúdo"
                    value={novoCompDesc}
                    onChange={(e) => setNovoCompDesc(e.target.value)}
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <button
                    onClick={async () => {
                      if (!novoCompTitulo.trim()) return;
                      await mesaApi.salvarItemCompendio(campanha.id, {
                        titulo: novoCompTitulo,
                        descricao: novoCompDesc,
                      });
                      setNovoCompTitulo('');
                      setNovoCompDesc('');
                    }}
                    className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold"
                  >
                    Salvar no Compêndio
                  </button>
                </div>
              )}
              <div className="space-y-2">
                {compendio.map((item) => (
                  <div key={item.id} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                    <h4 className="text-sm font-bold">{item.titulo}</h4>
                    <p className="text-xs text-zinc-400">{item.descricao}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>

        {/* COLUNA LATERAL DIREITA FIXA NO TOPO: ROLAGENS AO VIVO */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-red-900/40 bg-zinc-900/60 p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                <h2 className="text-sm font-black uppercase tracking-wider text-white">
                  Rolagens Ao Vivo
                </h2>
              </div>
              <button
                type="button"
                onClick={() => rolarTeste('Dado Rápido', 0, 1)}
                className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
              >
                Rolar Dado
              </button>
            </div>

            <div className="max-h-[70vh] space-y-2.5 overflow-y-auto pr-1">
              {rolagens.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">
                  Nenhuma rolagem registrada ainda.
                </p>
              ) : (
                [...rolagens].reverse().map((r, idx) => (
                  <div
                    key={r.id || idx}
                    className={`rounded-xl border p-3 ${
                      idx === 0
                        ? 'border-red-500/70 bg-red-950/20 shadow-md'
                        : 'border-zinc-800 bg-zinc-950/80'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">{r.autor}</span>
                      {idx === 0 && (
                        <span className="rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                          Última
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-400">{r.descricao}</p>
                    <p className="mt-1 font-mono text-base font-black text-red-400">{r.resultado}</p>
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
          const dados = extrairDadosFicha(
            fichaInspecionada as PersonagemDTO & Record<string, unknown>
          );
          const entradasAtributos = Object.entries(dados.atributosObj);
          const entradasPericias = Object.entries(dados.periciasObj);

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
              <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-red-800/50 bg-zinc-950 p-6 text-zinc-100 shadow-2xl">
                <div className="mb-4 flex items-center justify-between border-b border-zinc-800 pb-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-red-500">
                      Visão do Mestre — Ficha Completa
                    </span>
                    <h2 className="text-xl font-black text-white">{fichaInspecionada.nome}</h2>
                    <p className="text-xs text-zinc-400">
                      Jogador: <strong className="text-zinc-200">{dados.jogador}</strong>
                      {fichaInspecionada.classeOuArquetipo
                        ? ` • ${fichaInspecionada.classeOuArquetipo}`
                        : ''}
                    </p>
                  </div>
                  <button
                    onClick={() => setFichaInspecionada(null)}
                    className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-bold text-zinc-300 hover:text-white"
                  >
                    Fechar ✕
                  </button>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
                      <span className="text-xs font-bold text-red-400">PV</span>
                      <p className="text-lg font-black">
                        {fichaInspecionada.pvAtual} / {fichaInspecionada.pvMax}
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
                      <span className="text-xs font-bold text-amber-400">PE</span>
                      <p className="text-lg font-black">
                        {fichaInspecionada.peAtual ?? 0} / {fichaInspecionada.peMax ?? 0}
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
                      <span className="text-xs font-bold text-sky-400">SAN</span>
                      <p className="text-lg font-black">
                        {fichaInspecionada.sanAtual ?? 0} / {fichaInspecionada.sanMax ?? 0}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2 text-xs font-bold uppercase text-zinc-400">Atributos</h4>
                    {entradasAtributos.length === 0 ? (
                      <p className="text-xs text-zinc-500">Nenhum atributo preenchido ainda.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
                        {entradasAtributos.map(([k, v]) => (
                          <div key={k} className="rounded-xl border border-zinc-800 bg-zinc-900 p-2">
                            <span className="block text-[10px] uppercase text-zinc-400">{k}</span>
                            <span className="text-base font-black text-white">{String(v)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="mb-2 text-xs font-bold uppercase text-zinc-400">Perícias</h4>
                    {entradasPericias.length === 0 ? (
                      <p className="text-xs text-zinc-500">Nenhuma perícia preenchida ainda.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {entradasPericias.map(([k, v]) => (
                          <div
                            key={k}
                            className="flex justify-between rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs"
                          >
                            <span className="text-zinc-300">{k}</span>
                            <strong className="text-red-400">
                              {Number(v) >= 0 ? `+${v}` : String(v)}
                            </strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="mb-2 text-xs font-bold uppercase text-zinc-400">
                      Equipamentos e Itens em Uso
                    </h4>
                    {dados.itensArr.length === 0 ? (
                      <p className="text-xs text-zinc-500">Nenhum item equipado.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {dados.itensArr.map((item, i) => (
                          <div
                            key={i}
                            className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs"
                          >
                            <strong className="text-white">{item.nome}</strong>
                            {item.detalhes && (
                              <span className="ml-2 text-zinc-400">— {item.detalhes}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {dados.notas && (
                    <div>
                      <h4 className="mb-1 text-xs font-bold uppercase text-zinc-400">
                        Habilidades e Notas
                      </h4>
                      <p className="whitespace-pre-wrap rounded-xl border border-zinc-800 bg-zinc-900 p-3 text-xs text-zinc-300">
                        {dados.notas}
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