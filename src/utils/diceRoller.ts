export interface RollResult {
  id: string;
  personagem: string;
  rotulo: string;
  formula: string;
  dadosRolados: number[];
  dadoEscolhido?: number;
  modificador: number;
  total: number;
  faixa2d6?: 'FALHA' | 'PARCIAL' | 'SUCESSO';
  timestamp: string;
}

export function rolarDados(
  formula: string,
  personagem: string,
  rotulo: string,
  modoSistema: 'SOMA_2D6' | 'MAIOR_D20' | 'D20_PADRAO'
): RollResult {
  const limpa = formula.toLowerCase().replace(/\s+/g, '');
  const match = limpa.match(/^(\d+)d(\d+)(kh1)?([+-]\d+)?$/);

  if (!match) {
    throw new Error(`Fórmula inválida: ${formula}`);
  }

  const qtd = parseInt(match[1], 10);
  const faces = parseInt(match[2], 10);
  const pegarMaior = Boolean(match[3]) || modoSistema === 'MAIOR_D20';
  const modificador = match[4] ? parseInt(match[4], 10) : 0;

  const dadosRolados: number[] = [];
  for (let i = 0; i < qtd; i++) {
    dadosRolados.push(Math.floor(Math.random() * faces) + 1);
  }

  let base = 0;
  let dadoEscolhido: number | undefined;

  if (pegarMaior) {
    dadoEscolhido = Math.max(...dadosRolados);
    base = dadoEscolhido;
  } else {
    base = dadosRolados.reduce((acc, val) => acc + val, 0);
  }

  const total = base + modificador;

  let faixa2d6: 'FALHA' | 'PARCIAL' | 'SUCESSO' | undefined;
  if (modoSistema === 'SOMA_2D6') {
    if (total <= 6) faixa2d6 = 'FALHA';
    else if (total <= 9) faixa2d6 = 'PARCIAL';
    else faixa2d6 = 'SUCESSO';
  }

  return {
    id: crypto.randomUUID(),
    personagem,
    rotulo,
    formula,
    dadosRolados,
    dadoEscolhido,
    modificador,
    total,
    faixa2d6,
    timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  };
}