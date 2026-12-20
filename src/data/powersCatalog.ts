import {
  PowerArchetype,
  PowerDefinition,
  PowerEnvironmentTag,
  PowerTechnique,
  RankLetter,
  Rarity,
} from '../types/game';

export interface RarityMeta {
  rarity: Rarity;
  probability: number; // percentage summing to 100
  color: string;
  textColor: string;
}

export const RARITY_TABLE: RarityMeta[] = [
  { rarity: 'Comum', probability: 40, color: '#94a3b8', textColor: 'text-slate-300' },
  { rarity: 'Incomum', probability: 25, color: '#4ade80', textColor: 'text-emerald-400' },
  { rarity: 'Raro', probability: 15, color: '#38bdf8', textColor: 'text-sky-400' },
  { rarity: 'Super-raro', probability: 10, color: '#818cf8', textColor: 'text-indigo-400' },
  { rarity: 'Épico', probability: 6, color: '#c084fc', textColor: 'text-purple-400' },
  { rarity: 'Lendário', probability: 3, color: '#fbbf24', textColor: 'text-amber-400' },
  { rarity: 'Mítico', probability: 0.8, color: '#fb7185', textColor: 'text-rose-400' },
  { rarity: 'Divino', probability: 0.18, color: '#fde047', textColor: 'text-yellow-300' },
  { rarity: 'Transcendental', probability: 0.019, color: '#2dd4bf', textColor: 'text-teal-300' },
  { rarity: 'Absoluto', probability: 0.001, color: '#f8fafc', textColor: 'text-white' },
  { rarity: 'Não Listado', probability: 0, color: '#e879f9', textColor: 'text-fuchsia-300' },
  { rarity: 'Desconhecida', probability: 0, color: '#e040ff', textColor: 'text-fuchsia-300' },
];

export const RANK_ORDER: RankLetter[] = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS', 'EX'];

export const RANK_TITLES: Record<RankLetter, string> = {
  F: 'Iniciante',
  E: 'Aprendiz',
  D: 'Competente',
  C: 'Intermediário',
  B: 'Avançado',
  A: 'Elite',
  S: 'Mestre',
  SS: 'Despertar Superior',
  SSS: 'Transcendência',
  EX: 'Domínio Absoluto',
};

export function getRankIndex(rank: RankLetter): number {
  return RANK_ORDER.indexOf(rank);
}

export function getRarityMeta(rarity: Rarity): RarityMeta {
  return RARITY_TABLE.find((r) => r.rarity === rarity) || RARITY_TABLE[0];
}

export const INITIAL_30_POWERS: PowerDefinition[] = [
  {
    id: 'magnetismo',
    name: 'Magnetismo',
    rarity: 'Raro',
    archetype: 'terrain_prop',
    environmentBonus: 'metal',
    colorHex: '#00d8ff',
    secondaryHex: '#f5b82e',
    baseEnergyCost: 15,
    baseRange: 12.0,
    baseCooldown: 2.2,
    weakness: 'Consumo contínuo de energia no voo (4%/s), escudo quebrável e exaustão após a Soberania Magnética Planetária.',
    combatBehavior: 'Combina boxe tático com manipulação metálica, evoluindo para Voo, Escudo Magnético, Ponta de Ferro Líquido, Armadura Magnética, Ponta Incandescente Suprema, Terremoto & Esfera de Ferro e Domínio Planetário.',
    evolutionPotential: 'Evolui do nível 1 ao 100: controle metálico → voo e ferro líquido (Nv.15) → Armadura Magnética (Nv.40) → Ponta Incandescente Suprema (Nv.60, HP ≤ 30% = 70% HP máx.) → Terremoto & Esfera de Ferro (Nv.80) → Domínio Urbano (Nv.85) → Soberania Magnética Planetária (Nv.100).',
    isInitial30: true,
    techniques: [
      { name: 'Jab Magnético', unlockRank: 'F', unlockLevel: 1, energyCost: 8, cooldown: 1.7, range: 2.9, damageMultiplier: 1.18, kind: 'melee', description: 'Soco de boxe amplificado pelos condutores magnéticos azul-ciano das luvas.' },
      { name: 'Atração Magnética', unlockRank: 'F', unlockLevel: 1, energyCost: 14, cooldown: 3.2, range: 10.5, damageMultiplier: 0.78, kind: 'buff', description: 'Atrai metais e estilhaços da arena para orbitar ao redor de Pedro L.' },
      { name: 'Repulsão Magnética', unlockRank: 'F', unlockLevel: 2, energyCost: 18, cooldown: 3.0, range: 11.5, damageMultiplier: 1.4, kind: 'projectile', description: 'Dispara metais em órbita e ondas repulsivas em alta velocidade contra o adversário.' },
      { name: 'Projétil Metálico', unlockRank: 'F', unlockLevel: 3, energyCost: 16, cooldown: 2.3, range: 13.0, damageMultiplier: 1.48, kind: 'projectile', description: 'Disparo eletromagnético preciso de projéteis metálicos acelerados.' },
      { name: 'Impacto Eletromagnético', unlockRank: 'F', unlockLevel: 5, energyCost: 30, cooldown: 5.2, range: 6.2, damageMultiplier: 1.85, kind: 'area', description: 'Implosão eletromagnética em área que esmaga e arremessa inimigos próximos.' },
      { name: 'Escudo Magnético', unlockRank: 'F', unlockLevel: 15, energyCost: 16, cooldown: 5.0, range: 7.0, damageMultiplier: 0.45, kind: 'shield', description: 'Gera uma guarda orbital de fragmentos metálicos magnetizados (reduz 70% dano físico e 40% energético; compatível com Voo).' },
      { name: 'Ponta de Ferro Líquido', unlockRank: 'F', unlockLevel: 15, energyCost: 22, cooldown: 6.2, range: 14.5, damageMultiplier: 2.35, kind: 'projectile', description: 'Transforma ferro líquido escuro em tempo real em uma ponta metálica sólida. A partir do Nv.60 com HP ≤ 30%, desperta a cutscene Ponta Incandescente Suprema (70% do HP máximo do alvo).' },
      { name: 'Armadura Magnética', unlockRank: 'F', unlockLevel: 40, energyCost: 34, cooldown: 11.0, range: 8.0, damageMultiplier: 1.35, kind: 'buff', description: 'Ferro líquido sobe dos pés aos ombros revestindo o corpo com placas negras articuladas, elevando resistência física e força de impacto.' },
      { name: 'Ponta Incandescente Suprema', unlockRank: 'F', unlockLevel: 60, energyCost: 35, cooldown: 10.5, range: 15.5, damageMultiplier: 3.1, kind: 'projectile', description: 'Desbloqueada no Nv.60 quando o HP cai para ≤ 30%: cutscene com giro supersônico da ponta metálica até incandescência extrema, causando 70% da vida máxima do alvo.' },
      { name: 'Terremoto & Esfera de Ferro', unlockRank: 'F', unlockLevel: 80, energyCost: 45, cooldown: 12.5, range: 16.0, damageMultiplier: 2.85, kind: 'projectile', description: 'Cutscene com terremoto eletromagnético na arena, extração de dezenas de detritos e condensação/lançamento de uma esfera gigante de ferro.' },
      { name: 'Domínio Magnético Urbano', unlockRank: 'F', unlockLevel: 85, energyCost: 58, cooldown: 14.0, range: 16.5, damageMultiplier: 2.9, kind: 'area', description: 'Levita sobre a arena liberando ondas magnéticas que erguem veículos, estruturas metálicas e tempestades magnéticas.' },
      { name: 'Soberania Magnética Planetária', unlockRank: 'F', unlockLevel: 100, energyCost: 78, cooldown: 20.0, range: 18.0, damageMultiplier: 3.45, kind: 'area', description: 'Conecta-se aos polos magnéticos do planeta: auroras, magnetosfera 3D, Armadura Suprema e Tempestade Planetária (causa exaustão após o uso).' },
    ],
  },
  {
    id: 'manipulacao_espacial_desejos',
    name: 'Manipulação Espacial e de Desejos',
    rarity: 'Não Listado',
    archetype: 'time_prob',
    environmentBonus: 'none',
    colorHex: '#e879f9',
    secondaryHex: '#fef08a',
    baseEnergyCost: 20,
    baseRange: 13.5,
    baseCooldown: 2.4,
    weakness: 'Anomalia fora de todas as escalas catalogadas; apenas sobrecarga extrema limita disparos consecutivos.',
    combatBehavior: 'Dobra o espaço livremente, torna-se intangível, bane rivais entre dimensões e manifesta desejos cataclísmicos.',
    evolutionPotential: 'Transcende qualquer classificação da Academia Nexus — domina espaço, mente e desejos sem teto conhecido.',
    isInitial30: true,
    techniques: [
      { name: 'Banimento', unlockRank: 'F', unlockLevel: 1, energyCost: 22, cooldown: 4.0, range: 12.5, damageMultiplier: 1.65, kind: 'dash', description: 'Abre uma fenda dimensional que bane o alvo brevemente no vazio e o arremessa de volta em queda livre.' },
      { name: 'Intangibilidade', unlockRank: 'F', unlockLevel: 1, energyCost: 16, cooldown: 4.5, range: 8.0, damageMultiplier: 0.5, kind: 'shield', description: 'Desloca o corpo de Luke para fora do plano físico, deixando todos os golpes e projéteis atravessarem sem causar dano.' },
      { name: 'Distorção do Espaço', unlockRank: 'F', unlockLevel: 1, energyCost: 26, cooldown: 4.2, range: 13.0, damageMultiplier: 1.75, kind: 'area', description: 'Retorce a geometria da arena em um vórtice dimensional que esmaga o oponente enquanto Luke se reposiciona no espaço.' },
      { name: 'Explosão Nuclear', unlockRank: 'F', unlockLevel: 1, energyCost: 42, cooldown: 7.5, range: 15.0, damageMultiplier: 2.6, kind: 'projectile', description: 'Manifesta pelo poder dos desejos um núcleo incandescente que detona em uma explosão nuclear devastadora.' },
      { name: 'Distribuição Cerebral', unlockRank: 'F', unlockLevel: 1, energyCost: 24, cooldown: 5.0, range: 12.0, damageMultiplier: 1.48, kind: 'debuff', description: 'Dispersa ondas neurais e espaciais na mente do adversário, embaralhando reflexos, visão, energia e coordenação.' },
    ],
  },
  {
    id: 'manipulacao_sombras',
    name: 'Manipulação de Sombras',
    rarity: 'Épico',
    archetype: 'stealth_mobility',
    environmentBonus: 'shadow',
    colorHex: '#6d28d9',
    secondaryHex: '#1e1b4b',
    baseEnergyCost: 20,
    baseRange: 8.5,
    baseCooldown: 2.7,
    weakness: 'Iluminação intensa reduz sua eficiência inicial e dissipa construtos sombrios.',
    combatBehavior: 'Ataca de ângulos inesperados, flanqueia pelas sombras e explora pontos cegos.',
    evolutionPotential: 'Evolui de extensões sombrias até imersão dimensional na própria sombra.',
    isInitial30: true,
    techniques: [
      { name: 'Armadura de Sombras', unlockRank: 'F', unlockLevel: 1, energyCost: 22, cooldown: 7.5, range: 9.0, damageMultiplier: 1.25, kind: 'buff', description: 'Transforma e reveste o corpo em uma armadura 3D de sombras sólidas com chifres, ombreiras afiadas e aura abissal, elevando defesa, força e velocidade.' },
      { name: 'Chicote Sombrio', unlockRank: 'F', energyCost: 16, cooldown: 2.3, range: 7.5, damageMultiplier: 1.2, kind: 'projectile', description: 'Açoite rápido de sombra sólida em alcance médio.' },
      { name: 'Extensão de Sombra', unlockRank: 'F', energyCost: 18, cooldown: 3.0, range: 8.5, damageMultiplier: 1.15, kind: 'area', description: 'Lanças emergem da sombra do solo sob o adversário.' },
      { name: 'Ocultação', unlockRank: 'F', energyCost: 15, cooldown: 4.0, range: 5.0, damageMultiplier: 0.6, kind: 'dash', description: 'Mergulha brevemente nas sombras para reposicionamento furtivo.' },
      { name: 'Prisão Umbral', unlockRank: 'C', energyCost: 30, cooldown: 5.5, range: 9.0, damageMultiplier: 1.55, kind: 'debuff', description: 'Prende a sombra do inimigo, restringindo seus movimentos.' },
      { name: 'Eclipse do Abismo', unlockRank: 'S', energyCost: 48, cooldown: 9.5, range: 12.0, damageMultiplier: 2.3, kind: 'area', description: 'Escurece o setor e dispara múltiplos golpes sombrios simultâneos.' },
    ],
  },
  {
    id: 'metamorfose_animal',
    name: 'Metamorfose Animal',
    rarity: 'Lendário',
    archetype: 'melee_enhance',
    environmentBonus: 'none',
    colorHex: '#22c55e',
    secondaryHex: '#f59e0b',
    baseEnergyCost: 56,
    baseRange: 7.5,
    baseCooldown: 18.0,
    weakness: 'Cada metamorfose consome muita energia (especialmente Rinoceronte e T-Rex) e exige um tempo de recarga corporal antes de poder se transformar novamente.',
    combatBehavior: 'Luta com agilidade na forma humana para poupar energia e escolhe o momento certo para se transformar em Panda, Gorila, Rinoceronte ou T-Rex.',
    evolutionPotential: 'Aperfeiçoa o controle metabólico das formas bestiais até sustentar o rugido sísmico do predador ápice T-Rex.',
    isInitial30: true,
    techniques: [
      { name: 'Forma: Panda', unlockRank: 'F', unlockLevel: 1, energyCost: 42, cooldown: 16.0, range: 5.5, damageMultiplier: 1.32, kind: 'shield', description: 'Metamorfoseia o corpo em um Panda robusto que absorve impactos, recupera vitalidade e empurra o inimigo. Alto custo de energia e delay pós-transformação.' },
      { name: 'Forma: Gorila', unlockRank: 'F', unlockLevel: 1, energyCost: 56, cooldown: 18.0, range: 6.5, damageMultiplier: 1.62, kind: 'area', description: 'Metamorfoseia o corpo em um Gorila gigante de costas prateadas e desfere um golpe sísmico esmagador no chão. Consome muita energia.' },
      { name: 'Forma: Rinoceronte', unlockRank: 'F', unlockLevel: 1, energyCost: 68, cooldown: 21.0, range: 9.5, damageMultiplier: 1.82, kind: 'dash', description: 'Metamorfoseia o corpo em um Rinoceronte encouraçado com chifre maciço em investida demolidora. Altíssimo gasto de energia.' },
      { name: 'Forma: T-Rex', unlockRank: 'F', unlockLevel: 1, energyCost: 92, cooldown: 26.0, range: 8.5, damageMultiplier: 2.55, kind: 'melee', description: 'Metamorfose suprema em um Tiranossauro Rex colossal com mordida devastadora e rugido sísmico. Exige quase toda a reserva de energia e longo delay.' },
    ],
  },
  {
    id: 'superforca',
    name: 'Superforça',
    rarity: 'Comum',
    archetype: 'melee_enhance',
    environmentBonus: 'stone',
    colorHex: '#C51B2D',
    secondaryHex: '#790D19',
    baseEnergyCost: 14,
    baseRange: 3.4,
    baseCooldown: 2.2,
    weakness: 'Depende de força puramente física sem voo ou raios; adversários intangíveis ou muito distantes exigem estratégia ambiental.',
    combatBehavior: 'Combate físico avassalador e destruição do ambiente: ergue objetos reais do cenário, cria ondas sísmicas e salta como um meteoro.',
    evolutionPotential: 'Progride de 500 kg no Nível 1 até erguer 1.000 toneladas no Nível 100 — pura potência física sem efeitos mágicos.',
    isInitial30: true,
    techniques: [
      { name: 'Punho Colossal', unlockRank: 'F', unlockLevel: 1, energyCost: 14, cooldown: 4.0, range: 3.3, damageMultiplier: 1.48, kind: 'melee', description: 'Soco frontal de força bruta que rompe guardas e arremessa o oponente longe com choque de ar físico.' },
      { name: 'Arsenal do Ambiente', unlockRank: 'F', unlockLevel: 5, energyCost: 16, cooldown: 6.0, range: 11.5, damageMultiplier: 1.56, kind: 'projectile', description: 'Levanta, usa como arma ou arremessa objetos reais da arena e destroços dentro da sua capacidade de peso atual.' },
      { name: 'Ruptura Sísmica', unlockRank: 'D', unlockLevel: 15, energyCost: 22, cooldown: 10.0, range: 6.4, damageMultiplier: 1.72, kind: 'area', description: 'Soca ou pisoteia o solo gerando fraturas radiais, onda sísmica física e desequilíbrio em área.' },
      { name: 'Ascensão Meteórica', unlockRank: 'C', unlockLevel: 30, energyCost: 26, cooldown: 8.0, range: 6.8, damageMultiplier: 1.88, kind: 'dash', description: 'Gancho ascendente que lança o oponente ao ar seguido de supersalto físico e esmagamento contra o piso.' },
      { name: 'Impacto Supersônico', unlockRank: 'B', unlockLevel: 50, energyCost: 30, cooldown: 12.0, range: 9.8, damageMultiplier: 1.95, kind: 'area', description: 'Palma supersônica de pura pressão atmosférica que afasta adversários, empurra objetos e desvia projéteis leves.' },
      { name: 'Impacto Absoluto', unlockRank: 'S', unlockLevel: 80, energyCost: 48, cooldown: 30.0, range: 9.5, damageMultiplier: 2.75, kind: 'area', description: 'Agacha, dispara em supersalto vertical e despenca com o punho no solo, abrindo cratera colossal, poeira e fragmentos de concreto.' },
    ],
  },
  {
    id: 'criocinese',
    name: 'Criocinese',
    rarity: 'Incomum',
    archetype: 'area_control',
    environmentBonus: 'cold',
    colorHex: '#67e8f9',
    secondaryHex: '#0284c7',
    baseEnergyCost: 17,
    baseRange: 9.0,
    baseCooldown: 2.5,
    weakness: 'Calor intenso aumenta drasticamente seu gasto energético.',
    combatBehavior: 'Congela superfícies, controla distância e restringe a mobilidade do adversário.',
    evolutionPotential: 'Evolui de cristais de gelo até zero absoluto localizado e estruturas criogênicas.',
    isInitial30: true,
    techniques: [
      { name: 'Projétil de Gelo', unlockRank: 'F', energyCost: 14, cooldown: 2.0, range: 10.5, damageMultiplier: 1.15, kind: 'projectile', description: 'Dispara estacas afiadas de gelo cristalizado.' },
      { name: 'Piso Congelado', unlockRank: 'F', energyCost: 18, cooldown: 4.2, range: 7.5, damageMultiplier: 0.9, kind: 'area', description: 'Cria zona escorregadia e congelante que reduz velocidade inimiga.' },
      { name: 'Barreira', unlockRank: 'F', energyCost: 16, cooldown: 3.8, range: 3.5, damageMultiplier: 0.5, kind: 'shield', description: 'Ergue escudo cristalino de gelo absorvendo impactos.' },
      { name: 'Lança Glacial', unlockRank: 'C', energyCost: 28, cooldown: 5.2, range: 11.5, damageMultiplier: 1.65, kind: 'projectile', description: 'Perfura defesas com uma grande lança criogênica.' },
      { name: 'Zero Absoluto', unlockRank: 'EX', energyCost: 50, cooldown: 10.0, range: 9.0, damageMultiplier: 2.35, kind: 'area', description: 'Congela instantaneamente o ar ao redor em raio amplo.' },
    ],
  },
  {
    id: 'pirocinese',
    name: 'Pirocinese',
    rarity: 'Incomum',
    archetype: 'projectile',
    environmentBonus: 'heat',
    colorHex: '#ff5722',
    secondaryHex: '#facc15',
    baseEnergyCost: 22,
    baseRange: 9.5,
    baseCooldown: 2.1,
    weakness: 'Baixa eficiência energética; ataques incessantes esgotam rapidamente sua reserva.',
    combatBehavior: 'Ataca de forma constante e agressiva buscando sobrecarregar o inimigo com fogo.',
    evolutionPotential: 'Evolui de labaredas instáveis até plasma solar concentrado.',
    isInitial30: true,
    techniques: [
      { name: 'Bola de Fogo', unlockRank: 'F', energyCost: 18, cooldown: 2.1, range: 10.5, damageMultiplier: 1.3, kind: 'projectile', description: 'Esfera flamejante que explode ao contato.' },
      { name: 'Rajada', unlockRank: 'F', energyCost: 22, cooldown: 2.9, range: 7.0, damageMultiplier: 1.35, kind: 'area', description: 'Jato contínuo de fogo em cone frontal.' },
      { name: 'Chama Defensiva', unlockRank: 'F', energyCost: 19, cooldown: 3.6, range: 4.0, damageMultiplier: 1.0, kind: 'shield', description: 'Anel de chamas que repele inimigos próximos.' },
      { name: 'Explosão Incandescente', unlockRank: 'C', energyCost: 34, cooldown: 5.8, range: 8.0, damageMultiplier: 1.8, kind: 'area', description: 'Detonação térmica de alto impacto ao redor do alvo.' },
      { name: 'Supernova Carmesim', unlockRank: 'EX', energyCost: 54, cooldown: 10.5, range: 11.0, damageMultiplier: 2.5, kind: 'area', description: 'Tormenta de fogo branco que consome toda a área próxima.' },
    ],
  },
  {
    id: 'invisibilidade',
    name: 'Invisibilidade',
    rarity: 'Raro',
    archetype: 'stealth_mobility',
    environmentBonus: 'shadow',
    colorHex: '#a5b4fc',
    secondaryHex: '#64748b',
    baseEnergyCost: 15,
    baseRange: 4.5,
    baseCooldown: 3.4,
    weakness: 'Não elimina sons, passos nem perturbações no piso ou poeira.',
    combatBehavior: 'Desaparece do campo de visão, muda de ângulo e executa ataques surpresa.',
    evolutionPotential: 'Evolui de camuflagem óptica simples até supressão sensorial completa.',
    isInitial30: true,
    techniques: [
      { name: 'Ocultação', unlockRank: 'F', energyCost: 14, cooldown: 3.5, range: 5.0, damageMultiplier: 0.4, kind: 'buff', description: 'Torna o corpo translúcido e difícil de rastrear visualmente.' },
      { name: 'Aproximação Furtiva', unlockRank: 'F', energyCost: 15, cooldown: 3.0, range: 5.5, damageMultiplier: 1.25, kind: 'dash', description: 'Desliza invisível até o flanco do inimigo para um golpe súbito.' },
      { name: 'Evasão', unlockRank: 'F', energyCost: 12, cooldown: 2.8, range: 4.0, damageMultiplier: 0.5, kind: 'dash', description: 'Some no momento do ataque e recua em segurança.' },
      { name: 'Emboscada Fantasma', unlockRank: 'C', energyCost: 26, cooldown: 5.2, range: 6.5, damageMultiplier: 1.75, kind: 'melee', description: 'Golpe crítico nas costas ao sair da ocultação.' },
      { name: 'Apagamento Total', unlockRank: 'S', energyCost: 40, cooldown: 8.5, range: 8.0, damageMultiplier: 2.15, kind: 'dash', description: 'Múltiplos ataques invisíveis impossíveis de prever.' },
    ],
  },
  {
    id: 'supervelocidade',
    name: 'Supervelocidade',
    rarity: 'Comum',
    archetype: 'stealth_mobility',
    environmentBonus: 'air',
    colorHex: '#facc15',
    secondaryHex: '#38bdf8',
    baseEnergyCost: 15,
    baseRange: 5.5,
    baseCooldown: 2.0,
    weakness: 'Alto desgaste físico e de vigor durante acelerações prolongadas.',
    combatBehavior: 'Circula o oponente constantemente, aplica sequências velozes e recua antes do revide.',
    evolutionPotential: 'Evolui de arrancadas atléticas até deslocamento supersônico com pós-imagens.',
    isInitial30: true,
    techniques: [
      { name: 'Arrancada', unlockRank: 'F', energyCost: 13, cooldown: 2.2, range: 6.5, damageMultiplier: 1.05, kind: 'dash', description: 'Aceleração instantânea que atravessa a guarda adversária.' },
      { name: 'Golpe Veloz', unlockRank: 'F', energyCost: 15, cooldown: 2.0, range: 3.4, damageMultiplier: 1.25, kind: 'melee', description: 'Sequência ultrarrápida de socos em fração de segundo.' },
      { name: 'Esquiva Rápida', unlockRank: 'F', energyCost: 11, cooldown: 2.4, range: 4.5, damageMultiplier: 0.4, kind: 'buff', description: 'Aumenta reflexos e velocidade de esquiva temporariamente.' },
      { name: 'Vórtice Cinético', unlockRank: 'C', energyCost: 27, cooldown: 5.0, range: 6.0, damageMultiplier: 1.6, kind: 'area', description: 'Corre em círculo gerando turbulência que desequilibra o alvo.' },
      { name: 'Relâmpago Sônico', unlockRank: 'S', energyCost: 44, cooldown: 8.2, range: 9.0, damageMultiplier: 2.3, kind: 'dash', description: 'Quebra a barreira do som em uma investida devastadora.' },
    ],
  },
  {
    id: 'regeneracao',
    name: 'Regeneração',
    rarity: 'Raro',
    archetype: 'absorption_regen',
    environmentBonus: 'none',
    colorHex: '#34d399',
    secondaryHex: '#ecfdf5',
    baseEnergyCost: 18,
    baseRange: 3.5,
    baseCooldown: 4.0,
    weakness: 'Regenerar ferimentos graves consome muita energia, abrindo brechas se zerar.',
    combatBehavior: 'Prioriza sobrevivência, defesa sólida e desgaste progressivo do adversário.',
    evolutionPotential: 'Evolui de cicatrização acelerada até reconstrução celular quase instantânea.',
    isInitial30: true,
    techniques: [
      { name: 'Cura Superficial', unlockRank: 'F', energyCost: 16, cooldown: 4.2, range: 3.0, damageMultiplier: 0.0, kind: 'heal', description: 'Fecha ferimentos leves e recupera vitalidade em combate.' },
      { name: 'Recuperação Acelerada', unlockRank: 'F', energyCost: 22, cooldown: 6.0, range: 3.0, damageMultiplier: 0.0, kind: 'heal', description: 'Amplia a regeneração celular e restaura vigor rapidamente.' },
      { name: 'Pulso Vital', unlockRank: 'D', energyCost: 20, cooldown: 4.0, range: 4.5, damageMultiplier: 1.2, kind: 'area', description: 'Libera sobrecarga biológica para afastar agressores.' },
      { name: 'Fênix Celular', unlockRank: 'A', energyCost: 38, cooldown: 9.0, range: 4.0, damageMultiplier: 0.0, kind: 'heal', description: 'Restaura grande quantidade de vida e limpa efeitos negativos.' },
    ],
  },
  {
    id: 'geocinese',
    name: 'Geocinese',
    rarity: 'Incomum',
    archetype: 'terrain_prop',
    environmentBonus: 'stone',
    colorHex: '#b45309',
    secondaryHex: '#78716c',
    baseEnergyCost: 18,
    baseRange: 8.5,
    baseCooldown: 2.8,
    weakness: 'Depende da disponibilidade de terra, concreto ou rochas no ambiente.',
    combatBehavior: 'Cria obstáculos, usa pilares como cobertura e molda o terreno contra o inimigo.',
    evolutionPotential: 'Evolui de projéteis de pedra até placas tectônicas e armaduras minerais.',
    isInitial30: true,
    techniques: [
      { name: 'Muralha', unlockRank: 'F', energyCost: 16, cooldown: 4.0, range: 4.0, damageMultiplier: 0.6, kind: 'shield', description: 'Ergue proteção de concreto e rocha contra ataques.' },
      { name: 'Projétil Rochoso', unlockRank: 'F', energyCost: 16, cooldown: 2.3, range: 10.0, damageMultiplier: 1.25, kind: 'projectile', description: 'Arremessa blocos de pedra arrancados do piso.' },
      { name: 'Elevação do Solo', unlockRank: 'F', energyCost: 20, cooldown: 3.5, range: 7.5, damageMultiplier: 1.3, kind: 'area', description: 'Estilhaça o concreto sob o oponente lançando-o ao ar.' },
      { name: 'Armadura de Basalto', unlockRank: 'C', energyCost: 28, cooldown: 6.5, range: 3.0, damageMultiplier: 0.8, kind: 'buff', description: 'Reveste o corpo com placas minerais de alta durabilidade.' },
      { name: 'Colapso Tectônico', unlockRank: 'S', energyCost: 48, cooldown: 9.5, range: 11.0, damageMultiplier: 2.35, kind: 'area', description: 'Fende a arena inteira em uma erupção rochosa.' },
    ],
  },
  {
    id: 'telepatia',
    name: 'Telepatia',
    rarity: 'Épico',
    archetype: 'mental_disrupt',
    environmentBonus: 'none',
    colorHex: '#e879f9',
    secondaryHex: '#701a75',
    baseEnergyCost: 17,
    baseRange: 10.0,
    baseCooldown: 2.9,
    weakness: 'Mentes disciplinadas e alto autocontrole dificultam a leitura mental.',
    combatBehavior: 'Prevê intenções, identifica blefes, antecipa golpes e desequilibra a concentração inimiga.',
    evolutionPotential: 'Evolui de leitura superficial até choques sinápticos e previsão tática absoluta.',
    isInitial30: true,
    techniques: [
      { name: 'Leitura Superficial', unlockRank: 'F', energyCost: 13, cooldown: 3.5, range: 11.0, damageMultiplier: 0.6, kind: 'buff', description: 'Acelera o mapeamento dos padrões e fraquezas do adversário.' },
      { name: 'Percepção de Intenção', unlockRank: 'F', energyCost: 16, cooldown: 3.0, range: 9.5, damageMultiplier: 1.1, kind: 'debuff', description: 'Interrompe o foco do inimigo com interferência psíquica.' },
      { name: 'Lança Psíquica', unlockRank: 'D', energyCost: 24, cooldown: 4.2, range: 11.0, damageMultiplier: 1.5, kind: 'projectile', description: 'Pulso mental concentrado que ignora parcialmente guardas físicas.' },
      { name: 'Colapso Sináptico', unlockRank: 'A', energyCost: 40, cooldown: 8.0, range: 10.5, damageMultiplier: 2.1, kind: 'area', description: 'Sobrecarga telepática que atordoa e confunde o alvo.' },
    ],
  },
  {
    id: 'eletrocinese',
    name: 'Eletrocinese',
    rarity: 'Raro',
    archetype: 'projectile',
    environmentBonus: 'metal',
    colorHex: '#38bdf8',
    secondaryHex: '#fef08a',
    baseEnergyCost: 18,
    baseRange: 9.5,
    baseCooldown: 2.2,
    weakness: 'Perde eficiência contra materiais isolantes e ambientes totalmente secos.',
    combatBehavior: 'Aplica descargas velozes e aproveita objetos metálicos e água como condutores.',
    evolutionPotential: 'Evolui de faíscas curtas até relâmpagos de alta voltagem e supercarga neural.',
    isInitial30: true,
    techniques: [
      { name: 'Descarga', unlockRank: 'F', energyCost: 15, cooldown: 2.0, range: 9.5, damageMultiplier: 1.2, kind: 'projectile', description: 'Disparo veloz de eletricidade com chance de micro-paralisia.' },
      { name: 'Arco Elétrico', unlockRank: 'F', energyCost: 20, cooldown: 3.2, range: 8.0, damageMultiplier: 1.3, kind: 'area', description: 'Raio em cadeia que amplifica perto de metal ou água.' },
      { name: 'Impulso Elétrico', unlockRank: 'F', energyCost: 15, cooldown: 3.0, range: 5.5, damageMultiplier: 1.1, kind: 'dash', description: 'Deslocamento eletrizado que estimula os músculos.' },
      { name: 'Tempestade Voltaica', unlockRank: 'B', energyCost: 34, cooldown: 6.2, range: 10.0, damageMultiplier: 1.85, kind: 'area', description: 'Chuva de raios que sobrecarrega toda a área.' },
    ],
  },
  {
    id: 'aerocinese',
    name: 'Aerocinese',
    rarity: 'Incomum',
    archetype: 'projectile',
    environmentBonus: 'air',
    colorHex: '#bae6fd',
    secondaryHex: '#e2e8f0',
    baseEnergyCost: 15,
    baseRange: 10.0,
    baseCooldown: 2.2,
    weakness: 'Ataques iniciais possuem baixa capacidade de penetração contra adversários pesados.',
    combatBehavior: 'Mantém distância segura, movimenta-se lateralmente com leveza e empurra o inimigo.',
    evolutionPotential: 'Evolui de rajadas simples até lâminas de vácuo e ciclones de alta pressão.',
    isInitial30: true,
    techniques: [
      { name: 'Rajada', unlockRank: 'F', energyCost: 13, cooldown: 2.0, range: 10.5, damageMultiplier: 1.05, kind: 'projectile', description: 'Corrente de vento cortante que empurra o adversário.' },
      { name: 'Salto Impulsionado', unlockRank: 'F', energyCost: 14, cooldown: 3.0, range: 6.5, damageMultiplier: 0.9, kind: 'dash', description: 'Impulso aéreo para esquiva ágil ou reposicionamento.' },
      { name: 'Pressão de Vento', unlockRank: 'F', energyCost: 18, cooldown: 3.4, range: 7.0, damageMultiplier: 1.2, kind: 'area', description: 'Onda compressiva de ar que quebra o equilíbrio inimigo.' },
      { name: 'Lâmina de Vácuo', unlockRank: 'C', energyCost: 26, cooldown: 4.8, range: 12.0, damageMultiplier: 1.65, kind: 'projectile', description: 'Foice de ar comprimido de alta penetração.' },
    ],
  },
  {
    id: 'controle_densidade',
    name: 'Controle de Densidade Corporal',
    rarity: 'Super-raro',
    archetype: 'melee_enhance',
    environmentBonus: 'none',
    colorHex: '#94a3b8',
    secondaryHex: '#334155',
    baseEnergyCost: 16,
    baseRange: 3.4,
    baseCooldown: 2.6,
    weakness: 'Mudanças bruscas de massa exigem foco contínuo e disciplina.',
    combatBehavior: 'Fica ultraleve para se aproximar e esquivar, aumentando subitamente a densidade no instante do impacto.',
    evolutionPotential: 'Evolui de alternância de peso até intangibilidade parcial e massa metálica extrema.',
    isInitial30: true,
    techniques: [
      { name: 'Corpo Pesado', unlockRank: 'F', energyCost: 15, cooldown: 3.5, range: 3.0, damageMultiplier: 0.8, kind: 'buff', description: 'Aumenta drasticamente a resistência e o peso dos golpes.' },
      { name: 'Corpo Leve', unlockRank: 'F', energyCost: 13, cooldown: 3.0, range: 5.0, damageMultiplier: 0.5, kind: 'dash', description: 'Reduz a massa corporal para movimentação extremamente veloz.' },
      { name: 'Impacto Concentrado', unlockRank: 'F', energyCost: 18, cooldown: 2.8, range: 3.2, damageMultiplier: 1.45, kind: 'melee', description: 'Eleva a densidade do punho no milissegundo do contato.' },
      { name: 'Queda de Meteoro', unlockRank: 'B', energyCost: 34, cooldown: 6.2, range: 5.5, damageMultiplier: 1.95, kind: 'area', description: 'Salto leve seguido de queda com densidade máxima.' },
    ],
  },
  {
    id: 'campos_forca',
    name: 'Campos de Força',
    rarity: 'Raro',
    archetype: 'defensive_shield',
    environmentBonus: 'none',
    colorHex: '#22d3ee',
    secondaryHex: '#0ea5e9',
    baseEnergyCost: 17,
    baseRange: 5.5,
    baseCooldown: 2.8,
    weakness: 'Manter barreiras contínuas drena energia constantemente.',
    combatBehavior: 'Bloqueia ataques com precisão, analisa aberturas e aplica contra-ataques cinéticos.',
    evolutionPotential: 'Evolui de escudos planos até domos indestrutíveis e esmagamento por barreiras móveis.',
    isInitial30: true,
    techniques: [
      { name: 'Escudo', unlockRank: 'F', energyCost: 14, cooldown: 3.0, range: 3.0, damageMultiplier: 0.4, kind: 'shield', description: 'Projeta barreira energética imediata que absorve dano.' },
      { name: 'Barreira Frontal', unlockRank: 'F', energyCost: 18, cooldown: 3.5, range: 5.0, damageMultiplier: 1.1, kind: 'projectile', description: 'Avança uma placa de força que empurra o inimigo.' },
      { name: 'Expansão Defensiva', unlockRank: 'F', energyCost: 20, cooldown: 4.0, range: 5.5, damageMultiplier: 1.25, kind: 'area', description: 'Domo de força que expande bruscamente repelindo tudo ao redor.' },
      { name: 'Prisão Prismática', unlockRank: 'B', energyCost: 34, cooldown: 6.5, range: 8.5, damageMultiplier: 1.75, kind: 'debuff', description: 'Encapsula e comprime o adversário entre paredes de energia.' },
    ],
  },
  {
    id: 'clonagem',
    name: 'Clonagem',
    rarity: 'Super-raro',
    archetype: 'summon_clone',
    environmentBonus: 'none',
    colorHex: '#60a5fa',
    secondaryHex: '#1d4ed8',
    baseEnergyCost: 22,
    baseRange: 6.5,
    baseCooldown: 4.5,
    weakness: 'Divide a reserva de energia do usuário entre suas cópias ativas.',
    combatBehavior: 'Cria distrações, cerca adversários em pinça e executa fintas táticas.',
    evolutionPotential: 'Evolui de uma cópia efêmera até esquadrões coordenados com troca de posição.',
    isInitial30: true,
    techniques: [
      { name: 'Clone Temporário', unlockRank: 'F', energyCost: 22, cooldown: 5.5, range: 5.0, damageMultiplier: 0.9, kind: 'clone', description: 'Invoca um duplicata física que distrai e ataca o inimigo.' },
      { name: 'Ataque Coordenado', unlockRank: 'F', energyCost: 18, cooldown: 3.2, range: 5.5, damageMultiplier: 1.35, kind: 'dash', description: 'Avança simultaneamente com uma cópia ilusória em pinça.' },
      { name: 'Troca Tática', unlockRank: 'C', energyCost: 24, cooldown: 5.0, range: 7.0, damageMultiplier: 1.1, kind: 'dash', description: 'Substitui-se por um clone no instante de um ataque.' },
      { name: 'Cerco Absoluto', unlockRank: 'S', energyCost: 44, cooldown: 9.0, range: 8.0, damageMultiplier: 2.2, kind: 'area', description: 'Múltiplas cópias cercam e golpeiam de todos os lados.' },
    ],
  },
  {
    id: 'ilusionismo',
    name: 'Ilusionismo',
    rarity: 'Raro',
    archetype: 'mental_disrupt',
    environmentBonus: 'light',
    colorHex: '#f472b6',
    secondaryHex: '#a855f7',
    baseEnergyCost: 15,
    baseRange: 9.5,
    baseCooldown: 2.5,
    weakness: 'Ilusões frágeis se desfazem ao receber dano concentrado, exigindo ritmo constante.',
    combatBehavior: 'Domina a arena com miragens teatrais, cartas prismáticas, espelhos holográficos e labirintos mentais que confundem inimigos e duelam contra invocações.',
    evolutionPotential: 'Evolui de miragens simples até trupes inteiras de duplicatas, palcos de marionetes e caleidoscópios sensoriais.',
    isInitial30: true,
    techniques: [
      { name: 'Imagem Falsa', unlockRank: 'F', unlockLevel: 1, energyCost: 13, cooldown: 3.0, range: 7.5, damageMultiplier: 0.75, kind: 'clone', description: 'Cria uma miragem realista que confunde o inimigo e enfrenta clones ou invocações adversárias.' },
      { name: 'Cartas Prismáticas', unlockRank: 'F', unlockLevel: 1, energyCost: 12, cooldown: 2.1, range: 10.5, damageMultiplier: 1.12, kind: 'projectile', description: 'Dispara um leque veloz de cartas luminosas ilusórias que cortam e ofuscam o oponente.' },
      { name: 'Distração Sonora', unlockRank: 'F', unlockLevel: 1, energyCost: 13, cooldown: 2.8, range: 9.0, damageMultiplier: 0.9, kind: 'debuff', description: 'Ruídos fantasma reduzem a precisão, desaceleram e quebram a guarda do alvo.' },
      { name: 'Duplicata Ilusória', unlockRank: 'F', unlockLevel: 1, energyCost: 17, cooldown: 3.4, range: 6.8, damageMultiplier: 1.3, kind: 'dash', description: 'Cercada por miragens, avança em alta velocidade para cravar um golpe físico real inesperado.' },
      { name: 'Espelho Fantasma', unlockRank: 'E', unlockLevel: 2, energyCost: 16, cooldown: 4.4, range: 4.5, damageMultiplier: 0.7, kind: 'shield', description: 'Ergue espelhos prismáticos que absorvem golpes e invocam uma miragem de contra-ataque.' },
      { name: 'Troupe de Miragens', unlockRank: 'D', unlockLevel: 3, energyCost: 22, cooldown: 5.2, range: 8.5, damageMultiplier: 1.05, kind: 'clone', description: 'Conjura duas ilusões teatrais ao mesmo tempo para cercar o alvo e lutar contra invocações inimigas.' },
      { name: 'Teatro de Marionetes', unlockRank: 'C', unlockLevel: 4, energyCost: 26, cooldown: 5.8, range: 9.5, damageMultiplier: 1.55, kind: 'area', description: 'Abre um palco prismático que desacelera o oponente com ondas mentais explosivas.' },
      { name: 'Caleidoscópio Mental', unlockRank: 'B', unlockLevel: 5, energyCost: 32, cooldown: 6.4, range: 10.5, damageMultiplier: 1.95, kind: 'area', description: 'Satura todos os sentidos num labirinto caleidoscópico, gerando miragens e dano mental massivo.' },
    ],
  },
  {
    id: 'manipulacao_papel',
    name: 'Manipulação de Papel',
    rarity: 'Comum',
    archetype: 'projectile',
    environmentBonus: 'air',
    colorHex: '#f8fafc',
    secondaryHex: '#cbd5e1',
    baseEnergyCost: 13,
    baseRange: 9.0,
    baseCooldown: 2.0,
    weakness: 'Vulnerabilidade inicial ao fogo e à água, que destroem ou encharcam as folhas.',
    combatBehavior: 'Usa cortinas visuais, projéteis rápidos e obstáculos improvisados com muita criatividade.',
    evolutionPotential: 'Evolui de folhas cortantes até origamis blindados e tempestades laminadas.',
    isInitial30: true,
    techniques: [
      { name: 'Lâmina de Papel', unlockRank: 'F', energyCost: 11, cooldown: 1.8, range: 10.0, damageMultiplier: 1.15, kind: 'projectile', description: 'Folhas enrijecidas giram como shurikens afiados.' },
      { name: 'Cortina de Folhas', unlockRank: 'F', energyCost: 14, cooldown: 3.4, range: 6.5, damageMultiplier: 0.85, kind: 'area', description: 'Redemoinho de papel que bloqueia visão e corta quem entra.' },
      { name: 'Escudo Origami', unlockRank: 'D', energyCost: 18, cooldown: 4.0, range: 3.5, damageMultiplier: 0.5, kind: 'shield', description: 'Dobra camadas densas de papel que amortecem golpes.' },
      { name: 'Mil Cortes de Milenium', unlockRank: 'S', energyCost: 42, cooldown: 8.5, range: 11.0, damageMultiplier: 2.25, kind: 'area', description: 'Enxame incessante de lâminas de papel endurecidas como aço.' },
    ],
  },
  {
    id: 'manipulacao_vegetal',
    name: 'Manipulação Vegetal',
    rarity: 'Incomum',
    archetype: 'area_control',
    environmentBonus: 'plant',
    colorHex: '#22c55e',
    secondaryHex: '#15803d',
    baseEnergyCost: 16,
    baseRange: 8.5,
    baseCooldown: 2.8,
    weakness: 'Necessita de sementes ou matéria vegetal próxima nos estágios iniciais.',
    combatBehavior: 'Restringe a movimentação inimiga com cipós e domina gradualmente o espaço da arena.',
    evolutionPotential: 'Evolui de brotos locais até florestas instantâneas e toxinas botânicas.',
    isInitial30: true,
    techniques: [
      { name: 'Cipós', unlockRank: 'F', energyCost: 14, cooldown: 2.4, range: 8.5, damageMultiplier: 1.1, kind: 'projectile', description: 'Chicotes vegetais que alcançam e puxam o adversário.' },
      { name: 'Raízes', unlockRank: 'F', energyCost: 18, cooldown: 3.8, range: 7.5, damageMultiplier: 1.05, kind: 'debuff', description: 'Raízes rompem o piso para prender os pés do alvo.' },
      { name: 'Barreira Vegetal', unlockRank: 'F', energyCost: 16, cooldown: 4.0, range: 4.0, damageMultiplier: 0.6, kind: 'shield', description: 'Trama espessa de galhos que absorve projéteis e golpes.' },
      { name: 'Jardim Espinhoso', unlockRank: 'B', energyCost: 34, cooldown: 6.5, range: 9.0, damageMultiplier: 1.8, kind: 'area', description: 'Cobre grande setor com vinhas espinhosas constritivas.' },
    ],
  },
  {
    id: 'endurecimento_corporal',
    name: 'Endurecimento Corporal',
    rarity: 'Comum',
    archetype: 'melee_enhance',
    environmentBonus: 'stone',
    colorHex: '#a8a29e',
    secondaryHex: '#57534e',
    baseEnergyCost: 14,
    baseRange: 3.0,
    baseCooldown: 2.5,
    weakness: 'O endurecimento inicial reduz a velocidade e mobilidade lateral.',
    combatBehavior: 'Avança firmemente mesmo sob ataques e busca trocas de curta distância.',
    evolutionPotential: 'Evolui de pele rochosa até densidade diamantada invulnerável a cortes.',
    isInitial30: true,
    techniques: [
      { name: 'Punhos Endurecidos', unlockRank: 'F', energyCost: 12, cooldown: 2.1, range: 2.8, damageMultiplier: 1.35, kind: 'melee', description: 'Golpe contundente com braços petrificados.' },
      { name: 'Proteção Corporal', unlockRank: 'F', energyCost: 15, cooldown: 3.8, range: 2.5, damageMultiplier: 0.4, kind: 'shield', description: 'Endurece todo o tronco reduzindo severamente o dano sofrido.' },
      { name: 'Colisão Blindada', unlockRank: 'D', energyCost: 22, cooldown: 4.5, range: 5.0, damageMultiplier: 1.55, kind: 'dash', description: 'Avança como um aríete ignorando golpes leves.' },
      { name: 'Bastião Diamante', unlockRank: 'S', energyCost: 40, cooldown: 8.0, range: 4.0, damageMultiplier: 2.2, kind: 'melee', description: 'Forma cristalina máxima que esmaga qualquer defesa.' },
    ],
  },
  {
    id: 'manipulacao_gravitacional',
    name: 'Manipulação Gravitacional',
    rarity: 'Lendário',
    archetype: 'area_control',
    environmentBonus: 'none',
    colorHex: '#8b5cf6',
    secondaryHex: '#312e81',
    baseEnergyCost: 24,
    baseRange: 7.5,
    baseCooldown: 3.4,
    weakness: 'Alcance inicial reduzido e consumo energético extremamente alto.',
    combatBehavior: 'Controla a mobilidade inimiga alterando seu peso e mantém distância calculada.',
    evolutionPotential: 'Evolui de variação localizada de peso até poços gravitacionais e micro-singularidades.',
    isInitial30: true,
    techniques: [
      { name: 'Peso Aumentado', unlockRank: 'F', energyCost: 22, cooldown: 3.6, range: 7.5, damageMultiplier: 1.15, kind: 'debuff', description: 'Multiplica a gravidade sobre o inimigo dificultando passos e saltos.' },
      { name: 'Peso Reduzido', unlockRank: 'F', energyCost: 16, cooldown: 3.2, range: 5.0, damageMultiplier: 0.5, kind: 'dash', description: 'Reduz a própria gravidade para deslizar pelo ar com elegância.' },
      { name: 'Pressão Gravitacional', unlockRank: 'F', energyCost: 26, cooldown: 4.2, range: 7.0, damageMultiplier: 1.4, kind: 'area', description: 'Esmaga tudo dentro de um círculo gravitacional intenso.' },
      { name: 'Singularidade Contida', unlockRank: 'A', energyCost: 46, cooldown: 9.0, range: 9.5, damageMultiplier: 2.25, kind: 'area', description: 'Atrai detritos e o adversário para um colapso gravitacional.' },
    ],
  },
  {
    id: 'elasticidade_corporal',
    name: 'Elasticidade Corporal',
    rarity: 'Comum',
    archetype: 'melee_enhance',
    environmentBonus: 'none',
    colorHex: '#fb923c',
    secondaryHex: '#ea580c',
    baseEnergyCost: 13,
    baseRange: 6.0,
    baseCooldown: 2.0,
    weakness: 'Vulnerabilidade elevada a ataques cortantes e perfurantes.',
    combatBehavior: 'Ataca de distâncias inesperadas esticando membros e usa recuos elásticos imprevisíveis.',
    evolutionPotential: 'Evolui de alongamento muscular até rebote cinético e chicotes supersônicos.',
    isInitial30: true,
    techniques: [
      { name: 'Soco Elástico', unlockRank: 'F', energyCost: 12, cooldown: 2.0, range: 6.5, damageMultiplier: 1.2, kind: 'projectile', description: 'Estica o braço em chicote para acertar à meia distância.' },
      { name: 'Recuo Elástico', unlockRank: 'F', energyCost: 11, cooldown: 2.6, range: 5.0, damageMultiplier: 0.5, kind: 'dash', description: 'Retrai-se como uma mola escapando de contra-ataques.' },
      { name: 'Agarrão Distante', unlockRank: 'F', energyCost: 15, cooldown: 3.4, range: 6.0, damageMultiplier: 1.15, kind: 'debuff', description: 'Enlaça o oponente à distância e o puxa fora de equilíbrio.' },
      { name: 'Estilingue Humano', unlockRank: 'C', energyCost: 26, cooldown: 5.2, range: 8.5, damageMultiplier: 1.75, kind: 'dash', description: 'Projeta o próprio corpo em altíssima velocidade contra o alvo.' },
    ],
  },
  {
    id: 'manipulacao_sonora',
    name: 'Manipulação Sonora',
    rarity: 'Raro',
    archetype: 'area_control',
    environmentBonus: 'sound',
    colorHex: '#ec4899',
    secondaryHex: '#f43f5e',
    baseEnergyCost: 16,
    baseRange: 9.0,
    baseCooldown: 2.6,
    weakness: 'Ambientes com isolamento acústico ou vácuo reduzem sua eficiência.',
    combatBehavior: 'Interrompe preparação de técnicas inimigas e mantém espaço com ondas de choque acústicas.',
    evolutionPotential: 'Evolui de pulsos sonoros até frequências de ressonância que estilhaçam estruturas.',
    isInitial30: true,
    techniques: [
      { name: 'Pulso Sonoro', unlockRank: 'F', energyCost: 15, cooldown: 2.3, range: 8.5, damageMultiplier: 1.2, kind: 'projectile', description: 'Onda acústica concentrada que repele e interrompe ações.' },
      { name: 'Desorientação', unlockRank: 'F', energyCost: 18, cooldown: 3.8, range: 7.5, damageMultiplier: 0.95, kind: 'debuff', description: 'Frequência dissonante que prejudica equilíbrio e reflexos.' },
      { name: 'Barreira Harmônica', unlockRank: 'D', energyCost: 20, cooldown: 4.2, range: 4.5, damageMultiplier: 0.7, kind: 'shield', description: 'Vibração contínua que desvia projéteis leves.' },
      { name: 'Réquiem Supersônico', unlockRank: 'S', energyCost: 44, cooldown: 8.8, range: 10.5, damageMultiplier: 2.25, kind: 'area', description: 'Sinfonia destrutiva de ondas de choque omnidirecionais.' },
    ],
  },
  {
    id: 'absorcao_cinetica',
    name: 'Absorção Cinética',
    rarity: 'Super-raro',
    archetype: 'absorption_regen',
    environmentBonus: 'none',
    colorHex: '#f59e0b',
    secondaryHex: '#b45309',
    baseEnergyCost: 14,
    baseRange: 3.8,
    baseCooldown: 2.8,
    weakness: 'Possui limite de armazenamento; excesso sem liberação sobrecarrega o próprio corpo.',
    combatBehavior: 'Recebe impactos calculados em postura defensiva, acumula energia e contra-ataca com força dobrada.',
    evolutionPotential: 'Evolui de amortecimento parcial até redirecionamento total de explosões.',
    isInitial30: true,
    techniques: [
      { name: 'Absorção de Impacto', unlockRank: 'F', energyCost: 12, cooldown: 3.2, range: 3.0, damageMultiplier: 0.3, kind: 'shield', description: 'Converte dano recebido em carga cinética e energia.' },
      { name: 'Golpe de Retorno', unlockRank: 'F', energyCost: 16, cooldown: 2.8, range: 3.6, damageMultiplier: 1.45, kind: 'melee', description: 'Descarrega a energia cinética acumulada em um contra-golpe brutal.' },
      { name: 'Onda Reversa', unlockRank: 'C', energyCost: 28, cooldown: 5.5, range: 6.5, damageMultiplier: 1.75, kind: 'area', description: 'Expulsa toda a energia absorvida em explosão radial.' },
      { name: 'Dínamo Perpétuo', unlockRank: 'S', energyCost: 42, cooldown: 8.5, range: 6.0, damageMultiplier: 2.35, kind: 'melee', description: 'Redireciona um impacto devastador com multiplicador crítico.' },
    ],
  },
  {
    id: 'teletransporte',
    name: 'Teletransporte',
    rarity: 'Épico',
    archetype: 'stealth_mobility',
    environmentBonus: 'none',
    colorHex: '#38bdf8',
    secondaryHex: '#818cf8',
    baseEnergyCost: 18,
    baseRange: 7.0,
    baseCooldown: 2.5,
    weakness: 'Alcance curto nos estágios iniciais e necessidade de visualizar o destino.',
    combatBehavior: 'Muda de posição em piscadas espaciais, escapa de golpes e busca pontos cegos.',
    evolutionPotential: 'Evolui de saltos curtos até teletransporte em cadeia e deslocamento de objetos.',
    isInitial30: true,
    techniques: [
      { name: 'Salto Espacial', unlockRank: 'F', energyCost: 16, cooldown: 2.6, range: 7.5, damageMultiplier: 1.15, kind: 'dash', description: 'Teletransporta-se para o flanco inimigo desferindo um ataque rápido.' },
      { name: 'Evasão Instantânea', unlockRank: 'F', energyCost: 14, cooldown: 2.8, range: 6.0, damageMultiplier: 0.4, kind: 'buff', description: 'Desaparece do local do golpe reaparecendo em segurança.' },
      { name: 'Emboscada Dimensional', unlockRank: 'C', energyCost: 26, cooldown: 4.8, range: 9.0, damageMultiplier: 1.65, kind: 'melee', description: 'Sequência de dois saltos espaciais encerrados por chute aéreo.' },
      { name: 'Dança das Fendas', unlockRank: 'S', energyCost: 44, cooldown: 8.5, range: 11.0, damageMultiplier: 2.3, kind: 'area', description: 'Acerta o alvo de quatro direções em menos de um segundo.' },
    ],
  },
  {
    id: 'manipulacao_poeira',
    name: 'Manipulação de Poeira',
    rarity: 'Comum',
    archetype: 'area_control',
    environmentBonus: 'stone',
    colorHex: '#d6d3d1',
    secondaryHex: '#78716c',
    baseEnergyCost: 13,
    baseRange: 8.5,
    baseCooldown: 2.4,
    weakness: 'Ventos fortes e rajadas dispersam rapidamente suas nuvens de partículas.',
    combatBehavior: 'Prejudica a visibilidade do adversário e aproveita a arena industrial para emboscadas criativas.',
    evolutionPotential: 'Evolui de cortinas de pó até tempestades abrasivas e detonações de poeira.',
    isInitial30: true,
    techniques: [
      { name: 'Nuvem de Poeira', unlockRank: 'F', energyCost: 13, cooldown: 3.0, range: 8.0, damageMultiplier: 0.9, kind: 'area', description: 'Envolve o inimigo em poeira densa reduzindo sua precisão.' },
      { name: 'Cortina de Partículas', unlockRank: 'F', energyCost: 12, cooldown: 2.6, range: 6.5, damageMultiplier: 1.05, kind: 'projectile', description: 'Jato abrasivo de partículas minerais em alta velocidade.' },
      { name: 'Miragem de Cinzas', unlockRank: 'D', energyCost: 20, cooldown: 4.5, range: 6.0, damageMultiplier: 0.9, kind: 'clone', description: 'Condensa uma silhueta de poeira para enganar o adversário.' },
      { name: 'Tempestade Abrasiva', unlockRank: 'A', energyCost: 38, cooldown: 7.8, range: 10.0, damageMultiplier: 2.05, kind: 'area', description: 'Ciclone denso de poeira que desgasta tudo em seu interior.' },
    ],
  },
  {
    id: 'manipulacao_luz',
    name: 'Manipulação de Luz',
    rarity: 'Épico',
    archetype: 'projectile',
    environmentBonus: 'light',
    colorHex: '#fef08a',
    secondaryHex: '#f59e0b',
    baseEnergyCost: 17,
    baseRange: 11.5,
    baseCooldown: 2.4,
    weakness: 'Baixa potência de impacto bruto nos estágios iniciais; depende de precisão.',
    combatBehavior: 'Emprega clarões ofuscantes, distrações luminosas e feixes precisos à longa distância.',
    evolutionPotential: 'Evolui de clarões ópticos até lasers coerentes e prismas fotônicos.',
    isInitial30: true,
    techniques: [
      { name: 'Clarão', unlockRank: 'F', energyCost: 14, cooldown: 3.2, range: 8.5, damageMultiplier: 0.85, kind: 'debuff', description: 'Pulso luminoso intenso que ofusca o adversário (forte contra sombras).' },
      { name: 'Feixe Luminoso', unlockRank: 'F', energyCost: 17, cooldown: 2.2, range: 12.0, damageMultiplier: 1.25, kind: 'projectile', description: 'Raio direto de luz concentrada quase instantâneo.' },
      { name: 'Espelho Fotônico', unlockRank: 'C', energyCost: 24, cooldown: 4.8, range: 5.5, damageMultiplier: 0.8, kind: 'shield', description: 'Refrate projéteis energéticos e ofusca atacantes próximos.' },
      { name: 'Aurora Prismática', unlockRank: 'S', energyCost: 46, cooldown: 9.0, range: 13.0, damageMultiplier: 2.35, kind: 'area', description: 'Convergência de múltiplos lasers prismáticos de alta intensidade.' },
    ],
  },
  {
    id: 'hidrocinese',
    name: 'Hidrocinese',
    rarity: 'Incomum',
    archetype: 'projectile',
    environmentBonus: 'water',
    colorHex: '#0ea5e9',
    secondaryHex: '#0284c7',
    baseEnergyCost: 16,
    baseRange: 9.0,
    baseCooldown: 2.3,
    weakness: 'Depende de fontes externas de água ou umidade nos estágios iniciais.',
    combatBehavior: 'Alterna entre ataques fluidos, escudos líquidos e alteração do piso da arena.',
    evolutionPotential: 'Evolui de jatos simples até cortes de alta pressão e maremotos controlados.',
    isInitial30: true,
    techniques: [
      { name: 'Chicote de Água', unlockRank: 'F', energyCost: 14, cooldown: 2.2, range: 7.5, damageMultiplier: 1.15, kind: 'melee', description: 'Lâmina fluida de água que açoita à meia distância.' },
      { name: 'Projétil', unlockRank: 'F', energyCost: 15, cooldown: 2.1, range: 10.5, damageMultiplier: 1.2, kind: 'projectile', description: 'Esfera de água pressurizada disparada com precisão.' },
      { name: 'Escudo Líquido', unlockRank: 'F', energyCost: 16, cooldown: 3.6, range: 3.5, damageMultiplier: 0.4, kind: 'shield', description: 'Cortina de água giratória que amortece golpes e apaga fogo.' },
      { name: 'Jato Hidrocortante', unlockRank: 'B', energyCost: 30, cooldown: 5.4, range: 12.0, damageMultiplier: 1.8, kind: 'projectile', description: 'Feixe de água em pressão industrial capaz de cortar metal.' },
    ],
  },
  {
    id: 'adaptacao_biologica',
    name: 'Adaptação Biológica',
    rarity: 'Mítico',
    archetype: 'absorption_regen',
    environmentBonus: 'none',
    colorHex: '#10b981',
    secondaryHex: '#f43f5e',
    baseEnergyCost: 18,
    baseRange: 4.0,
    baseCooldown: 3.5,
    weakness: 'Cada adaptação exige tempo de observação e alto consumo de energia metabólica.',
    combatBehavior: 'Observa o estilo do oponente, suporta os primeiros impactos e desenvolve resistência progressiva.',
    evolutionPotential: 'Evolui de ajustes fisiológicos temporários até contra-adaptação em tempo real.',
    isInitial30: true,
    techniques: [
      { name: 'Resistência Adaptativa', unlockRank: 'F', energyCost: 16, cooldown: 4.0, range: 3.5, damageMultiplier: 0.4, kind: 'buff', description: 'Reajusta tecidos corporais reduzindo dano de ataques já observados.' },
      { name: 'Recuperação Funcional', unlockRank: 'F', energyCost: 18, cooldown: 4.8, range: 3.0, damageMultiplier: 0.0, kind: 'heal', description: 'Otimiza o metabolismo para restaurar vitalidade e vigor.' },
      { name: 'Contra-Mutação', unlockRank: 'C', energyCost: 26, cooldown: 5.0, range: 4.2, damageMultiplier: 1.6, kind: 'melee', description: 'Enrijece ossos e fibras musculares para um golpe evolutivo.' },
      { name: 'Ápice Evolutivo', unlockRank: 'S', energyCost: 44, cooldown: 9.0, range: 5.0, damageMultiplier: 2.2, kind: 'buff', description: 'Eleva temporariamente todos os atributos físicos e regeneração.' },
    ],
  },
  {
    id: 'manipulacao_probabilidades',
    name: 'Manipulação de Probabilidades',
    rarity: 'Lendário',
    archetype: 'time_prob',
    environmentBonus: 'none',
    colorHex: '#fbbf24',
    secondaryHex: '#10b981',
    baseEnergyCost: 18,
    baseRange: 8.0,
    baseCooldown: 3.0,
    weakness: 'Influência inicial pequena e resultados incertos quando falta concentração.',
    combatBehavior: 'Arrisca movimentos inesperados, aproveita ricochetes improváveis e provoca erros no inimigo.',
    evolutionPotential: 'Evolui de pequenos desvios estatísticos até certeza absoluta de eventos improváveis.',
    isInitial30: true,
    techniques: [
      { name: 'Sorte Direcionada', unlockRank: 'F', energyCost: 15, cooldown: 3.2, range: 8.5, damageMultiplier: 1.25, kind: 'projectile', description: 'Disparo improvisado cuja trajetória encontra frestas improváveis.' },
      { name: 'Desvio Probabilístico', unlockRank: 'F', energyCost: 14, cooldown: 3.4, range: 5.0, damageMultiplier: 0.4, kind: 'buff', description: 'Aumenta drasticamente a chance de esquiva e críticos.' },
      { name: 'Efeito Dominó', unlockRank: 'C', energyCost: 26, cooldown: 5.2, range: 9.0, damageMultiplier: 1.65, kind: 'debuff', description: 'Induz uma cadeia de tropeços e falhas no adversário.' },
      { name: 'Jackpot do Destino', unlockRank: 'S', energyCost: 42, cooldown: 8.8, range: 10.0, damageMultiplier: 2.35, kind: 'area', description: 'Alinha todas as variáveis para um impacto crítico inevitável.' },
    ],
  },
  {
    id: 'manipulacao_temporal',
    name: 'Manipulação Temporal',
    rarity: 'Divino',
    archetype: 'time_prob',
    environmentBonus: 'none',
    colorHex: '#fde047',
    secondaryHex: '#06b6d4',
    baseEnergyCost: 26,
    baseRange: 7.5,
    baseCooldown: 4.0,
    weakness: 'Duração inicial mínima e altíssimo desgaste mental e energético.',
    combatBehavior: 'Economiza energia com extremo rigor e ativa o poder apenas em instantes decisivos.',
    evolutionPotential: 'Evolui de frações de segundo aceleradas até dilatação temporal e reversão localizada.',
    isInitial30: true,
    techniques: [
      { name: 'Percepção Temporal Acelerada', unlockRank: 'F', energyCost: 20, cooldown: 4.0, range: 5.0, damageMultiplier: 0.5, kind: 'buff', description: 'Acelera a percepção por instantes elevando reflexos e contra-ataques.' },
      { name: 'Desaceleração Momentânea', unlockRank: 'F', energyCost: 24, cooldown: 4.6, range: 7.5, damageMultiplier: 1.25, kind: 'debuff', description: 'Reduz o fluxo temporal ao redor do alvo abrindo sua guarda.' },
      { name: 'Eco do Segundo Passado', unlockRank: 'C', energyCost: 34, cooldown: 6.5, range: 6.5, damageMultiplier: 1.75, kind: 'dash', description: 'Repete um golpe no mesmo instante temporal dobrando o impacto.' },
      { name: 'Estase Cronológica', unlockRank: 'EX', energyCost: 56, cooldown: 11.5, range: 9.5, damageMultiplier: 2.5, kind: 'area', description: 'Congela o tempo em uma bolha local e aplica sequência decisiva.' },
    ],
  },
  {
    id: 'ilimitado_seis_olhos',
    name: 'Ilimitado e Seis Olhos',
    rarity: 'Absoluto',
    archetype: 'area_control',
    environmentBonus: 'none',
    colorHex: '#38bdf8',
    secondaryHex: '#9333ea',
    baseEnergyCost: 14,
    baseRange: 12.5,
    baseCooldown: 2.2,
    weakness: 'Depende de manter o Mugen ativo entre ciclos; sobrecargas espaciais extremas exigem concentração absoluta.',
    combatBehavior: 'Anula ataques com o Infinito, manipula atração (Azul) e repulsão (Vermelho) com precisão dos Seis Olhos e finaliza com Vazio Roxo.',
    evolutionPotential: 'Domina espaço infinito, eficiência energética quase perfeita e a Expansão de Domínio: Vazio Ilimitado.',
    isInitial30: true,
    techniques: [
      { name: 'Mugen: Infinito', unlockRank: 'F', unlockLevel: 1, energyCost: 14, cooldown: 5.5, range: 4.5, damageMultiplier: 0.4, kind: 'shield', description: 'Cria a barreira espacial do Infinito que desacelera e anula golpes e projéteis inimigos.' },
      { name: 'Lapso: Azul', unlockRank: 'F', unlockLevel: 1, energyCost: 18, cooldown: 3.6, range: 11.0, damageMultiplier: 1.45, kind: 'area', description: 'Orbe gravitacional azul que puxa violentamente o adversário para o centro e esmaga a área.' },
      { name: 'Reversão: Vermelho', unlockRank: 'F', unlockLevel: 2, energyCost: 22, cooldown: 4.2, range: 12.0, damageMultiplier: 1.75, kind: 'projectile', description: 'Explosão espacial repulsiva carmesim que arremessa o inimigo com onda de choque colossal.' },
      { name: 'Vazio Roxo', unlockRank: 'C', unlockLevel: 4, energyCost: 34, cooldown: 7.2, range: 14.0, damageMultiplier: 2.55, kind: 'projectile', description: 'Funde Azul e Vermelho em uma massa imaginária violeta que apaga tudo em sua trajetória.' },
      { name: 'Vazio Ilimitado', unlockRank: 'S', unlockLevel: 7, energyCost: 44, cooldown: 10.5, range: 12.5, damageMultiplier: 2.35, kind: 'area', description: 'Expansão de Domínio: sobrecarrega a mente do oponente com informação infinita, paralisando-o.' },
    ],
  },
  {
    id: 'oito_portoes',
    name: 'Oito Portões Internos',
    rarity: 'Lendário',
    archetype: 'melee_enhance',
    environmentBonus: 'none',
    colorHex: '#22c55e',
    secondaryHex: '#ef4444',
    baseEnergyCost: 12,
    baseRange: 5.5,
    baseCooldown: 2.4,
    weakness: 'Cada portão aberto consome continuamente a própria vida do usuário; o 8º Portão leva o corpo ao limite mortal.',
    combatBehavior: 'Libera os 8 Portões Internos progressivamente na luta, recuperando 100% da vida a cada novo portão aberto enquanto ganha velocidade e força avassaladoras.',
    evolutionPotential: 'Escala do 1º Portão da Abertura ao 6º/7º (vapor azul) e culmina no 8º Portão da Morte (vapor carmesim).',
    isInitial30: true,
    techniques: [
      { name: 'Abrir Portão Interno', unlockRank: 'F', unlockLevel: 1, energyCost: 10, cooldown: 3.4, range: 4.0, damageMultiplier: 0.5, kind: 'buff', description: 'Libera o próximo dos 8 Portões Internos: recupera 100% da vida no momento da abertura e aumenta muito velocidade e força.' },
      { name: 'Lótus Primária', unlockRank: 'F', unlockLevel: 1, energyCost: 18, cooldown: 3.6, range: 6.0, damageMultiplier: 1.48, kind: 'dash', description: 'Avanço relâmpago de taijutsu que ergue e esmaga o oponente no solo com poder amplificado pelos portões.' },
      { name: 'Tigre Diurno', unlockRank: 'C', unlockLevel: 4, energyCost: 28, cooldown: 6.2, range: 11.5, damageMultiplier: 2.05, kind: 'projectile', description: 'Soco supersônico do 7º Portão que dispara uma onda de pressão de ar em formato de tigre branco-azul.' },
      { name: 'Gai Noturno', unlockRank: 'S', unlockLevel: 7, energyCost: 38, cooldown: 9.5, range: 9.5, damageMultiplier: 2.85, kind: 'dash', description: 'Força o 8º Portão da Morte: investida de dragão carmesim capaz de dobrar o espaço, com severo custo de vida.' },
    ],
  },
  {
    id: 'mahoraga_adaptacao',
    name: 'Adaptação de Mahoraga',
    rarity: 'Mítico',
    archetype: 'absorption_regen',
    environmentBonus: 'none',
    colorHex: '#facc15',
    secondaryHex: '#e2e8f0',
    baseEnergyCost: 18,
    baseRange: 6.5,
    baseCooldown: 3.0,
    weakness: 'Se for derrotado em combate, perde todas as adaptações acumuladas contra poderes anteriores e recomeça do zero.',
    combatBehavior: 'Assume a forma colossal do General Mahoraga com a Roda do Dharma dourada girando a cada ataque sofrido para neutralizar o poder inimigo.',
    evolutionPotential: 'Guarda adaptações acumuladas entre lutas enquanto vencer; quanto mais enfrenta um poder, menor o dano recebido.',
    isInitial30: true,
    techniques: [
      { name: 'Invocar Forma: Mahoraga', unlockRank: 'F', unlockLevel: 1, energyCost: 22, cooldown: 7.0, range: 5.5, damageMultiplier: 1.15, kind: 'buff', description: 'Transforma-se no General Divino Mahoraga com a Roda do Dharma de 8 raios girando acima da cabeça.' },
      { name: 'Giro da Roda do Dharma', unlockRank: 'F', unlockLevel: 1, energyCost: 18, cooldown: 5.2, range: 4.5, damageMultiplier: 0.4, kind: 'heal', description: 'Gira a Roda do Dharma, acelerando a adaptação ao poder inimigo e regenerando ferimentos.' },
      { name: 'Espada da Exterminação', unlockRank: 'D', unlockLevel: 3, energyCost: 22, cooldown: 4.0, range: 5.0, damageMultiplier: 1.72, kind: 'melee', description: 'Golpe brutal com a lâmina de energia positiva acoplada ao antebraço de Mahoraga.' },
      { name: 'Contra-Adaptação Absoluta', unlockRank: 'A', unlockLevel: 6, energyCost: 34, cooldown: 7.4, range: 8.5, damageMultiplier: 2.25, kind: 'area', description: 'Explosão dourada calibrada contra o poder já analisado do oponente, causando dano amplificado.' },
    ],
  },
  {
    id: 'hipertrofia_colossal',
    name: 'Hipertrofia Colossal',
    rarity: 'Épico',
    archetype: 'melee_enhance',
    environmentBonus: 'none',
    colorHex: '#f97316',
    secondaryHex: '#b91c1c',
    baseEnergyCost: 14,
    baseRange: 4.5,
    baseCooldown: 2.8,
    weakness: 'Quanto maior e mais musculoso fica o corpo, mais lenta se torna a movimentação e recuperação de golpes.',
    combatBehavior: 'Expande progressivamente músculos e estatura durante o combate, tornando-se um colosso quase inabalável com golpes esmagadores.',
    evolutionPotential: 'Escala em 4 estágios de hipertrofia física, multiplicando tamanho 3D, força bruta e resistência às custas de velocidade.',
    isInitial30: true,
    techniques: [
      { name: 'Expansão Muscular', unlockRank: 'F', unlockLevel: 1, energyCost: 14, cooldown: 4.5, range: 4.0, damageMultiplier: 0.65, kind: 'buff', description: 'Infla fibras musculares e aumenta o tamanho corporal (+Força e +Resistência, porém -Velocidade).' },
      { name: 'Esmagamento Titânico', unlockRank: 'F', unlockLevel: 1, energyCost: 18, cooldown: 3.4, range: 4.6, damageMultiplier: 1.55, kind: 'melee', description: 'Martelada dupla de punhos gigantes que escala drasticamente com o tamanho muscular atual.' },
      { name: 'Muralha de Músculos', unlockRank: 'D', unlockLevel: 3, energyCost: 20, cooldown: 5.0, range: 4.2, damageMultiplier: 0.85, kind: 'shield', description: 'Tensiona toda a massa muscular para absorver impactos pesados e repelir atacantes próximos.' },
      { name: 'Impacto Colossal', unlockRank: 'A', unlockLevel: 6, energyCost: 32, cooldown: 7.0, range: 7.8, damageMultiplier: 2.2, kind: 'area', description: 'Salto sísmico com o peso total do corpo expandido, rachando a arena em onda de choque.' },
    ],
  },
  {
    id: 'frenesi_presas',
    name: 'Frenesi das Presas',
    rarity: 'Épico',
    archetype: 'melee_enhance',
    environmentBonus: 'none',
    colorHex: '#ef4444',
    secondaryHex: '#facc15',
    baseEnergyCost: 12,
    baseRange: 5.5,
    baseCooldown: 1.8,
    weakness: 'Agressividade caótica e imprudente deixa brechas contra contra-ataques bem cronometrados.',
    combatBehavior: 'Ataca em velocidade alucinada com sequências velozes, zigue-zagues erráticos e mordidas dilacerantes com dentes hiper afiados.',
    evolutionPotential: 'Quanto mais frenético o combate, mais rápido o ritmo de golpes e mais letais ficam suas presas serrilhadas.',
    isInitial30: true,
    techniques: [
      { name: 'Rajada Maníaca', unlockRank: 'F', unlockLevel: 1, energyCost: 10, cooldown: 1.7, range: 4.2, damageMultiplier: 1.28, kind: 'melee', description: 'Sequência relâmpago de múltiplos golpes frenéticos quase impossíveis de acompanhar.' },
      { name: 'Mordida Serra-Aço', unlockRank: 'F', unlockLevel: 1, energyCost: 14, cooldown: 2.5, range: 4.8, damageMultiplier: 1.55, kind: 'melee', description: 'Salto feroz cravando os dentes hiper afiados no oponente, rasgando a guarda e recuperando fôlego.' },
      { name: 'Zigue-Zague Alucinado', unlockRank: 'E', unlockLevel: 2, energyCost: 15, cooldown: 2.7, range: 7.2, damageMultiplier: 1.38, kind: 'dash', description: 'Dispara em zigue-zague caótico em alta velocidade cortando o inimigo de ângulos inesperados.' },
      { name: 'Frenesi Sanguíneo', unlockRank: 'D', unlockLevel: 3, energyCost: 18, cooldown: 5.2, range: 4.0, damageMultiplier: 0.7, kind: 'buff', description: 'Entra em estado maníaco absoluto multiplicando velocidade de movimento e cadência de ataques.' },
      { name: 'Tempestade de Presas', unlockRank: 'B', unlockLevel: 5, energyCost: 28, cooldown: 6.2, range: 6.4, damageMultiplier: 2.15, kind: 'area', description: 'Turbilhão descontrolado de cortes rápidos e abocanhadas ferozes que destroem tudo ao redor.' },
    ],
  },
  {
    id: 'vinculo_kaiju',
    name: 'Invocação de Kaiju',
    rarity: 'Lendário',
    archetype: 'summon_clone',
    environmentBonus: 'none',
    colorHex: '#9400FF',
    secondaryHex: '#FF7800',
    baseEnergyCost: 14,
    baseRange: 12.5,
    baseCooldown: 2.5,
    weakness: 'A Mega Evolução (Nv.80) só pode ser ativada uma vez por combate (30s) e causa exaustão temporária ao encerrar.',
    combatBehavior: 'Invoca um Kaiju reptiliano elétrico (preto, fissuras laranja neon e cristais roxos) que evolui em 5 estágios permanentes (0,30m até 3,40m no Nv.75) e desperta Mega Evolução de 4,50m em combate no Nv.80.',
    evolutionPotential: 'Base 0,30m (Nv.1) → 0,60m (Nv.5) → 1,10m (Nv.20) → 1,70m (Nv.35) → 2,50m (Nv.50) → 3,40m (Nv.75) → Mega 4,50m em combate (Nv.80).',
    isInitial30: true,
    techniques: [
      { name: 'Invocar Kaiju', unlockRank: 'F', unlockLevel: 1, energyCost: 14, cooldown: 5.0, range: 6.0, damageMultiplier: 0.85, kind: 'clone', description: 'Invoca o Kaiju elétrico na evolução correspondente ao nível atual de Morkai.' },
      // Nível 1 — Forma Inicial (0,30m)
      { name: 'Mordida Elétrica', unlockRank: 'F', unlockLevel: 1, energyCost: 12, cooldown: 2.4, range: 6.5, damageMultiplier: 1.28, kind: 'melee', description: 'Nv.1 (0,30m): O Mini Kaiju salta e morde o alvo liberando choque elétrico.' },
      { name: 'Pequeno Choque', unlockRank: 'F', unlockLevel: 1, energyCost: 12, cooldown: 2.6, range: 9.5, damageMultiplier: 1.22, kind: 'projectile', description: 'Nv.1 (0,30m): Dispara uma faísca elétrica roxa de baixa intensidade.' },
      { name: 'Arranhão Eletrificado', unlockRank: 'F', unlockLevel: 1, energyCost: 11, cooldown: 2.2, range: 6.0, damageMultiplier: 1.24, kind: 'melee', description: 'Nv.1 (0,30m): Corte veloz com garras roxas carregadas de estática.' },
      // Nível 5 — 1ª Evolução (0,60m)
      { name: 'Garras Elétricas', unlockRank: 'E', unlockLevel: 5, energyCost: 15, cooldown: 2.6, range: 7.0, damageMultiplier: 1.44, kind: 'melee', description: 'Nv.5 (0,60m): Sequência de cortes com garras roxas reforçadas e arcos elétricos.' },
      { name: 'Esfera Elétrica', unlockRank: 'E', unlockLevel: 5, energyCost: 16, cooldown: 3.0, range: 11.0, damageMultiplier: 1.46, kind: 'projectile', description: 'Nv.5 (0,60m): Lança uma esfera condensada de eletricidade roxo-laranja.' },
      { name: 'Investida Rápida', unlockRank: 'E', unlockLevel: 5, energyCost: 15, cooldown: 2.8, range: 8.5, damageMultiplier: 1.42, kind: 'dash', description: 'Nv.5 (0,60m): Arrancada veloz com pernas desenvolvidas derrubando o oponente.' },
      // Nível 20 — 2ª Evolução (1,10m)
      { name: 'Rajada Elétrica', unlockRank: 'D', unlockLevel: 20, energyCost: 20, cooldown: 3.4, range: 12.0, damageMultiplier: 1.66, kind: 'projectile', description: 'Nv.20 (1,10m): Dispara múltiplos feixes elétricos roxos em rajada.' },
      { name: 'Chicote de Cauda', unlockRank: 'D', unlockLevel: 20, energyCost: 18, cooldown: 3.0, range: 7.8, damageMultiplier: 1.62, kind: 'melee', description: 'Nv.20 (1,10m): Giro brutal com a cauda espinhosa arremessando o inimigo.' },
      { name: 'Impulso Elétrico', unlockRank: 'D', unlockLevel: 20, energyCost: 18, cooldown: 3.8, range: 9.0, damageMultiplier: 1.56, kind: 'dash', description: 'Nv.20 (1,10m): Avanço sobrecarregado de energia aumentando reflexos e alcance.' },
      // Nível 35 — 3ª Evolução (1,70m)
      { name: 'Punho Elétrico', unlockRank: 'C', unlockLevel: 35, energyCost: 22, cooldown: 3.2, range: 8.0, damageMultiplier: 1.82, kind: 'melee', description: 'Nv.35 (1,70m): Soco humanoide reptiliano com eletricidade circulando pelos braços.' },
      { name: 'Barreira Elétrica', unlockRank: 'C', unlockLevel: 35, energyCost: 20, cooldown: 5.5, range: 5.0, damageMultiplier: 0.7, kind: 'shield', description: 'Nv.35 (1,70m): Cúpula voltaica protegendo Morkai e o Kaiju enquanto eletrocuta atacantes.' },
      { name: 'Descarga Paralisante', unlockRank: 'C', unlockLevel: 35, energyCost: 24, cooldown: 4.6, range: 10.5, damageMultiplier: 1.72, kind: 'debuff', description: 'Nv.35 (1,70m): Pulso de alta voltagem que atordoa e paralisa o adversário.' },
      // Nível 50 — 4ª Evolução (2,50m)
      { name: 'Explosão Elétrica', unlockRank: 'B', unlockLevel: 50, energyCost: 28, cooldown: 5.0, range: 10.0, damageMultiplier: 2.02, kind: 'area', description: 'Nv.50 (2,50m): Detona energia acumulada nas fissuras laranja em onda voltaica.' },
      { name: 'Impacto Sísmico Eletrificado', unlockRank: 'B', unlockLevel: 50, energyCost: 28, cooldown: 5.2, range: 9.2, damageMultiplier: 2.08, kind: 'area', description: 'Nv.50 (2,50m): Golpe sísmico pesado rachando o solo com raios roxos.' },
      { name: 'Absorção de Eletricidade', unlockRank: 'B', unlockLevel: 50, energyCost: 18, cooldown: 6.2, range: 6.0, damageMultiplier: 0.5, kind: 'heal', description: 'Nv.50 (2,50m): Recarrega as fissuras laranja restaurando vitalidade do Kaiju e energia.' },
      // Nível 75 — 5ª Evolução (3,40m — 2x altura de Morkai!)
      { name: 'Sopro Elétrico', unlockRank: 'A', unlockLevel: 75, energyCost: 32, cooldown: 5.4, range: 14.0, damageMultiplier: 2.32, kind: 'projectile', description: 'Nv.75 (3,40m): Feixe relâmpago devastador disparado pela mandíbula do Kaiju.' },
      { name: 'Tempestade de Raios', unlockRank: 'A', unlockLevel: 75, energyCost: 34, cooldown: 6.4, range: 12.5, damageMultiplier: 2.38, kind: 'area', description: 'Nv.75 (3,40m): Invoca relâmpagos roxos contínuos do céu sobre a arena.' },
      { name: 'Golpe do Trovão', unlockRank: 'A', unlockLevel: 75, energyCost: 30, cooldown: 4.8, range: 9.5, damageMultiplier: 2.28, kind: 'melee', description: 'Nv.75 (3,40m): Martelada colossal carregada de trovão pelos espinhos cristalinos.' },
      { name: 'Campo Elétrico', unlockRank: 'A', unlockLevel: 75, energyCost: 30, cooldown: 6.8, range: 11.5, damageMultiplier: 2.15, kind: 'area', description: 'Nv.75 (3,40m): Zona eletrificada persistente que eletrocuta inimigos próximos.' },
      // Nível 80 — Mega Evolução (4,50m — 1x por combate, 30s!)
      { name: 'Ativar Mega Evolução', unlockRank: 'EX', unlockLevel: 80, energyCost: 34, cooldown: 40.0, range: 12.0, damageMultiplier: 2.6, kind: 'buff', description: 'Nv.80 (4,50m): Transforma o Kaiju em tempo real por 30s (1x/luta): +100% Força, +75% Resistência, +30% Velocidade.' },
      { name: 'Punho do Trovão', unlockRank: 'EX', unlockLevel: 80, energyCost: 26, cooldown: 4.0, range: 10.0, damageMultiplier: 2.65, kind: 'melee', description: 'Mega (4,50m): Soco titânico de altíssima voltagem amplificado pela Mega Evolução.' },
      { name: 'Sobrecarga', unlockRank: 'EX', unlockLevel: 80, energyCost: 28, cooldown: 5.5, range: 9.0, damageMultiplier: 2.55, kind: 'area', description: 'Mega (4,50m): Fissuras laranja atingem potência máxima explodindo em raios roxos.' },
      { name: 'Rugido Elétrico', unlockRank: 'EX', unlockLevel: 80, energyCost: 24, cooldown: 5.2, range: 13.0, damageMultiplier: 2.42, kind: 'debuff', description: 'Mega (4,50m): Rugido sônico eletrificado que paralisa e abala toda a arena.' },
      { name: 'Domínio da Tempestade', unlockRank: 'EX', unlockLevel: 80, energyCost: 34, cooldown: 7.0, range: 13.5, damageMultiplier: 2.75, kind: 'area', description: 'Mega (4,50m): Cobre o campo de batalha com tempestade voltaica implacável.' },
      { name: 'Apocalipse Voltaico', unlockRank: 'EX', unlockLevel: 80, energyCost: 40, cooldown: 8.5, range: 15.0, damageMultiplier: 3.1, kind: 'projectile', description: 'Mega (4,50m): Técnica suprema disparando cataclismo de relâmpagos roxo-laranja.' },
    ],
  },
  {
    id: 'vinculo_pactual',
    name: 'Vínculo Pactual',
    rarity: 'Lendário',
    archetype: 'melee_enhance',
    environmentBonus: 'none',
    colorHex: '#ef4444',
    secondaryHex: '#facc15',
    baseEnergyCost: 14,
    baseRange: 9.5,
    baseCooldown: 2.4,
    weakness: 'Limite fixo de 4 transformações por dia (compartilhadas entre Anjo e Demônio); nunca pode combinar os dois pactos simultaneamente.',
    combatBehavior: 'Estilo adaptativo de transformação espiritual: inicia cada combate aleatoriamente em Pacto Demoníaco (+60% Força, +50% Agilidade) ou Pacto Angelical (+60% Resistência, 1%/s Regeneração, +25% Voo), podendo alternar entre os pactos consumindo 1 carga por troca.',
    evolutionPotential: 'Nv.1: Acesso aos dois pactos · Nv.5: Melhor controle espiritual · Nv.20: Aprimoramento das habilidades · Nv.35: Fortalecimento das transformações · Nv.50: Transformação mais rápida · Nv.75: Domínio avançado · Nv.80: Despertar espiritual · Nv.100: Potencial máximo (4/dia fixo).',
    isInitial30: true,
    techniques: [
      // Pacto Demoníaco
      { name: 'Punho Infernal', unlockRank: 'F', unlockLevel: 1, energyCost: 14, cooldown: 2.6, range: 5.2, damageMultiplier: 1.72, kind: 'melee', description: 'Pacto Demoníaco: Golpe físico avassalador envolto em fumaça rubra e energia abissal.' },
      { name: 'Garras do Abismo', unlockRank: 'F', unlockLevel: 1, energyCost: 16, cooldown: 2.8, range: 5.6, damageMultiplier: 1.82, kind: 'melee', description: 'Pacto Demoníaco: Sequência feroz de cortes velozes com garras demoníacas.' },
      { name: 'Investida Demoníaca', unlockRank: 'F', unlockLevel: 1, energyCost: 18, cooldown: 3.4, range: 9.2, damageMultiplier: 1.68, kind: 'dash', description: 'Pacto Demoníaco: Avanço explosivo em alta velocidade atravessando a guarda inimiga.' },
      { name: 'Fúria Pactual', unlockRank: 'F', unlockLevel: 1, energyCost: 22, cooldown: 7.5, range: 5.0, damageMultiplier: 0.75, kind: 'buff', description: 'Pacto Demoníaco: Amplifica temporariamente os atributos ofensivos e a aura de fumaça vermelha.' },
      // Pacto Angelical
      { name: 'Regeneração Divina', unlockRank: 'F', unlockLevel: 1, energyCost: 16, cooldown: 5.8, range: 5.5, damageMultiplier: 0.4, kind: 'heal', description: 'Pacto Angelical: Canaliza luz celestial para recuperar vida gradualmente em combate.' },
      { name: 'Proteção Celestial', unlockRank: 'F', unlockLevel: 1, energyCost: 16, cooldown: 5.4, range: 5.0, damageMultiplier: 0.5, kind: 'shield', description: 'Pacto Angelical: Ergue uma barreira dourada que reduz drasticamente o dano recebido.' },
      { name: 'Asas Sagradas', unlockRank: 'F', unlockLevel: 1, energyCost: 14, cooldown: 3.2, range: 9.8, damageMultiplier: 1.38, kind: 'dash', description: 'Pacto Angelical: Alça voo veloz com esquiva aérea e investida celeste.' },
      { name: 'Pulso Divino', unlockRank: 'F', unlockLevel: 1, energyCost: 20, cooldown: 4.4, range: 8.8, damageMultiplier: 1.64, kind: 'area', description: 'Pacto Angelical: Onda de energia dourada que causa dano e afasta adversários.' },
      // Trocas Pactuais (consumindo 1 carga diária)
      { name: 'Pacto Demoníaco', unlockRank: 'F', unlockLevel: 1, energyCost: 8, cooldown: 3.2, range: 12.0, damageMultiplier: 0.6, kind: 'buff', description: 'Consome 1 carga diária para assumir a Forma Demoníaca (+60% Força, +50% Agilidade).' },
      { name: 'Pacto Angelical', unlockRank: 'F', unlockLevel: 1, energyCost: 8, cooldown: 3.2, range: 12.0, damageMultiplier: 0.6, kind: 'buff', description: 'Consome 1 carga diária para assumir a Forma Angelical (+60% Resistência, 1%/s Regen, Voo +25%).' },
    ],
  },
  {
    id: 'dominio_dimensional',
    name: 'Domínio Dimensional',
    rarity: 'Desconhecida',
    archetype: 'time_prob',
    environmentBonus: 'none',
    colorHex: '#a000ff',
    secondaryHex: '#e040ff',
    baseEnergyCost: 14,
    baseRange: 10.5,
    baseCooldown: 2.5,
    weakness: 'Nível 1–9: sem nenhum poder (apenas combate físico). Para atacar, Maike precisa se materializar, ficando vulnerável a contra-ataques; oponentes na Dimensão Particular podem atingir partes deslocadas.',
    combatBehavior: 'Desperta no Nv.10 a Intangibilidade real (ataques atravessam o corpo sem colisão), Arsenal Dimensional sem duplicação (Nv.20), Absorção (Nv.35), Prisões destrutíveis (Nv.50), Portais (Nv.65), Presença de Nhar\'Zul (Nv.90) e Possessão Suprema no Nv.100 (Titã do Vazio de 5,00 m).',
    evolutionPotential: 'Nv.1–9 Sem poderes → Nv.10 Despertar Dimensional → Nv.20 Arsenal → Nv.35 Absorção → Nv.50 Prisão → Nv.65 Portais → Nv.80 Domínio Avançado → Nv.90 Presença do Titã → Nv.100 Possessão Suprema (Nhar\'Zul 5m: 10× Força, 3× Resistência, 1,5× Velocidade).',
    isInitial30: true,
    techniques: [
      // Nv.10 — Despertar Dimensional
      { name: 'Intangibilidade Dimensional', unlockRank: 'E', unlockLevel: 10, energyCost: 12, cooldown: 3.2, range: 9.0, damageMultiplier: 0.0, kind: 'shield', description: 'Nv.10: Desloca partes do corpo para a dimensão particular — ataques convencionais atravessam Maike sem colisão nem dano.' },
      // Nv.20 — Arsenal Dimensional
      { name: 'Arsenal Dimensional', unlockRank: 'D', unlockLevel: 20, energyCost: 14, cooldown: 3.5, range: 7.5, damageMultiplier: 1.32, kind: 'buff', description: 'Nv.20: Abre um portal roxo para sacar ou guardar equipamentos únicos armazenados na dimensão (sem duplicação).' },
      // Nv.35 — Absorção Dimensional
      { name: 'Absorção Dimensional', unlockRank: 'C', unlockLevel: 35, energyCost: 22, cooldown: 5.8, range: 4.5, damageMultiplier: 1.45, kind: 'debuff', description: 'Nv.35: Materializa, toca o alvo e canaliza vórtice espacial (interrompível) transportando-o para a dimensão particular.' },
      // Nv.50 — Prisão Dimensional
      { name: 'Prisão Dimensional', unlockRank: 'B', unlockLevel: 50, energyCost: 24, cooldown: 6.2, range: 9.5, damageMultiplier: 1.38, kind: 'area', description: 'Nv.50: Constrói celas, grades ou correntes destrutíveis com vida própria para conter o adversário.' },
      // Nv.65 — Portais Espaciais
      { name: 'Portais Espaciais', unlockRank: 'A', unlockLevel: 65, energyCost: 18, cooldown: 3.6, range: 11.5, damageMultiplier: 1.62, kind: 'dash', description: 'Nv.65: Teleporte de curto alcance e ataque surpresa surgindo de fendas espaciais roxas.' },
      // Nv.80 — Domínio Dimensional Avançado
      { name: 'Ruptura do Domínio', unlockRank: 'S', unlockLevel: 80, energyCost: 26, cooldown: 4.8, range: 12.0, damageMultiplier: 1.95, kind: 'projectile', description: 'Nv.80: Dispara múltiplos cortes dimensionais coordenados com troca rápida de armas e intangibilidade precisa.' },
      // Nv.100 — Possessão Suprema & 9 Habilidades Exclusivas do Titã do Vazio (Nhar'Zul 5,00 m)
      { name: 'Possessão Suprema: Nhar\'Zul', unlockRank: 'EX', unlockLevel: 100, energyCost: 30, cooldown: 60.0, range: 14.0, damageMultiplier: 2.5, kind: 'buff', description: 'Nv.100: Transformação cinematográfica de 5s em Titã do Vazio (5,00 m): 10× Força, 3× Resistência, 1,5× Velocidade.' },
      { name: 'Punho do Vazio', unlockRank: 'EX', unlockLevel: 100, energyCost: 14, cooldown: 2.2, range: 6.8, damageMultiplier: 2.25, kind: 'melee', description: 'Titã 5m: Golpe físico colossal de Nhar\'Zul com onda de impacto dimensional.' },
      { name: 'Esmagamento Dimensional', unlockRank: 'EX', unlockLevel: 100, energyCost: 22, cooldown: 3.6, range: 8.5, damageMultiplier: 2.48, kind: 'area', description: 'Titã 5m: Salto e esmagamento duplo no solo que abre fissuras roxas explosivas.' },
      { name: 'Garras da Ruptura', unlockRank: 'EX', unlockLevel: 100, energyCost: 18, cooldown: 2.8, range: 7.4, damageMultiplier: 2.32, kind: 'melee', description: 'Titã 5m: Sequência brutal de cortes com garras cristalinas gigantes que rasgam o espaço.' },
      { name: 'Agarrão Dimensional', unlockRank: 'EX', unlockLevel: 100, energyCost: 20, cooldown: 4.0, range: 6.5, damageMultiplier: 2.38, kind: 'melee', description: 'Titã 5m: Captura o inimigo com mãos colossais e o arremessa contra uma fenda espacial.' },
      { name: 'Arsenal Colossal', unlockRank: 'EX', unlockLevel: 100, energyCost: 18, cooldown: 3.4, range: 11.0, damageMultiplier: 2.3, kind: 'projectile', description: 'Titã 5m: Arremessa armas e correntes gigantescas diretamente do Vazio.' },
      { name: 'Prisão do Abismo', unlockRank: 'EX', unlockLevel: 100, energyCost: 26, cooldown: 5.5, range: 10.5, damageMultiplier: 2.1, kind: 'area', description: 'Titã 5m: Conjura uma prisão dimensional reforçada de energia abissal.' },
      { name: 'Intangibilidade Titânica', unlockRank: 'EX', unlockLevel: 100, energyCost: 16, cooldown: 4.2, range: 10.0, damageMultiplier: 0.0, kind: 'shield', description: 'Titã 5m: O corpo de 5 metros atravessa golpes inimigos deslocando-se para o Vazio.' },
      { name: 'Rugido do Vazio', unlockRank: 'EX', unlockLevel: 100, energyCost: 24, cooldown: 5.0, range: 13.0, damageMultiplier: 2.2, kind: 'debuff', description: 'Titã 5m: Rugido monstruoso de mandíbula articulada que repele e abala toda a arena.' },
      { name: 'Colapso Dimensional', unlockRank: 'EX', unlockLevel: 100, energyCost: 42, cooldown: 8.5, range: 14.5, damageMultiplier: 3.15, kind: 'area', description: 'Titã 5m (Suprema): Vórtice de sucção e colapso espacial com preparação interrompível.' },
    ],
  },
  {
    id: 'controle_quatro_elementos',
    name: 'Controle dos Quatro Elementos',
    rarity: 'Mítico',
    archetype: 'area_control',
    environmentBonus: 'none',
    colorHex: '#ef4444',
    secondaryHex: '#0ea5e9',
    baseEnergyCost: 14,
    baseRange: 11.5,
    baseCooldown: 2.3,
    weakness: 'Alternar os quatro elementos sob pressão exige ritmo tático rigoroso e gestão inteligente de recargas.',
    combatBehavior: 'Analisa distância, velocidade do oponente e janelas de contra-ataque para encadear Fogo, Água, Terra e Ar em combos fluidos sem repetir golpes.',
    evolutionPotential: 'Nv.1 Domínio Inicial → Nv.5 Superataque Supremacia Elemental (25% fixo) → Nv.10 Precisão → Nv.20 Recarga → Nv.30 Alcance → Nv.40 Troca Elemental → Nv.50 Combos → Nv.70 Mestre da Natureza → Nv.85 Soberania dos Elementos → Nv.100 Domínio Elemental Absoluto.',
    isInitial30: true,
    techniques: [
      // FOGO (3 ataques)
      { name: 'Punho Incandescente', unlockRank: 'F', unlockLevel: 1, energyCost: 14, cooldown: 2.8, range: 4.4, damageMultiplier: 1.48, kind: 'melee', description: 'Fogo · Curto alcance: Envolve o punho em chamas intensas e desfere soco explosivo que causa queimadura e interrompe o ataque inimigo.' },
      { name: 'Dragão Carmesim', unlockRank: 'F', unlockLevel: 1, energyCost: 22, cooldown: 4.8, range: 13.5, damageMultiplier: 1.72, kind: 'projectile', description: 'Fogo · Longo alcance: Dispara um dragão de fogo em direção ao alvo que explode violentamente ao atingir.' },
      { name: 'Inferno Circular', unlockRank: 'F', unlockLevel: 1, energyCost: 20, cooldown: 4.4, range: 7.2, damageMultiplier: 1.58, kind: 'area', description: 'Fogo · Área: Expande um anel de fogo ao redor de VX, afastando e queimando oponentes próximos.' },
      // ÁGUA (3 ataques)
      { name: 'Lâmina Aquática', unlockRank: 'F', unlockLevel: 1, energyCost: 14, cooldown: 2.4, range: 11.0, damageMultiplier: 1.38, kind: 'projectile', description: 'Água · Médio alcance: Dispara uma lâmina pressurizada de água de altíssima velocidade.' },
      { name: 'Prisão Oceânica', unlockRank: 'F', unlockLevel: 1, energyCost: 20, cooldown: 5.4, range: 10.0, damageMultiplier: 1.25, kind: 'debuff', description: 'Água · Controle: Envolve o adversário em uma esfera de água imobilizando-o temporariamente (reduzido pela resistência do alvo).' },
      { name: 'Tsunami Imperial', unlockRank: 'F', unlockLevel: 1, energyCost: 26, cooldown: 6.2, range: 13.0, damageMultiplier: 1.85, kind: 'area', description: 'Água · Longo alcance/Área: Invoca uma grande onda de água que avança pela arena derrubando e arremessando o inimigo.' },
      // TERRA (3 ataques)
      { name: 'Punho Titânico', unlockRank: 'F', unlockLevel: 1, energyCost: 16, cooldown: 3.2, range: 4.5, damageMultiplier: 1.62, kind: 'melee', description: 'Terra · Curto alcance: Reveste o braço com rochas maciças para um golpe pesado com estilhaços e derrubada.' },
      { name: 'Espinhos Tectônicos', unlockRank: 'F', unlockLevel: 1, energyCost: 18, cooldown: 4.0, range: 11.5, damageMultiplier: 1.54, kind: 'projectile', description: 'Terra · Médio/Longo alcance: Golpeia o chão fazendo espinhos de pedra emergirem em linha progressiva e lançarem o inimigo para cima.' },
      { name: 'Fortaleza Sísmica', unlockRank: 'F', unlockLevel: 1, energyCost: 18, cooldown: 5.6, range: 8.5, damageMultiplier: 1.32, kind: 'shield', description: 'Terra · Defesa/Contra-ataque: Ergue uma parede de rocha que bloqueia dano e estilhaça fragmentos rochosos de volta contra o oponente.' },
      // AR (3 ataques)
      { name: 'Corte Celestial', unlockRank: 'F', unlockLevel: 1, energyCost: 15, cooldown: 2.6, range: 12.5, damageMultiplier: 1.44, kind: 'projectile', description: 'Ar · Médio/Longo alcance: Dispara lâminas de ar comprimido em altíssima velocidade.' },
      { name: 'Passo do Vendaval', unlockRank: 'F', unlockLevel: 1, energyCost: 14, cooldown: 2.9, range: 9.5, damageMultiplier: 1.4, kind: 'dash', description: 'Ar · Mobilidade/Esquiva: Impulsiona-se com correntes de vento para esquivar, cruzar a arena e golpear rapidamente.' },
      { name: 'Tornado Imperial', unlockRank: 'F', unlockLevel: 1, energyCost: 24, cooldown: 5.8, range: 10.5, damageMultiplier: 1.76, kind: 'area', description: 'Ar · Área: Cria um tornado que levanta, gira e arremessa o adversário com partículas de poeira e vento.' },
    ],
  },
];

// 170 distinct expandable catalog powers (no duplicate power concepts, total = 200 unique powers)
interface CompactPowerSeed {
  name: string;
  rarity: Rarity;
  archetype: PowerArchetype;
  env: PowerEnvironmentTag;
  color: string;
  weakness: string;
  tech1: string;
  tech2: string;
}

const EXPANDED_170_SEEDS: CompactPowerSeed[] = [
  // COMUM (56)
  { name: 'Visão Aguçada', rarity: 'Comum', archetype: 'mental_disrupt', env: 'light', color: '#94a3b8', weakness: 'Ofuscamento súbito quebra o foco.', tech1: 'Mira Cirúrgica', tech2: 'Leitura de Brecha' },
  { name: 'Equilíbrio Perfeito', rarity: 'Comum', archetype: 'stealth_mobility', env: 'none', color: '#cbd5e1', weakness: 'Baixo poder ofensivo direto.', tech1: 'Passo Inabalável', tech2: 'Contragiro Ágil' },
  { name: 'Salto Aprimorado', rarity: 'Comum', archetype: 'stealth_mobility', env: 'air', color: '#a3e635', weakness: 'Vulnerável no ar sem apoio.', tech1: 'Salto Meteoro', tech2: 'Queda de Calcanhar' },
  { name: 'Aderência Superficial', rarity: 'Comum', archetype: 'melee_enhance', env: 'stone', color: '#9ca3af', weakness: 'Superfícies oleosas ou congeladas.', tech1: 'Imobilização Aderente', tech2: 'Arrancada de Parede' },
  { name: 'Olfato Rastreador', rarity: 'Comum', archetype: 'mental_disrupt', env: 'air', color: '#d4d4d8', weakness: 'Cheiros químicos ou poeira densa.', tech1: 'Detecção de Feinte', tech2: 'Perseguição Instintiva' },
  { name: 'Fôlego Estendido', rarity: 'Comum', archetype: 'absorption_regen', env: 'air', color: '#7dd3fc', weakness: 'Não aumenta dano explosivo.', tech1: 'Ritmo Incansável', tech2: 'Sopro de Pressão' },
  { name: 'Amortecimento de Queda', rarity: 'Comum', archetype: 'defensive_shield', env: 'none', color: '#94a3b8', weakness: 'Fraco contra ataques contínuos.', tech1: 'Rolamento Zero', tech2: 'Rebote Defensivo' },
  { name: 'Manipulação de Fios', rarity: 'Comum', archetype: 'area_control', env: 'none', color: '#e2e8f0', weakness: 'Fios queimam com fogo intenso.', tech1: 'Laço Cortante', tech2: 'Teia Tática' },
  { name: 'Manipulação de Vidro', rarity: 'Comum', archetype: 'projectile', env: 'light', color: '#bae6fd', weakness: 'Fragmentos frágeis contra impactos pesados.', tech1: 'Estilhaço Preciso', tech2: 'Espelho Quebrado' },
  { name: 'Manipulação de Tinta', rarity: 'Comum', archetype: 'area_control', env: 'water', color: '#475569', weakness: 'Água em excesso dilui os construtos.', tech1: 'Rajada de Nanquim', tech2: 'Mancha Cegante' },
  { name: 'Manipulação de Cera', rarity: 'Comum', archetype: 'area_control', env: 'heat', color: '#fde68a', weakness: 'Derrete rapidamente sob calor extremo.', tech1: 'Selo Pegajoso', tech2: 'Moldagem de Escudo' },
  { name: 'Manipulação de Madeira', rarity: 'Comum', archetype: 'terrain_prop', env: 'plant', color: '#a16207', weakness: 'Alta vulnerabilidade a chamas.', tech1: 'Estaca de Carvalho', tech2: 'Paliçada Rápida' },
  { name: 'Manipulação de Areia', rarity: 'Comum', archetype: 'area_control', env: 'stone', color: '#d6a45b', weakness: 'Água torna a areia pesada e lenta.', tech1: 'Jato de Quartzo', tech2: 'Areia Movediça' },
  { name: 'Manipulação de Fumaça', rarity: 'Comum', archetype: 'stealth_mobility', env: 'heat', color: '#64748b', weakness: 'Ventos fortes dissipam a cortina.', tech1: 'Cortina Asfixiante', tech2: 'Passo Nebuloso' },
  { name: 'Manipulação de Tecidos', rarity: 'Comum', archetype: 'area_control', env: 'none', color: '#94a3b8', weakness: 'Lâminas afiadas rasgam as faixas.', tech1: 'Faixa Constritiva', tech2: 'Chicote Têxtil' },
  { name: 'Garras Retráteis', rarity: 'Comum', archetype: 'melee_enhance', env: 'none', color: '#cbd5e1', weakness: 'Alcance restrito ao corpo a corpo.', tech1: 'Corte Cruzado', tech2: 'Investida Feroz' },
  { name: 'Mordida Reforçada', rarity: 'Comum', archetype: 'melee_enhance', env: 'none', color: '#f87171', weakness: 'Exige proximidade extrema.', tech1: 'Presa de Aço', tech2: 'Quebra-Guarda' },
  { name: 'Secreção Adesiva', rarity: 'Comum', archetype: 'area_control', env: 'none', color: '#bef264', weakness: 'Solventes e gelo reduzem aderência.', tech1: 'Poça Adesiva', tech2: 'Disparo Viscoso' },
  { name: 'Secreção Lubrificante', rarity: 'Comum', archetype: 'stealth_mobility', env: 'water', color: '#67e8f9', weakness: 'Superfícies porosas absorvem o óleo.', tech1: 'Piso Escorregadio', tech2: 'Deslize Evasivo' },
  { name: 'Resistência Térmica', rarity: 'Comum', archetype: 'defensive_shield', env: 'heat', color: '#fb923c', weakness: 'Não protege contra impacto cinético.', tech1: 'Pele Temperada', tech2: 'Avanço Implacável' },
  { name: 'Reflexo Felino', rarity: 'Comum', archetype: 'stealth_mobility', env: 'none', color: '#fcd34d', weakness: 'Baixa resistência física.', tech1: 'Esquiva Instintiva', tech2: 'Contra-Golpe Ágil' },
  { name: 'Voz Amplificada', rarity: 'Comum', archetype: 'area_control', env: 'sound', color: '#f472b6', weakness: 'Cansaço vocal em lutas longas.', tech1: 'Grito de Choque', tech2: 'Comando Intimidador' },
  { name: 'Bioluminescência', rarity: 'Comum', archetype: 'mental_disrupt', env: 'light', color: '#fef08a', weakness: 'Efeito reduzido sob luz solar direta.', tech1: 'Pulso Ofuscante', tech2: 'Rastro Luminoso' },
  { name: 'Camuflagem Cromática', rarity: 'Comum', archetype: 'stealth_mobility', env: 'shadow', color: '#86efac', weakness: 'Movimentos bruscos revelam o contorno.', tech1: 'Mimetismo de Cenário', tech2: 'Ataque Sutil' },
  { name: 'Articulações Flexíveis', rarity: 'Comum', archetype: 'stealth_mobility', env: 'none', color: '#fda4af', weakness: 'Menor força bruta de impacto.', tech1: 'Escape de Agarrão', tech2: 'Chute em Ângulo Morto' },
  { name: 'Foco Meditativo', rarity: 'Comum', archetype: 'absorption_regen', env: 'none', color: '#93c5fd', weakness: 'Exige segundos sem ser interrompido.', tech1: 'Respiração Serena', tech2: 'Golpe Centrado' },
  { name: 'Arremesso Preciso', rarity: 'Comum', archetype: 'projectile', env: 'none', color: '#cbd5e1', weakness: 'Depende de objetos pequenos disponíveis.', tech1: 'Tiro de Ricochete', tech2: 'Rajada Tática' },
  { name: 'Manipulação de Sal', rarity: 'Comum', archetype: 'area_control', env: 'stone', color: '#f1f5f9', weakness: 'Dissolve rapidamente na água.', tech1: 'Cristalização Salina', tech2: 'Jato Desidratante' },
  { name: 'Manipulação de Argila', rarity: 'Comum', archetype: 'terrain_prop', env: 'stone', color: '#c2410c', weakness: 'Seca e racha sob calor extremo.', tech1: 'Moldar Barreira', tech2: 'Esfera de Barro' },
  { name: 'Manipulação de Cordas', rarity: 'Comum', archetype: 'area_control', env: 'none', color: '#d97706', weakness: 'Vulnerável a cortes rápidos.', tech1: 'Laço Imobilizador', tech2: 'Puxão Tático' },
  { name: 'Sopro Congelante Leve', rarity: 'Comum', archetype: 'area_control', env: 'cold', color: '#bae6fd', weakness: 'Alcance curto e dissipação rápida.', tech1: 'Névoa Gélida', tech2: 'Resfriar Armadura' },
  { name: 'Faísca Estática', rarity: 'Comum', archetype: 'projectile', env: 'metal', color: '#fde047', weakness: 'Baixo alcance sem condutores.', tech1: 'Toque Choque', tech2: 'Arco Curto' },
  { name: 'Pele Cortiçosa', rarity: 'Comum', archetype: 'defensive_shield', env: 'plant', color: '#84cc16', weakness: 'Inflamável contra pirocinese.', tech1: 'Casca Protetora', tech2: 'Bloqueio Firme' },
  { name: 'Impulso de Calcanhar', rarity: 'Comum', archetype: 'melee_enhance', env: 'none', color: '#f97316', weakness: 'Telegrafado em linha reta.', tech1: 'Chute Propulsor', tech2: 'Avanço Rápido' },
  { name: 'Memória Muscular Instantânea', rarity: 'Comum', archetype: 'mental_disrupt', env: 'none', color: '#a5b4fc', weakness: 'Não copia poderes sobrenaturais, apenas técnica.', tech1: 'Espelhar Postura', tech2: 'Resposta Técnica' },
  { name: 'Manipulação de Cinzas', rarity: 'Comum', archetype: 'area_control', env: 'heat', color: '#71717a', weakness: 'Água assenta as cinzas imediatamente.', tech1: 'Nuvem de Fuligem', tech2: 'Brasa Oculta' },
  { name: 'Manipulação de Espinhos', rarity: 'Comum', archetype: 'projectile', env: 'plant', color: '#4ade80', weakness: 'Armaduras pesadas bloqueiam agulhas.', tech1: 'Saraivada de Espinhos', tech2: 'Manto Pontiagudo' },
  { name: 'Controle de Tinta Metálica', rarity: 'Comum', archetype: 'terrain_prop', env: 'metal', color: '#64748b', weakness: 'Alto gasto para grandes volumes.', tech1: 'Glifo Condutor', tech2: 'Chicote Líquido' },
  { name: 'Senso Sísmico', rarity: 'Comum', archetype: 'mental_disrupt', env: 'stone', color: '#b45309', weakness: 'Inútil contra inimigos no ar.', tech1: 'Leitura do Solo', tech2: 'Antecipar Passo' },
  { name: 'Escamas Dérmicas', rarity: 'Comum', archetype: 'defensive_shield', env: 'water', color: '#2dd4bf', weakness: 'Juntas permanecem expostas.', tech1: 'Deflexão Escamosa', tech2: 'Golpe Áspero' },
  { name: 'Manipulação de Penas', rarity: 'Comum', archetype: 'projectile', env: 'air', color: '#f8fafc', weakness: 'Vulnerável ao fogo.', tech1: 'Dardo de Pena', tech2: 'Voo Planado' },
  { name: 'Manipulação de Sabão e Espuma', rarity: 'Comum', archetype: 'area_control', env: 'water', color: '#e0f2fe', weakness: 'Ar seco estoura bolhas rapidamente.', tech1: 'Bolha Amortecedora', tech2: 'Espuma Escorregadia' },
  { name: 'Peso de Chumbo Localizado', rarity: 'Comum', archetype: 'melee_enhance', env: 'none', color: '#78716c', weakness: 'Reduz agilidade durante o golpe.', tech1: 'Martelo de Punho', tech2: 'Âncora no Solo' },
  { name: 'Vigor Inabalável', rarity: 'Comum', archetype: 'absorption_regen', env: 'none', color: '#fb7185', weakness: 'Não cura ferimentos profundos rápido.', tech1: 'Segundo Fôlego', tech2: 'Resistir ao Nocaute' },
  { name: 'Manipulação de Carvão', rarity: 'Comum', archetype: 'projectile', env: 'heat', color: '#44403c', weakness: 'Depende de calor para inflamar.', tech1: 'Projétil Brasa', tech2: 'Pó Escurecedor' },
  { name: 'Controle de Gelo Seco', rarity: 'Comum', archetype: 'area_control', env: 'cold', color: '#cffafe', weakness: 'Sublima muito depressa.', tech1: 'Névoa Sublimada', tech2: 'Queimadura Fria' },
  { name: 'Vibração de Contato', rarity: 'Comum', archetype: 'melee_enhance', env: 'sound', color: '#c084fc', weakness: 'Só funciona em contato físico direto.', tech1: 'Palma Vibratória', tech2: 'Quebra-Postura' },
  { name: 'Manipulação de Resina', rarity: 'Comum', archetype: 'area_control', env: 'plant', color: '#f59e0b', weakness: 'Endurece devagar no frio.', tech1: 'Armadilha Âmbar', tech2: 'Escudo Viscoso' },
  { name: 'Fio de Prumo Cinético', rarity: 'Comum', archetype: 'stealth_mobility', env: 'none', color: '#94a3b8', weakness: 'Exige ponto de ancoragem.', tech1: 'Puxão Rápido', tech2: 'Balanço Aéreo' },
  { name: 'Passo Silencioso', rarity: 'Comum', archetype: 'stealth_mobility', env: 'shadow', color: '#64748b', weakness: 'Não oculta visualmente.', tech1: 'Aproximação Muda', tech2: 'Golpe Furtivo' },
  { name: 'Manipulação de Ferrugem', rarity: 'Comum', archetype: 'terrain_prop', env: 'metal', color: '#9a3412', weakness: 'Ineficaz em materiais não metálicos.', tech1: 'Corrosão Rápida', tech2: 'Nuvem Óxida' },
  { name: 'Controle de Cordas Vocais', rarity: 'Comum', archetype: 'mental_disrupt', env: 'sound', color: '#fda4af', weakness: 'Requer que o alvo escute.', tech1: 'Mimetismo Enganoso', tech2: 'Interrupção Vocal' },
  { name: 'Reflexo Óptico', rarity: 'Comum', archetype: 'defensive_shield', env: 'light', color: '#fef9c3', weakness: 'Falha na escuridão total.', tech1: 'Desvio de Feixe', tech2: 'Brilho Súbito' },
  { name: 'Endurecimento Ósseo', rarity: 'Comum', archetype: 'melee_enhance', env: 'none', color: '#e7e5e4', weakness: 'Fraturas demoram mais para recuperar.', tech1: 'Cotovelada Férrea', tech2: 'Bloqueio Ósseo' },
  { name: 'Manipulação de Sementes', rarity: 'Comum', archetype: 'projectile', env: 'plant', color: '#65a30d', weakness: 'Depende de munição botânica.', tech1: 'Disparo de Brotos', tech2: 'Armadilha Esporular' },
  { name: 'Calor Corporal Elevado', rarity: 'Comum', archetype: 'melee_enhance', env: 'heat', color: '#ef4444', weakness: 'Desidratação em lutas longas.', tech1: 'Agarrão Escaldante', tech2: 'Vapor Repulsivo' },

  // INCOMUM (40)
  { name: 'Manipulação de Vapor', rarity: 'Incomum', archetype: 'area_control', env: 'water', color: '#e2e8f0', weakness: 'Frio extremo condensa o vapor.', tech1: 'Jato Escaldante', tech2: 'Névoa Pressurizada' },
  { name: 'Manipulação de Lama', rarity: 'Incomum', archetype: 'area_control', env: 'water', color: '#78350f', weakness: 'Calor seco endurece o terreno.', tech1: 'Pântano Instantâneo', tech2: 'Onda Lamacenta' },
  { name: 'Manipulação de Ácido', rarity: 'Incomum', archetype: 'projectile', env: 'water', color: '#84cc16', weakness: 'Risco de corroer o próprio apoio.', tech1: 'Jato Corrosivo', tech2: 'Poça Ácida' },
  { name: 'Manipulação de Veneno', rarity: 'Incomum', archetype: 'area_control', env: 'plant', color: '#a855f7', weakness: 'Efeito gradual, fraco contra regeneração.', tech1: 'Nuvem Tóxica', tech2: 'Agulha Peçonhenta' },
  { name: 'Manipulação de Névoa', rarity: 'Incomum', archetype: 'stealth_mobility', env: 'water', color: '#cbd5e1', weakness: 'Ventos fortes limpam a névoa.', tech1: 'Velo Branco', tech2: 'Corte na Neblina' },
  { name: 'Manipulação de Cristal', rarity: 'Incomum', archetype: 'terrain_prop', env: 'stone', color: '#38bdf8', weakness: 'Ondas sonoras podem estilhaçar cristais.', tech1: 'Lança de Quartzo', tech2: 'Prisão Cristalina' },
  { name: 'Manipulação de Óleo', rarity: 'Incomum', archetype: 'area_control', env: 'heat', color: '#334155', weakness: 'Altamente inflamável contra pirocinese.', tech1: 'Maré Viscosa', tech2: 'Chicote Oleoso' },
  { name: 'Manipulação de Ferro', rarity: 'Incomum', archetype: 'terrain_prop', env: 'metal', color: '#64748b', weakness: 'Depende de metal disponível.', tech1: 'Espinhos de Ferro', tech2: 'Escudo Forjado' },
  { name: 'Manipulação de Fogo Fátuo', rarity: 'Incomum', archetype: 'projectile', env: 'shadow', color: '#34d399', weakness: 'Baixo impacto físico direto.', tech1: 'Orbe Perseguidor', tech2: 'Dança Espectral' },
  { name: 'Manipulação de Fungos', rarity: 'Incomum', archetype: 'area_control', env: 'plant', color: '#a3e635', weakness: 'Fogo destrói esporos instantaneamente.', tech1: 'Nuvem de Esporos', tech2: 'Rede Micelial' },
  { name: 'Manipulação de Insetos', rarity: 'Incomum', archetype: 'summon_clone', env: 'plant', color: '#65a30d', weakness: 'Fumaça e fogo dispersam o enxame.', tech1: 'Enxame Perturbador', tech2: 'Muralha Quitina' },
  { name: 'Manipulação de Ossos', rarity: 'Incomum', archetype: 'melee_enhance', env: 'none', color: '#f5f5f4', weakness: 'Consome cálcio e vigor físico.', tech1: 'Lâmina Óssea', tech2: 'Jaula Esquelética' },
  { name: 'Manipulação de Cabelos', rarity: 'Incomum', archetype: 'area_control', env: 'none', color: '#475569', weakness: 'Fogo e cortes rápidos.', tech1: 'Trança Constritiva', tech2: 'Escudo Fibroso' },
  { name: 'Manipulação de Fumaça Tóxica', rarity: 'Incomum', archetype: 'area_control', env: 'heat', color: '#6b7280', weakness: 'Vento forte anula a área.', tech1: 'Fumaça Sufocante', tech2: 'Sopro Cinzento' },
  { name: 'Ecolocalização Tática', rarity: 'Incomum', archetype: 'mental_disrupt', env: 'sound', color: '#38bdf8', weakness: 'Barulho extremo confunde o radar.', tech1: 'Pulso Sonar', tech2: 'Contra-Ataque Cego' },
  { name: 'Controle de Temperatura Local', rarity: 'Incomum', archetype: 'area_control', env: 'heat', color: '#f97316', weakness: 'Alteração gradual em áreas abertas.', tech1: 'Onda de Calor', tech2: 'Choque Térmico' },
  { name: 'Mimetismo Material', rarity: 'Incomum', archetype: 'defensive_shield', env: 'metal', color: '#94a3b8', weakness: 'Precisa tocar o material primeiro.', tech1: 'Pele de Aço', tech2: 'Impacto Mineral' },
  { name: 'Manipulação de Fios Metálicos', rarity: 'Incomum', archetype: 'area_control', env: 'metal', color: '#cbd5e1', weakness: 'Condutor de eletricidade.', tech1: 'Armadilha de Arame', tech2: 'Corte Tenso' },
  { name: 'Impulso Explosivo Curto', rarity: 'Incomum', archetype: 'melee_enhance', env: 'heat', color: '#fb923c', weakness: 'Recuo pode desequilibrar o usuário.', tech1: 'Detonação de Palma', tech2: 'Salto Propulsivo' },
  { name: 'Manipulação de Bolhas Pressurizadas', rarity: 'Incomum', archetype: 'projectile', env: 'water', color: '#7dd3fc', weakness: 'Objetos pontiagudos estouram cedo.', tech1: 'Esfera Implosiva', tech2: 'Domo Flutuante' },
  { name: 'Controle de Atrito', rarity: 'Incomum', archetype: 'stealth_mobility', env: 'none', color: '#fbbf24', weakness: 'Exige contato com a superfície.', tech1: 'Atrito Zero', tech2: 'Trava Absoluta' },
  { name: 'Manipulação de Pólvora', rarity: 'Incomum', archetype: 'projectile', env: 'heat', color: '#ef4444', weakness: 'Água inutiliza a pólvora.', tech1: 'Estalo Direcionado', tech2: 'Mina de Contato' },
  { name: 'Visão de Raio-X', rarity: 'Incomum', archetype: 'mental_disrupt', env: 'none', color: '#22d3ee', weakness: 'Chumbo e energia densa bloqueiam.', tech1: 'Análise Estrutural', tech2: 'Golpe no Ponto Fraco' },
  { name: 'Manipulação de Mercúrio', rarity: 'Incomum', archetype: 'terrain_prop', env: 'metal', color: '#cbd5e1', weakness: 'Frio extremo solidifica o metal.', tech1: 'Lâmina Líquida', tech2: 'Escudo Fluido' },
  { name: 'Controle de Feromônios', rarity: 'Incomum', archetype: 'mental_disrupt', env: 'air', color: '#f472b6', weakness: 'Vento dissipa os sinais químicos.', tech1: 'Névoa Hesitante', tech2: 'Provocação Química' },
  { name: 'Manipulação de Neve', rarity: 'Incomum', archetype: 'area_control', env: 'cold', color: '#f8fafc', weakness: 'Calor derrete rapidamente.', tech1: 'Avalanche Menor', tech2: 'Nevasca Cegante' },
  { name: 'Manipulação de Cordas Musicais', rarity: 'Incomum', archetype: 'projectile', env: 'sound', color: '#e879f9', weakness: 'Fios precisam de tensão estável.', tech1: 'Acorde Cortante', tech2: 'Vibração Paralisante' },
  { name: 'Manipulação de Cimento', rarity: 'Incomum', archetype: 'terrain_prop', env: 'stone', color: '#9ca3af', weakness: 'Lento em espaços sem concreto.', tech1: 'Bloco Aprisionador', tech2: 'Onda de Concreto' },
  { name: 'Controle de Sombras Projetadas', rarity: 'Incomum', archetype: 'area_control', env: 'shadow', color: '#4c1d95', weakness: 'Luz total anula as projeções.', tech1: 'Laço de Silhueta', tech2: 'Salto de Sombra' },
  { name: 'Manipulação de Molas Cinéticas', rarity: 'Incomum', archetype: 'stealth_mobility', env: 'metal', color: '#38bdf8', weakness: 'Trajetórias previsíveis após salto.', tech1: 'Salto Elástico', tech2: 'Ricochete Brutal' },
  { name: 'Controle de Ventosas', rarity: 'Incomum', archetype: 'melee_enhance', env: 'none', color: '#fb7185', weakness: 'Superfícies irregulares reduzem sucção.', tech1: 'Agarrão de Vácuo', tech2: 'Arrancada Súbita' },
  { name: 'Manipulação de Fitas Adesivas', rarity: 'Incomum', archetype: 'area_control', env: 'none', color: '#fde047', weakness: 'Água e pó reduzem cola.', tech1: 'Restrição Rápida', tech2: 'Puxão em Chicote' },
  { name: 'Manipulação de Gás Lacrimogêneo', rarity: 'Incomum', archetype: 'area_control', env: 'air', color: '#a3e635', weakness: 'Ventos podem voltar contra o usuário.', tech1: 'Cápsula Irritante', tech2: 'Cortina Química' },
  { name: 'Controle de Espelhos', rarity: 'Incomum', archetype: 'defensive_shield', env: 'light', color: '#e0f2fe', weakness: 'Impactos pesados quebram os painéis.', tech1: 'Reflexo Enganoso', tech2: 'Desvio Óptico' },
  { name: 'Manipulação de Moléculas de Açúcar', rarity: 'Incomum', archetype: 'terrain_prop', env: 'heat', color: '#f9a8d4', weakness: 'Água dissolve cristais rapidamente.', tech1: 'Caramelo Prisão', tech2: 'Estaca Cristalina' },
  { name: 'Manipulação de Granizo', rarity: 'Incomum', archetype: 'projectile', env: 'cold', color: '#bae6fd', weakness: 'Consome energia contínua.', tech1: 'Saraivada Gélida', tech2: 'Pedra de Gelo' },
  { name: 'Manipulação de Polímeros', rarity: 'Incomum', archetype: 'defensive_shield', env: 'none', color: '#60a5fa', weakness: 'Derrete em fogo intenso.', tech1: 'Rede Sintética', tech2: 'Placa Flexível' },
  { name: 'Manipulação de Carapaça', rarity: 'Incomum', archetype: 'defensive_shield', env: 'none', color: '#a16207', weakness: 'Peso adicional reduz agilidade.', tech1: 'Escudo Quitinoso', tech2: 'Investida Blindada' },
  { name: 'Manipulação de Fogo Azul', rarity: 'Incomum', archetype: 'projectile', env: 'heat', color: '#38bdf8', weakness: 'Gasto energético muito elevado.', tech1: 'Chama Precisa', tech2: 'Lança Térmica' },
  { name: 'Controle de Pulso Cardíaco', rarity: 'Incomum', archetype: 'absorption_regen', env: 'none', color: '#ef4444', weakness: 'Risco de exaustão após o pico.', tech1: 'Sobrecarga Adrenal', tech2: 'Calma Absoluta' },

  // RARO (26)
  { name: 'Telecinese', rarity: 'Raro', archetype: 'terrain_prop', env: 'none', color: '#818cf8', weakness: 'Foco dividido enfraquece a força.', tech1: 'Empurrão Telecinético', tech2: 'Arremesso de Detritos' },
  { name: 'Manipulação de Plasma', rarity: 'Raro', archetype: 'projectile', env: 'heat', color: '#f43f5e', weakness: 'Instabilidade energética alta.', tech1: 'Esfera de Plasma', tech2: 'Corte Ionizado' },
  { name: 'Manipulação de Magma', rarity: 'Raro', archetype: 'area_control', env: 'stone', color: '#ea580c', weakness: 'Água e gelo solidificam a lava.', tech1: 'Fissura Vulcânica', tech2: 'Projétil Magmático' },
  { name: 'Manipulação de Sangue', rarity: 'Raro', archetype: 'absorption_regen', env: 'none', color: '#dc2626', weakness: 'Risco de anemia ao abusar.', tech1: 'Lâmina Rubra', tech2: 'Coagulação Rápida' },
  { name: 'Manipulação de Metal Líquido', rarity: 'Raro', archetype: 'melee_enhance', env: 'metal', color: '#94a3b8', weakness: 'Frio extremo reduz fluidez.', tech1: 'Braço Forjado', tech2: 'Onda Metálica' },
  { name: 'Manipulação de Radiação Térmica', rarity: 'Raro', archetype: 'area_control', env: 'heat', color: '#fb923c', weakness: 'Pouco controle seletivo em espaços curtos.', tech1: 'Pulso Infravermelho', tech2: 'Zona Escaldante' },
  { name: 'Manipulação de Vácuo', rarity: 'Raro', archetype: 'area_control', env: 'air', color: '#6366f1', weakness: 'Alto esforço para manter selado.', tech1: 'Implosão de Ar', tech2: 'Corte sem Oxigênio' },
  { name: 'Manipulação de Cristais Sônicos', rarity: 'Raro', archetype: 'area_control', env: 'sound', color: '#e879f9', weakness: 'Impacto bruto destrói ressonadores.', tech1: 'Prisma Acústico', tech2: 'Ressonância em Cadeia' },
  { name: 'Manipulação de Portais Curtos', rarity: 'Raro', archetype: 'stealth_mobility', env: 'none', color: '#22d3ee', weakness: 'Distância restrita ao campo visual.', tech1: 'Fenda de Flanco', tech2: 'Desvio por Portal' },
  { name: 'Manipulação de Tamanho Corporal', rarity: 'Raro', archetype: 'melee_enhance', env: 'none', color: '#f59e0b', weakness: 'Maior tamanho vira alvo fácil.', tech1: 'Golpe Gigante', tech2: 'Esquiva Miniatura' },
  { name: 'Intangibilidade Parcial', rarity: 'Raro', archetype: 'stealth_mobility', env: 'none', color: '#a5b4fc', weakness: 'Não pode atacar enquanto intangível.', tech1: 'Fase Espectral', tech2: 'Emergência Súbita' },
  { name: 'Manipulação de Pressão Atmosférica', rarity: 'Raro', archetype: 'area_control', env: 'air', color: '#38bdf8', weakness: 'Consome energia rápido em área ampla.', tech1: 'Esmagamento Barométrico', tech2: 'Explosão de Pressão' },
  { name: 'Manipulação de Energia Cinética Projetada', rarity: 'Raro', archetype: 'projectile', env: 'none', color: '#facc15', weakness: 'Precisa carregar objetos antes.', tech1: 'Carga Explosiva', tech2: 'Estalo Cinético' },
  { name: 'Controle de Gelo Negro', rarity: 'Raro', archetype: 'area_control', env: 'cold', color: '#312e81', weakness: 'Luz intensa enfraquece a estrutura.', tech1: 'Agulha Abissal', tech2: 'Geada Sombria' },
  { name: 'Manipulação de Gravidade Pessoal', rarity: 'Raro', archetype: 'stealth_mobility', env: 'none', color: '#8b5cf6', weakness: 'Só afeta o próprio corpo.', tech1: 'Queda Lateral', tech2: 'Chute Invertido' },
  { name: 'Manipulação de Hologramas Sólidos', rarity: 'Raro', archetype: 'summon_clone', env: 'light', color: '#38bdf8', weakness: 'Quebra com ataques de alto impacto.', tech1: 'Construto Fotônico', tech2: 'Parede Holográfica' },
  { name: 'Manipulação de Relâmpago Negro', rarity: 'Raro', archetype: 'projectile', env: 'metal', color: '#7c3aed', weakness: 'Alto recuo energético.', tech1: 'Lança Sombria Voltaica', tech2: 'Sobrecarga Escura' },
  { name: 'Manipulação de Enxofre', rarity: 'Raro', archetype: 'area_control', env: 'heat', color: '#eab308', weakness: 'Fácil de detectar pelo odor.', tech1: 'Chuva Sulfúrica', tech2: 'Detonação Mineral' },
  { name: 'Manipulação de Espelhos Temporais', rarity: 'Raro', archetype: 'defensive_shield', env: 'light', color: '#fde047', weakness: 'Duração de décimos de segundo.', tech1: 'Eco Defensivo', tech2: 'Contra-Reflexo' },
  { name: 'Manipulação de Átomos de Carbono', rarity: 'Raro', archetype: 'terrain_prop', env: 'stone', color: '#52525b', weakness: 'Transformação exige concentração.', tech1: 'Lança de Grafeno', tech2: 'Muralha de Carbono' },
  { name: 'Manipulação de Sinais Elétricos Neurais', rarity: 'Raro', archetype: 'mental_disrupt', env: 'none', color: '#06b6d4', weakness: 'Alcance limitado a curta/média distância.', tech1: 'Curto-Circuito Motor', tech2: 'Acelerar Sinapses' },
  { name: 'Manipulação de Pólen Alucinógeno', rarity: 'Raro', archetype: 'mental_disrupt', env: 'plant', color: '#f472b6', weakness: 'Fogo e vento neutralizam rápido.', tech1: 'Brisa Confusa', tech2: 'Esporos Sonolentos' },
  { name: 'Manipulação de Ondas de Choque', rarity: 'Raro', archetype: 'area_control', env: 'sound', color: '#fb923c', weakness: 'Recuo exige base firme.', tech1: 'Palmada Sísmica', tech2: 'Anel Concussivo' },
  { name: 'Manipulação de Areia Metálica', rarity: 'Raro', archetype: 'terrain_prop', env: 'metal', color: '#64748b', weakness: 'Alta demanda mental para modelar.', tech1: 'Lanças de Limalha', tech2: 'Domo Ferruginoso' },
  { name: 'Manipulação de Fogo Solar', rarity: 'Raro', archetype: 'projectile', env: 'light', color: '#fbbf24', weakness: 'Enfraquece em locais totalmente escuros.', tech1: 'Dardo Heliocêntrico', tech2: 'Clarão Ardente' },
  { name: 'Manipulação de Ecos Físicos', rarity: 'Raro', archetype: 'melee_enhance', env: 'none', color: '#818cf8', weakness: 'Ecos desaparecem se o usuário for atingido.', tech1: 'Golpe Duplo Retardado', tech2: 'Passo Fantasma' },

  // SUPER-RARO (18)
  { name: 'Manipulação Molecular', rarity: 'Super-raro', archetype: 'terrain_prop', env: 'none', color: '#2dd4bf', weakness: 'Exige toque ou proximidade inicial.', tech1: 'Desestabilizar Alvo', tech2: 'Reestruturar Barreira' },
  { name: 'Absorção Energética', rarity: 'Super-raro', archetype: 'absorption_regen', env: 'none', color: '#38bdf8', weakness: 'Vulnerável a ataques físicos puros sem energia.', tech1: 'Dreno de Campo', tech2: 'Descarga Reversa' },
  { name: 'Manipulação de Radiação', rarity: 'Super-raro', archetype: 'area_control', env: 'heat', color: '#84cc16', weakness: 'Causa fadiga intensa no usuário.', tech1: 'Pulso Gama', tech2: 'Zona Ionizante' },
  { name: 'Mimetismo de Poderes', rarity: 'Super-raro', archetype: 'mental_disrupt', env: 'none', color: '#f472b6', weakness: 'Versão copiada começa com domínio menor.', tech1: 'Espelhar Despertar', tech2: 'Contra-Técnica' },
  { name: 'Manipulação de Energia Espiritual', rarity: 'Super-raro', archetype: 'projectile', env: 'none', color: '#60a5fa', weakness: 'Emoções instáveis quebram o fluxo.', tech1: 'Lança Astral', tech2: 'Escudo Etéreo' },
  { name: 'Manipulação de Dimensão de Bolso', rarity: 'Super-raro', archetype: 'stealth_mobility', env: 'none', color: '#7c3aed', weakness: 'Tempo limitado dentro da fenda.', tech1: 'Armazenar Projétil', tech2: 'Emboscada Dimensional' },
  { name: 'Manipulação de Frequências Eletromagnéticas', rarity: 'Super-raro', archetype: 'area_control', env: 'metal', color: '#06b6d4', weakness: 'Alto gasto para cobrir área ampla.', tech1: 'Pulso PEM', tech2: 'Feixe Micro-ondas' },
  { name: 'Manipulação de Estado Físico', rarity: 'Super-raro', archetype: 'terrain_prop', env: 'water', color: '#38bdf8', weakness: 'Mudanças lentas em sólidos muito densos.', tech1: 'Liquefazer Piso', tech2: 'Solidificar Ar' },
  { name: 'Manipulação de Aura Combustiva', rarity: 'Super-raro', archetype: 'melee_enhance', env: 'heat', color: '#f97316', weakness: 'Superaquecimento corporal.', tech1: 'Punho Incinerador', tech2: 'Explosão de Aura' },
  { name: 'Manipulação de Vetores de Movimento', rarity: 'Super-raro', archetype: 'defensive_shield', env: 'none', color: '#f8fafc', weakness: 'Exige cálculo preciso no impacto.', tech1: 'Inverter Trajetória', tech2: 'Acelerar Vetor' },
  { name: 'Manipulação de Campos Biológicos', rarity: 'Super-raro', archetype: 'absorption_regen', env: 'none', color: '#34d399', weakness: 'Alcance curto e gasto contínuo.', tech1: 'Vigor Celular', tech2: 'Fadiga Induzida' },
  { name: 'Manipulação de Memória Curta', rarity: 'Super-raro', archetype: 'mental_disrupt', env: 'none', color: '#c084fc', weakness: 'Mentes disciplinadas resistem.', tech1: 'Lapso de 2 Segundos', tech2: 'Quebra de Ritmo' },
  { name: 'Manipulação de Fogo Sombrio', rarity: 'Super-raro', archetype: 'projectile', env: 'shadow', color: '#581c87', weakness: 'Luz intensa enfraquece as chamas.', tech1: 'Chama Umbral', tech2: 'Vórtice Obscuro' },
  { name: 'Manipulação de Gelo Eletrizado', rarity: 'Super-raro', archetype: 'area_control', env: 'cold', color: '#22d3ee', weakness: 'Instabilidade entre os dois elementos.', tech1: 'Cristal Voltaico', tech2: 'Tempestade Criogênica' },
  { name: 'Manipulação de Armas Etéreas', rarity: 'Super-raro', archetype: 'melee_enhance', env: 'none', color: '#fbbf24', weakness: 'Construtos quebram ao perder foco.', tech1: 'Lança de Energia', tech2: 'Chuva de Espadas' },
  { name: 'Manipulação de Emoções em Combate', rarity: 'Super-raro', archetype: 'mental_disrupt', env: 'none', color: '#fb7185', weakness: 'Ineficaz contra autocontrole extremo.', tech1: 'Onda de Temor', tech2: 'Fúria Cega' },
  { name: 'Manipulação de Reflexos Cinéticos', rarity: 'Super-raro', archetype: 'defensive_shield', env: 'none', color: '#f59e0b', weakness: 'Não reflete ataques indiretos.', tech1: 'Espelho de Impacto', tech2: 'Retorno Amplificado' },
  { name: 'Manipulação de Mercúrio Magnético', rarity: 'Super-raro', archetype: 'terrain_prop', env: 'metal', color: '#94a3b8', weakness: 'Requer constante controle magnético.', tech1: 'Turbulência Prateada', tech2: 'Estacas Fluidas' },

  // ÉPICO (12)
  { name: 'Manipulação Espacial', rarity: 'Épico', archetype: 'area_control', env: 'none', color: '#6366f1', weakness: 'Distorções amplas drenam energia rapidamente.', tech1: 'Corte Espacial', tech2: 'Compressão de Distância' },
  { name: 'Manipulação de Antimatéria Microscópica', rarity: 'Épico', archetype: 'projectile', env: 'none', color: '#f43f5e', weakness: 'Controle delicadíssimo e alto custo.', tech1: 'Centelha Aniquiladora', tech2: 'Pulso Reverso' },
  { name: 'Manipulação Climática', rarity: 'Épico', archetype: 'area_control', env: 'air', color: '#38bdf8', weakness: 'Leva segundos para formar frentes.', tech1: 'Raio Localizado', tech2: 'Vendaval Torrencial' },
  { name: 'Manipulação de Energia Negra', rarity: 'Épico', archetype: 'projectile', env: 'shadow', color: '#4c1d95', weakness: 'Reage mal à luz concentrada.', tech1: 'Esfera Abissal', tech2: 'Dreno Sombrio' },
  { name: 'Manipulação de Almas Projetadas', rarity: 'Épico', archetype: 'summon_clone', env: 'none', color: '#a855f7', weakness: 'Dano na projeção reflete cansaço mental.', tech1: 'Guardião Astral', tech2: 'Toque Espiritual' },
  { name: 'Manipulação de Inércia', rarity: 'Épico', archetype: 'defensive_shield', env: 'none', color: '#22d3ee', weakness: 'Exige timing preciso.', tech1: 'Parada Absoluta', tech2: 'Disparo Inercial' },
  { name: 'Manipulação de Fusão Elemental', rarity: 'Épico', archetype: 'projectile', env: 'heat', color: '#fb923c', weakness: 'Alto desgaste ao combinar elementos.', tech1: 'Rajada Termoelétrica', tech2: 'Explosão Composta' },
  { name: 'Manipulação de Selos Rúnicos', rarity: 'Épico', archetype: 'area_control', env: 'none', color: '#fbbf24', weakness: 'Precisa posicionar selos no chão.', tech1: 'Selo Explosivo', tech2: 'Círculo de Contenção' },
  { name: 'Manipulação de Percepção Sensorial', rarity: 'Épico', archetype: 'mental_disrupt', env: 'none', color: '#e879f9', weakness: 'Não causa dano físico direto.', tech1: 'Inverter Sentidos', tech2: 'Silêncio Sensorial' },
  { name: 'Manipulação de Metal Celestial', rarity: 'Épico', archetype: 'melee_enhance', env: 'metal', color: '#fde047', weakness: 'Gasto pesado ao forjar formas grandes.', tech1: 'Espada Aural', tech2: 'Muralha Dourada' },
  { name: 'Manipulação de Ondas Gravitacionais', rarity: 'Épico', archetype: 'area_control', env: 'none', color: '#818cf8', weakness: 'Pulso tem tempo de recarga longo.', tech1: 'Maré Gravitacional', tech2: 'Repulsão Orbital' },
  { name: 'Manipulação de Metamorfose Avançada', rarity: 'Épico', archetype: 'melee_enhance', env: 'none', color: '#10b981', weakness: 'Transformações consomem vigor constante.', tech1: 'Braço Bestial', tech2: 'Forma Predatória' },

  // LENDÁRIO (8)
  { name: 'Manipulação Atômica', rarity: 'Lendário', archetype: 'area_control', env: 'none', color: '#2dd4bf', weakness: 'Concentração extrema; erro dissipa a energia.', tech1: 'Cisão Localizada', tech2: 'Reorganização Atômica' },
  { name: 'Manipulação de Entropia', rarity: 'Lendário', archetype: 'mental_disrupt', env: 'none', color: '#f43f5e', weakness: 'Efeito demora para acumular em alvos resistentes.', tech1: 'Decaimento Acelerado', tech2: 'Colapso Estrutural' },
  { name: 'Manipulação Estelar', rarity: 'Lendário', archetype: 'projectile', env: 'light', color: '#fbbf24', weakness: 'Sobrecarga térmica e alto custo.', tech1: 'Chama Estelar', tech2: 'Fulgor Cósmico' },
  { name: 'Manipulação de Dimensões Paralelas', rarity: 'Lendário', archetype: 'stealth_mobility', env: 'none', color: '#8b5cf6', weakness: 'Desorientação espacial se usado em sequência.', tech1: 'Desvio de Plano', tech2: 'Convergência Dimensional' },
  { name: 'Anulação de Poderes', rarity: 'Lendário', archetype: 'mental_disrupt', env: 'none', color: '#e2e8f0', weakness: 'Exige proximidade e não anula força física treinada.', tech1: 'Pulso Supressor', tech2: 'Campo de Silêncio' },
  { name: 'Manipulação de Fótons Coerentes', rarity: 'Lendário', archetype: 'projectile', env: 'light', color: '#fef08a', weakness: 'Consome energia rapidamente em disparos contínuos.', tech1: 'Lança Fotônica', tech2: 'Domo de Luz' },
  { name: 'Manipulação de Energia Quântica', rarity: 'Lendário', archetype: 'time_prob', env: 'none', color: '#06b6d4', weakness: 'Resultados oscilam se o foco cair.', tech1: 'Salto Quântico', tech2: 'Superposição Tática' },
  { name: 'Manipulação de Ressonância Vital', rarity: 'Lendário', archetype: 'absorption_regen', env: 'none', color: '#34d399', weakness: 'Requer leitura prolongada do oponente.', tech1: 'Harmonia Vital', tech2: 'Ruptura de Fluxo' },

  // MÍTICO (5)
  { name: 'Manipulação de Causalidade Local', rarity: 'Mítico', archetype: 'time_prob', env: 'none', color: '#fb7185', weakness: 'Custo extremo; só altera eventos pequenos no início.', tech1: 'Reverter Efeito', tech2: 'Causa Forçada' },
  { name: 'Manipulação de Vazio', rarity: 'Mítico', archetype: 'area_control', env: 'shadow', color: '#312e81', weakness: 'Drena vigor mental a cada segundo ativo.', tech1: 'Fenda do Nada', tech2: 'Apagar Projétil' },
  { name: 'Manipulação de Leis Físicas Locais', rarity: 'Mítico', archetype: 'area_control', env: 'none', color: '#fbbf24', weakness: 'Raio de atuação reduzido nos ranks iniciais.', tech1: 'Inverter Constante', tech2: 'Domínio Alterado' },
  { name: 'Manipulação de Consciência Coletiva', rarity: 'Mítico', archetype: 'mental_disrupt', env: 'none', color: '#c084fc', weakness: 'Sobrecarga sensorial em combate intenso.', tech1: 'Eco de Mil Mentes', tech2: 'Pulso Psíquico Supremo' },
  { name: 'Manipulação de Criação de Matéria', rarity: 'Mítico', archetype: 'terrain_prop', env: 'none', color: '#2dd4bf', weakness: 'Exige conhecimento exato da estrutura criada.', tech1: 'Forja Instantânea', tech2: 'Bastião Criado' },

  // DIVINO (3)
  { name: 'Manipulação de Destino', rarity: 'Divino', archetype: 'time_prob', env: 'none', color: '#fde047', weakness: 'Só consegue inclinar micro-eventos nos ranks iniciais.', tech1: 'Linha Favorável', tech2: 'Desvio do Inevitável' },
  { name: 'Manipulação de Espaço-Tempo', rarity: 'Divino', archetype: 'time_prob', env: 'none', color: '#38bdf8', weakness: 'Consumo energético descomunal e recarga longa.', tech1: 'Dobra Cronoespacial', tech2: 'Pulso Relativístico' },
  { name: 'Manipulação de Energia Primordial', rarity: 'Divino', archetype: 'projectile', env: 'none', color: '#fef08a', weakness: 'Difícil de moldar com precisão sem domínio elevado.', tech1: 'Raio Gênese', tech2: 'Égide Primordial' },

  // TRANSCENDENTAL (1)
  { name: 'Manipulação de Conceitos', rarity: 'Transcendental', archetype: 'mental_disrupt', env: 'none', color: '#2dd4bf', weakness: 'Nos ranks iniciais afeta apenas conceitos triviais por frações de segundo.', tech1: 'Alterar Propriedade', tech2: 'Selo Conceitual' },

  // ABSOLUTO (1)
  { name: 'Manipulação da Realidade', rarity: 'Absoluto', archetype: 'time_prob', env: 'none', color: '#f8fafc', weakness: 'Exige compreensão absoluta e drena quase toda a energia em um único uso inicial.', tech1: 'Micro-Reescrita', tech2: 'Colapso Axiomático' },
];

function buildExpandedPower(seed: CompactPowerSeed, index: number): PowerDefinition {
  const slug =
    'p_' +
    seed.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') +
    '_' +
    (index + 31);

  const isMelee = seed.archetype === 'melee_enhance';
  const isRange = seed.archetype === 'projectile' || seed.archetype === 'area_control' || seed.archetype === 'mental_disrupt';
  const baseRange = isMelee ? 3.5 : isRange ? 9.0 : 6.0;
  const baseEnergyCost = seed.rarity === 'Absoluto' || seed.rarity === 'Transcendental' || seed.rarity === 'Divino' ? 25 : 16;
  const baseCooldown = seed.rarity === 'Divino' || seed.rarity === 'Absoluto' ? 3.8 : 2.5;

  const t1Kind: PowerTechnique['kind'] =
    seed.archetype === 'projectile'
      ? 'projectile'
      : seed.archetype === 'melee_enhance'
      ? 'melee'
      : seed.archetype === 'area_control' || seed.archetype === 'terrain_prop'
      ? 'area'
      : seed.archetype === 'defensive_shield'
      ? 'shield'
      : seed.archetype === 'stealth_mobility'
      ? 'dash'
      : seed.archetype === 'summon_clone'
      ? 'clone'
      : seed.archetype === 'absorption_regen'
      ? 'heal'
      : 'debuff';

  const t2Kind: PowerTechnique['kind'] =
    t1Kind === 'shield' || t1Kind === 'heal' ? 'melee' : t1Kind === 'projectile' ? 'area' : 'projectile';

  return {
    id: slug,
    name: seed.name,
    rarity: seed.rarity,
    archetype: seed.archetype,
    environmentBonus: seed.env,
    colorHex: seed.color,
    secondaryHex: '#94a3b8',
    baseEnergyCost,
    baseRange,
    baseCooldown,
    weakness: seed.weakness,
    combatBehavior: `Aplica ${seed.name} de forma adaptativa conforme a personalidade e o domínio tático do aluno.`,
    evolutionPotential: `Evolui de aplicações rudimentares no rank F até o domínio absoluto de ${seed.name} no rank EX.`,
    techniques: [
      {
        name: seed.tech1,
        unlockRank: 'F',
        energyCost: baseEnergyCost,
        cooldown: baseCooldown,
        range: baseRange,
        damageMultiplier: t1Kind === 'heal' ? 0 : 1.2,
        kind: t1Kind,
        description: `Técnica fundamental de ${seed.name}.`,
      },
      {
        name: seed.tech2,
        unlockRank: 'F',
        energyCost: Math.round(baseEnergyCost * 1.15),
        cooldown: +(baseCooldown + 0.6).toFixed(1),
        range: Math.max(3.5, baseRange - 1.0),
        damageMultiplier: 1.3,
        kind: t2Kind,
        description: `Aplicação secundária de ${seed.name} para controle de combate.`,
      },
      {
        name: `Domínio: ${seed.name}`,
        unlockRank: 'C',
        energyCost: Math.round(baseEnergyCost * 1.6),
        cooldown: +(baseCooldown + 2.4).toFixed(1),
        range: baseRange + 1.5,
        damageMultiplier: 1.75,
        kind: 'area',
        description: `Manifestação intermediária de alto impacto de ${seed.name}.`,
      },
      {
        name: `Ascensão: ${seed.name}`,
        unlockRank: 'S',
        energyCost: Math.round(baseEnergyCost * 2.2),
        cooldown: +(baseCooldown + 5.2).toFixed(1),
        range: baseRange + 2.5,
        damageMultiplier: 2.35,
        kind: 'area',
        description: `Estágio avançado de transcendência de ${seed.name}.`,
      },
    ],
  };
}

export const POWERS_CATALOG: PowerDefinition[] = [
  ...INITIAL_30_POWERS,
  ...EXPANDED_170_SEEDS.map((s, idx) => buildExpandedPower(s, idx)),
];

export const POWER_BY_ID: Record<string, PowerDefinition> = Object.fromEntries(
  POWERS_CATALOG.map((p) => [p.id, p]),
);

export const MARTIAL_MOVES_LADDER = [
  {
    id: 'jab_cross',
    name: 'Soco Direto',
    unlockLevel: 1,
    damageMultiplier: 1.0,
    knockback: 4.0,
    staminaCost: 7,
    clip: 'punch' as const,
    description: 'Golpe rápido de curta distância.',
  },
  {
    id: 'front_kick',
    name: 'Chute Frontal',
    unlockLevel: 1,
    damageMultiplier: 1.08,
    knockback: 4.8,
    staminaCost: 9,
    clip: 'kick' as const,
    description: 'Chute reto para manter pressão.',
  },
  {
    id: 'grapple',
    name: 'Agarrão',
    unlockLevel: 1,
    damageMultiplier: 1.24,
    knockback: 6.5,
    staminaCost: 12,
    clip: 'grab' as const,
    description: 'Captura e arremesso corporal.',
  },
  {
    id: 'combo_duplo',
    name: 'Combo Duplo',
    unlockLevel: 2,
    damageMultiplier: 1.26,
    knockback: 5.0,
    staminaCost: 11,
    clip: 'punch' as const,
    description: 'Sequência veloz de dois socos encadeados.',
  },
  {
    id: 'chute_giratorio',
    name: 'Chute Giratório',
    unlockLevel: 3,
    damageMultiplier: 1.38,
    knockback: 7.4,
    staminaCost: 13,
    clip: 'kick' as const,
    description: 'Rotação explosiva com alto recuo no impacto.',
  },
  {
    id: 'quebra_guarda',
    name: 'Quebra-Guarda',
    unlockLevel: 5,
    damageMultiplier: 1.54,
    knockback: 8.6,
    staminaCost: 16,
    clip: 'heavy' as const,
    description: 'Golpe esmagador que rompe defesas fechadas.',
  },
  {
    id: 'golpe_aereo',
    name: 'Golpe Aéreo',
    unlockLevel: 7,
    damageMultiplier: 1.66,
    knockback: 9.2,
    staminaCost: 18,
    clip: 'jump' as const,
    description: 'Salto ofensivo descendente de alto impacto.',
  },
  {
    id: 'sequencia_relampago',
    name: 'Sequência Relâmpago',
    unlockLevel: 10,
    damageMultiplier: 1.88,
    knockback: 10.2,
    staminaCost: 22,
    clip: 'heavy' as const,
    description: 'Assalto devastador de maestria marcial.',
  },
];

export function getUnlockedMartialMoves(level: number) {
  return MARTIAL_MOVES_LADDER.filter((m) => m.unlockLevel <= level);
}

/**
 * Maps technique rank requirements to accessible Level thresholds so winning fights
 * reliably unlocks advanced power techniques!
 */
export function getTechniqueUnlockLevel(tech: PowerTechnique): number {
  if (typeof tech.unlockLevel === 'number') return tech.unlockLevel;
  switch (tech.unlockRank) {
    case 'F':
      return 1;
    case 'E':
      return 2;
    case 'D':
      return 3;
    case 'C':
      return 4;
    case 'B':
      return 6;
    case 'A':
      return 8;
    case 'S':
      return 10;
    case 'SS':
      return 13;
    case 'SSS':
      return 16;
    case 'EX':
      return 12;
  }
}

export function getPowerById(id: string): PowerDefinition {
  return POWER_BY_ID[id] || INITIAL_30_POWERS[0];
}

export function getUnlockedTechniques(
  power: PowerDefinition,
  rank: RankLetter,
  level = 1,
): PowerTechnique[] {
  // Maike (Domínio Dimensional): STRICT level-only progression — ZERO powers before Level 10, Possessão Suprema strictly at Lv.100!
  if (power.id === 'dominio_dimensional') {
    return power.techniques.filter((t) => level >= (t.unlockLevel ?? 10));
  }
  const rankIdx = getRankIndex(rank);
  const unlocked = power.techniques.filter((t) => {
    const reqLevel = getTechniqueUnlockLevel(t);
    if (power.id === 'vinculo_kaiju' && typeof t.unlockLevel === 'number' && t.unlockLevel > 1) {
      return level >= t.unlockLevel;
    }
    if (typeof t.unlockLevel === 'number' && t.unlockLevel >= 20) {
      return level >= t.unlockLevel;
    }
    return getRankIndex(t.unlockRank) <= rankIdx || level >= reqLevel;
  });
  return unlocked.length > 0 ? unlocked : [power.techniques[0]];
}

/**
 * Rolls a random power using the exact rarity probability distribution (Section 6).
 * Note: Rarity determines wake-up scarcity, NOT combat strength bonus.
 */
export function rollRandomPower(onlyInitial30 = false): PowerDefinition {
  const pool = onlyInitial30 ? INITIAL_30_POWERS : POWERS_CATALOG;
  const roll = Math.random() * 100;
  let cumulative = 0;
  let chosenRarity: Rarity = 'Comum';
  for (const entry of RARITY_TABLE) {
    cumulative += entry.probability;
    if (roll <= cumulative) {
      chosenRarity = entry.rarity;
      break;
    }
  }
  const byRarity = pool.filter((p) => p.rarity === chosenRarity);
  if (byRarity.length > 0) {
    return byRarity[Math.floor(Math.random() * byRarity.length)];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
