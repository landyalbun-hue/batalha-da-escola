import type { ArenaId, Rarity } from '../types/game';
import type { VnExpression } from '../story/storyTypes';

export type PrimordialDemonId =
  | 'gorath'
  | 'ignar'
  | 'zephyros'
  | 'thalass'
  | 'raikron'
  | 'sylvar'
  | 'nexus';

export const PRIMORDIAL_DEMON_IDS: readonly PrimordialDemonId[] = [
  'gorath',
  'ignar',
  'zephyros',
  'thalass',
  'raikron',
  'sylvar',
  'nexus',
] as const;

export const SIX_DEMON_IDS: readonly Exclude<PrimordialDemonId, 'nexus'>[] = [
  'gorath',
  'ignar',
  'zephyros',
  'thalass',
  'raikron',
  'sylvar',
] as const;

export function isPrimordialDemonId(id: string | undefined | null): id is PrimordialDemonId {
  return (
    id === 'gorath' ||
    id === 'ignar' ||
    id === 'zephyros' ||
    id === 'thalass' ||
    id === 'raikron' ||
    id === 'sylvar' ||
    id === 'nexus'
  );
}

export interface PrimordialDemonMeta {
  id: PrimordialDemonId;
  number: number;
  name: string;
  title: string;
  elementLabel: string;
  elementKey: 'earth' | 'fire' | 'air' | 'water' | 'lightning' | 'plant' | 'convergence';
  heightMeters: number;
  weightKg: number;
  rarity: Rarity;
  threatClass: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  u1Title: string;
  u1DamageRatio: number; // exact Max HP ratio (e.g. 0.40)
  u1StageName: string;
  u2Title: string;
  u2DamageRatio: number; // exact Max HP ratio (e.g. 0.50)
  u2StageName: string;
  u2Quote: string;
  preferredArena: ArenaId;
  powerId: string;
  combatStyleSummary: string;
  originSummary: string;
  weaknessSummary: string;
}

export const PRIMORDIAL_DEMONS_META: Record<PrimordialDemonId, PrimordialDemonMeta> = {
  gorath: {
    id: 'gorath',
    number: 42,
    name: 'Gorath',
    title: 'Demônio da Terra',
    elementLabel: 'Terra',
    elementKey: 'earth',
    heightMeters: 3.2,
    weightKg: 580,
    rarity: 'Lendário',
    threatClass: 'Ameaça Elemental Classe S+',
    primaryHex: '#6b5344',
    secondaryHex: '#2c2420',
    accentHex: '#f59e0b',
    u1Title: 'Colapso Continental',
    u1DamageRatio: 0.4,
    u1StageName: 'Cordilheira do Fim',
    u2Title: 'Punho do Núcleo Terrestre',
    u2DamageRatio: 0.5,
    u2StageName: 'Cratera do Núcleo Primordial',
    u2Quote: 'Conheça o verdadeiro peso da terra.',
    preferredArena: 'subterranean_ruins',
    powerId: 'nucleo_terra_primordial',
    combatStyleSummary: 'Colosso territorial e implacável: absorve pressão com Armadura Mineral, esmaga o solo com terremotos e aprisiona rivais em rocha sólida.',
    originSummary: 'Forjado por Malakor a partir de um núcleo telúrico artificial implantado em placas litosféricas comprimidas. Possui peso corporal de 580 kg e carapaça geológica viva.',
    weaknessSummary: 'Velocidade de deslocamento reduzida; ataques em alta mobilidade aérea exigem controle de área para neutralização.',
  },
  ignar: {
    id: 'ignar',
    number: 43,
    name: 'Ignar',
    title: 'Demônio do Fogo',
    elementLabel: 'Fogo',
    elementKey: 'fire',
    heightMeters: 2.8,
    weightKg: 210,
    rarity: 'Lendário',
    threatClass: 'Ameaça Elemental Classe S+',
    primaryHex: '#ff4500',
    secondaryHex: '#191416',
    accentHex: '#ffb703',
    u1Title: 'Dragão do Inferno Primordial',
    u1DamageRatio: 0.4,
    u1StageName: 'Reino dos Vulcões',
    u2Title: 'Sol da Extinção',
    u2DamageRatio: 0.5,
    u2StageName: 'Deserto do Sol Negro',
    u2Quote: 'Até o sol pode ser uma arma.',
    preferredArena: 'vulcao_ilha',
    powerId: 'nucleo_fogo_primordial',
    combatStyleSummary: 'Agressivo, arrogante e avassalador: mantém pressão constante com lâminas flamejantes, investidas de magma e explosões vulcânicas contínuas.',
    originSummary: 'Criado por Malakor por meio de um núcleo piroclástico de pressão mantélica. Seu corpo de obsidiana rachada pulsa com magma vivo e irradia calor capaz de fundir areia em vidro.',
    weaknessSummary: 'Impulsividade ofensiva abre brechas de contra-ataque após rajadas de alto gasto térmico.',
  },
  zephyros: {
    id: 'zephyros',
    number: 44,
    name: 'Zephyros',
    title: 'Demônio do Ar',
    elementLabel: 'Ar',
    elementKey: 'air',
    heightMeters: 2.65,
    weightKg: 95,
    rarity: 'Lendário',
    threatClass: 'Ameaça Elemental Classe S+',
    primaryHex: '#7dd3fc',
    secondaryHex: '#334155',
    accentHex: '#e0f2fe',
    u1Title: 'Prisão dos Mil Tornados',
    u1DamageRatio: 0.35,
    u1StageName: 'Planície das Tempestades Eternas',
    u2Title: 'Julgamento Atmosférico',
    u2DamageRatio: 0.45,
    u2StageName: 'Santuário Acima das Nuvens',
    u2Quote: 'O próprio céu irá esmagá-lo.',
    preferredArena: 'rooftop_academy',
    powerId: 'nucleo_ar_primordial',
    combatStyleSummary: 'Ultrarrápido, provocador e imprevisível: domina o espaço aéreo, aplica cortes de vácuo à distância e esquiva de investidas com velocidade supersônica.',
    originSummary: 'Manifestação atmosférica artificial concebida por Malakor através de um núcleo barométrico de alta compressão. Com 95 kg de musculatura aerodinâmica, flutua envolto em correntes cortantes.',
    weaknessSummary: 'Menor resistência física direta entre os seis; depende de controle de distância e barreiras de pressão.',
  },
  thalass: {
    id: 'thalass',
    number: 45,
    name: 'Thalass',
    title: 'Demônio da Água',
    elementLabel: 'Água',
    elementKey: 'water',
    heightMeters: 2.95,
    weightKg: 280,
    rarity: 'Lendário',
    threatClass: 'Ameaça Elemental Classe S+',
    primaryHex: '#0284c7',
    secondaryHex: '#082f49',
    accentHex: '#38bdf8',
    u1Title: 'Leviatã Abissal',
    u1DamageRatio: 0.4,
    u1StageName: 'Oceano das Profundezas',
    u2Title: 'Pressão das Profundezas',
    u2DamageRatio: 0.5,
    u2StageName: 'Abismo Oceânico',
    u2Quote: 'Nas profundezas, nada sobrevive à pressão.',
    preferredArena: 'subterranean_ruins',
    powerId: 'nucleo_agua_primordial',
    combatStyleSummary: 'Estrategista frio e paciente: lê padrões inimigos, neutraliza impactos com Corpo Fluido e esmaga oponentes sob pressão abissal controlada.',
    originSummary: 'Gerado por Malakor com um núcleo abissal pressurizado extraído de fossas oceânicas. Possui escamas escuras úmidas, guelras funcionais e membros adaptados à hidrodinâmica extrema.',
    weaknessSummary: 'Prefere ritmo tático calculado; pode sofrer sobrecarga elétrica sob descargas de plasma contínuas.',
  },
  raikron: {
    id: 'raikron',
    number: 46,
    name: 'Raikron',
    title: 'Demônio do Raio',
    elementLabel: 'Raio',
    elementKey: 'lightning',
    heightMeters: 2.75,
    weightKg: 180,
    rarity: 'Lendário',
    threatClass: 'Ameaça Elemental Classe S+',
    primaryHex: '#a855f7',
    secondaryHex: '#f8fafc',
    accentHex: '#38bdf8',
    u1Title: 'Deus da Tempestade',
    u1DamageRatio: 0.45,
    u1StageName: 'Cidade da Tempestade Eterna',
    u2Title: 'Dragão Celestial de Plasma',
    u2DamageRatio: 0.55,
    u2StageName: 'Montanhas do Trovão Celestial',
    u2Quote: 'O céu inteiro se curva ao relâmpago!',
    preferredArena: 'cidade_metropole',
    powerId: 'nucleo_raio_primordial',
    combatStyleSummary: 'Competitivo, impaciente e ultraveloz: encadeia investidas relâmpago, descargas em cadeia e campos eletrostáticos antes que o rival consiga reagir.',
    originSummary: 'Moldado por Malakor em torno de um núcleo de plasma ionizado de alta voltagem. Seu corpo muscular branco-enegrecido conduz arcos elétricos brancos, azuis e violetas pelos chifres condutores.',
    weaknessSummary: 'Impaciência tática e menor resistência prolongada frente a adversários capazes de absorver choque.',
  },
  sylvar: {
    id: 'sylvar',
    number: 47,
    name: 'Sylvar',
    title: 'Demônio da Planta',
    elementLabel: 'Planta',
    elementKey: 'plant',
    heightMeters: 2.9,
    weightKg: 240,
    rarity: 'Lendário',
    threatClass: 'Ameaça Elemental Classe S+',
    primaryHex: '#16a34a',
    secondaryHex: '#ece9e2',
    accentHex: '#dc2626',
    u1Title: 'Floresta da Condenação',
    u1DamageRatio: 0.4,
    u1StageName: 'Floresta Primordial Proibida',
    u2Title: 'Flor do Apocalipse',
    u2DamageRatio: 0.5,
    u2StageName: 'Jardim da Extinção',
    u2Quote: 'A natureza sempre recupera aquilo que lhe pertence.',
    preferredArena: 'floresta_ilha',
    powerId: 'nucleo_planta_primordial',
    combatStyleSummary: 'Calmo, analítico e implacável: controla o terreno com raízes e espinhos subterrâneos, imobiliza o alvo, regenera tecidos vegetais e detona sementes explosivas.',
    originSummary: 'Criado por Malakor com um núcleo botânico ancestral. Apresenta anatomia de madeira pálida e osso vegetal com faixas negras, galhos emergindo dos olhos, braço esquerdo de raízes negras e uma flor vermelha fechada no ombro esquerdo.',
    weaknessSummary: 'Deslocamento menos explosivo; exige posicionamento de armadilhas para conter velocistas.',
  },
  nexus: {
    id: 'nexus',
    number: 48,
    name: 'Nexus',
    title: 'Demônio da Convergência',
    elementLabel: 'Convergência dos Seis Elementos',
    elementKey: 'convergence',
    heightMeters: 4.2,
    weightKg: 850,
    rarity: 'Absoluto',
    threatClass: 'AMEAÇA DE CLASSE ABSOLUTA',
    primaryHex: '#a855f7',
    secondaryHex: '#111827',
    accentHex: '#f59e0b',
    u1Title: 'Cataclismo dos Seis Elementos',
    u1DamageRatio: 0.75,
    u1StageName: 'Planeta Primordial',
    u2Title: 'Gênese da Extinção',
    u2DamageRatio: 0.9,
    u2StageName: 'Dimensão do Fim da Criação',
    u2Quote: 'Eu sou o fim de todas as coisas.',
    preferredArena: 'dimensao_vazio',
    powerId: 'convergencia_primordial',
    combatStyleSummary: 'Entidade soberana de 4,20 m e 850 kg que funde os seis elementos em uma mente fria e calculista: domina 18 golpes elementais e 5 passivas primordiais com encadeamento por Ressonância Elemental.',
    originSummary: 'Fusão permanente e consciente dos Seis Demônios Primordiais criados por Malakor. Com placas ósseas angulares, seis chifres de obsidiana, núcleo hexagonal de 6 camadas e seis manifestações elementais vivas, Nexus recusa qualquer submissão.',
    weaknessSummary: 'Nenhuma fraqueza elementar catalogada pela Academia Nexus. Apenas coordenação extrema de múltiplos Despertos de elite pode sustentar combate contra sua Convergência.',
  },
};

export const NEXUS_CONCEPT_FULLBODY_URL =
  '/assets/aistudio/file_000000004e64820e92a8d916ea012994_c9743e69.png';

export const NEXUS_EXPRESSION_SHEET_URL =
  '/assets/aistudio/file_0000000039a8820ea4408ae4071d8bcd_dfc8479f.png';

export const NEXUS_FIVE_PASSIVES: ReadonlyArray<{ name: string; summary: string; colorHex: string }> = [
  {
    name: 'Convergência Elemental',
    summary: 'Alterna instantaneamente entre Terra, Fogo, Ar, Água, Raio e Planta sem perda de ritmo.',
    colorHex: '#c084fc',
  },
  {
    name: 'Armadura Primordial',
    summary: 'Placas ósseas e obsidiana reduzem 14% do dano recebido com faíscas de fratura ao impacto.',
    colorHex: '#f59e0b',
  },
  {
    name: 'Regeneração Orgânica',
    summary: 'As raízes negras do braço esquerdo restauram gradualmente a integridade física até o limite equilibrado.',
    colorHex: '#22c55e',
  },
  {
    name: 'Ressonância Elemental',
    summary: 'Encadear ataques de elementos distintos acumula energia de convergência (+6 energia e até +18% de dano).',
    colorHex: '#38bdf8',
  },
  {
    name: 'Domínio da Natureza',
    summary: 'As seis manifestações esculpidas e o núcleo hexagonal no peito reagem e mudam de cor conforme o elemento ativo.',
    colorHex: '#fb923c',
  },
];

export function getPrimordialU1DamageRatio(studentId: string): number | null {
  if (!isPrimordialDemonId(studentId)) return null;
  return PRIMORDIAL_DEMONS_META[studentId].u1DamageRatio;
}

export function getPrimordialU2DamageRatio(studentId: string): number | null {
  if (!isPrimordialDemonId(studentId)) return null;
  return PRIMORDIAL_DEMONS_META[studentId].u2DamageRatio;
}

export interface PrimordialStoryDialogueLine {
  speakerId: string;
  speakerName: string;
  expression: VnExpression;
  text: string;
}

export interface PrimordialStoryEvent {
  id: string;
  title: string;
  subtitle: string;
  demonId: PrimordialDemonId;
  locationLabel: string;
  arenaId: ArenaId;
  recommendedLevel: number;
  threatBadge: string;
  rewardSummary: string;
  triggersFusionCinematic?: boolean;
  lines: PrimordialStoryDialogueLine[];
}

export const PRIMORDIAL_STORY_EVENTS: PrimordialStoryEvent[] = [
  {
    id: 'primordial_awakening_gorath',
    title: 'Ruptura Tectônica: Gorath',
    subtitle: 'O primeiro núcleo artificial desperta sob as fundações da Ilha Nexus',
    demonId: 'gorath',
    locationLabel: 'Ruínas Subterrâneas da Ilha',
    arenaId: 'subterranean_ruins',
    recommendedLevel: 15,
    threatBadge: 'Demônio da Terra · 3,20 m',
    rewardSummary: '+320 XP · Registro da Biblioteca · Dossiê Geológico',
    lines: [
      { speakerId: 'gorath', speakerName: 'Gorath', expression: 'neutro', text: 'O solo desta ilha treme sob o peso de seres frágeis demais para merecê-lo.' },
      { speakerId: 'gorath', speakerName: 'Gorath', expression: 'ameacador', text: 'Malakor forjou meu núcleo. Mas quem decide o que permanece de pé... é a rocha.' },
      { speakerId: 'gorath', speakerName: 'Gorath', expression: 'determinado', text: 'Venha. Mostre se seus ossos resistem ao peso da terra.' },
    ],
  },
  {
    id: 'primordial_awakening_ignar',
    title: 'Fúria da Caldeira: Ignar',
    subtitle: 'O vulcão da ilha entra em erupção com a ascensão do Demônio do Fogo',
    demonId: 'ignar',
    locationLabel: 'Vulcão da Ilha Nexus',
    arenaId: 'vulcao_ilha',
    recommendedLevel: 18,
    threatBadge: 'Demônio do Fogo · 2,80 m',
    rewardSummary: '+350 XP · Registro da Biblioteca · Dossiê Vulcânico',
    lines: [
      { speakerId: 'ignar', speakerName: 'Ignar', expression: 'confiante', text: 'Hahaha! A Academia Nexus manda crianças para apagar uma erupção?' },
      { speakerId: 'ignar', speakerName: 'Ignar', expression: 'furioso', text: 'Vou transformar cada pedra desta ilha em vidro derretido! Até o sol pode ser uma arma!' },
    ],
  },
  {
    id: 'primordial_awakening_zephyros',
    title: 'Ciclone nos Telhados: Zephyros',
    subtitle: 'Ventos supersônicos cortam o topo do edifício central da academia',
    demonId: 'zephyros',
    locationLabel: 'Terraço da Academia Nexus',
    arenaId: 'rooftop_academy',
    recommendedLevel: 18,
    threatBadge: 'Demônio do Ar · 2,65 m',
    rewardSummary: '+350 XP · Registro da Biblioteca · Dossiê Atmosférico',
    lines: [
      { speakerId: 'zephyros', speakerName: 'Zephyros', expression: 'confiante', text: 'Olhem só para baixo... tão lentos, presos ao chão como estátuas.' },
      { speakerId: 'zephyros', speakerName: 'Zephyros', expression: 'ameacador', text: 'Tente acompanhar o vento. Se piscar, o próprio céu irá esmagá-lo.' },
    ],
  },
  {
    id: 'primordial_awakening_thalass',
    title: 'Maré Abissal: Thalass',
    subtitle: 'A pressão oceânica invade as cavernas costeiras da Academia',
    demonId: 'thalass',
    locationLabel: 'Cavernas Costeiras / Ruínas',
    arenaId: 'subterranean_ruins',
    recommendedLevel: 20,
    threatBadge: 'Demônio da Água · 2,95 m',
    rewardSummary: '+360 XP · Registro da Biblioteca · Dossiê Abissal',
    lines: [
      { speakerId: 'thalass', speakerName: 'Thalass', expression: 'neutro', text: 'Sua postura denuncia pressa. Seu ritmo respiratório denuncia medo.' },
      { speakerId: 'thalass', speakerName: 'Thalass', expression: 'ameacador', text: 'A água não se apressa. Ela envolve, comprime... e apaga qualquer resistência.' },
    ],
  },
  {
    id: 'primordial_awakening_raikron',
    title: 'Tempestade na Metrópole: Raikron',
    subtitle: 'Nuvens de plasma violeta paralisam a rede elétrica da cidade',
    demonId: 'raikron',
    locationLabel: 'Metrópole de Nexus',
    arenaId: 'cidade_metropole',
    recommendedLevel: 22,
    threatBadge: 'Demônio do Raio · 2,75 m',
    rewardSummary: '+380 XP · Registro da Biblioteca · Dossiê de Plasma',
    lines: [
      { speakerId: 'raikron', speakerName: 'Raikron', expression: 'irritado', text: 'Demoraram demais! Quase adormeci esperando alguém rápido o bastante!' },
      { speakerId: 'raikron', speakerName: 'Raikron', expression: 'confiante', text: 'Se conseguir reagir ao meu primeiro passo, talvez mereça ver o Dragão de Plasma!' },
    ],
  },
  {
    id: 'primordial_awakening_sylvar',
    title: 'Jardim Proibido: Sylvar',
    subtitle: 'A floresta da ilha sofre mutação orgânica em questão de minutos',
    demonId: 'sylvar',
    locationLabel: 'Floresta da Ilha Nexus',
    arenaId: 'floresta_ilha',
    recommendedLevel: 24,
    threatBadge: 'Demônio da Planta · 2,90 m',
    rewardSummary: '+400 XP · Registro da Biblioteca · Dossiê Botânico',
    lines: [
      { speakerId: 'sylvar', speakerName: 'Sylvar', expression: 'neutro', text: 'Os humanos erguem muros de concreto acreditando que venceram a floresta.' },
      { speakerId: 'sylvar', speakerName: 'Sylvar', expression: 'determinado', text: 'Quando esta flor em meu ombro se abrir, lembrarão que a natureza sempre recupera aquilo que lhe pertence.' },
    ],
  },
  {
    id: 'primordial_convergence_nexus',
    title: 'A Ascensão de Nexus — Convergência Absoluta',
    subtitle: 'Evento Especial: Os seis núcleos entram em ressonância na arena subterrânea',
    demonId: 'nexus',
    locationLabel: 'Santuário Subterrâneo da Convergência',
    arenaId: 'dimensao_vazio',
    recommendedLevel: 35,
    threatBadge: 'AMEAÇA DE CLASSE ABSOLUTA · 4,20 m',
    rewardSummary: '+900 XP · Cinemática 45s Nascimento de Nexus · Chefe Supremo',
    triggersFusionCinematic: true,
    lines: [
      { speakerId: 'sylvar', speakerName: 'Sylvar', expression: 'determinado', text: 'Os seis núcleos atingiram ressonância total. O projeto de Malakor chegou ao limite.' },
      { speakerId: 'ignar', speakerName: 'Ignar', expression: 'confiante', text: 'Não somos mais seis fragmentos... e não servimos a criador algum.' },
      { speakerId: 'nexus', speakerName: 'Nexus', expression: 'ameacador', text: 'Seis existências. Uma vontade. Eu sou Nexus — e a natureza não possui misericórdia.' },
    ],
  },
];

export const PRIMORDIAL_LIBRARY_BOOKS = [
  {
    id: 'codex_demonios_primordiais_origem',
    title: 'Dossiê Restrito: Os Seis Demônios Primordiais',
    category: 'Pesquisa' as const,
    summary: 'Relatório confidencial da Academia Nexus sobre os seis núcleos elementais artificiais criados por Malakor.',
    content: [
      'CLASSIFICAÇÃO: CONFIDENCIAL — ACESSO DE ELITE. Investigações de campo confirmaram que o vilão Malakor sintetizou seis núcleos elementais artificiais capazes de estruturar organismos monstruosos de biologia puramente elemental.',
      'Diferente de Despertos humanos, Gorath (Terra · 3,20 m · 580 kg), Ignar (Fogo · 2,80 m · 210 kg), Zephyros (Ar · 2,65 m · 95 kg), Thalass (Água · 2,95 m · 280 kg), Raikron (Raio · 2,75 m · 180 kg) e Sylvar (Planta · 2,90 m · 240 kg) não vestem armaduras nem disfarces: seus músculos, ossos, chifres e órgãos são extensões vivas de cada elemento.',
      'Embora concebidos por Malakor, todos os seis exibem autonomia cognitiva plena, personalidades próprias e capacidade tática de nível superior. Todos os seus superataques permanecem ativos desde o primeiro encontro (Nível 1) e exigem protocolos imediatos de contenção.',
    ],
  },
  {
    id: 'codex_demonios_elementos_taticas',
    title: 'Anatomia & Combate dos Seis Elementos Primordiais',
    category: 'Combate' as const,
    summary: 'Perfil técnico de atributos, comportamento de IA e contramedidas para cada Demônio Primordial.',
    content: [
      'GORATH (Terra): Força 95 / Resistência 100 / Velocidade 30. Usa Armadura Mineral, Terremoto Localizado e Prisão Rochosa. Seus superataques Colapso Continental (40%) e Punho do Núcleo Terrestre (50%) alteram a topografia ao redor.',
      'IGNAR (Fogo): Poder 100 / Força 85 / Velocidade 80. Obsidiana rachada com magma interno; domina Explosão Vulcânica, Muralha Infernal, Dragão do Inferno Primordial (40%) e Sol da Extinção (50%).',
      'ZEPHYROS (Ar) & THALASS (Água): Zephyros (Velocidade 100) dita o ritmo aéreo com Corte de Vácuo, Prisão dos Mil Tornados (35%) e Julgamento Atmosférico (45%). Thalass (Inteligência 95) luta como estrategista frio usando Corpo Fluido, Leviatã Abissal (40%) e Pressão das Profundezas (50%).',
      'RAIKRON (Raio) & SYLVAR (Planta): Raikron (Velocidade 100 / Poder 95) encadeia combos de plasma com Deus da Tempestade (45%) e Dragão Celestial de Plasma (55%). Sylvar (Inteligência 100 / Resistência 90) controla o mapa com raízes, regeneração vegetal, Floresta da Condenação (40%) e Flor do Apocalipse (50%).',
    ],
  },
  {
    id: 'codex_ascensao_de_nexus',
    title: 'Protocolo Ômega: A Ascensão de Nexus',
    category: 'Pesquisa' as const,
    summary: 'Registro da fusão permanente dos Seis Demônios Primordiais na entidade de Classe Absoluta: Nexus.',
    content: [
      'ALERTA MÁXIMO — AMEAÇA DE CLASSE ABSOLUTA. Quando os seis núcleos artificiais entram em ressonância em uma arena subterrânea de convergência, os corpos físicos de Gorath, Ignar, Zephyros, Thalass, Raikron e Sylvar se dissolvem em energia pura.',
      'Da convergência ergue-se NEXUS, o Demônio da Convergência: 4,20 metros de altura, 850 kg, placas ósseas angulares, seis chifres de obsidiana, núcleo hexagonal de seis camadas, seis manifestações elementais esculpidas nas costas e todos os atributos no teto máximo (100/100). Nexus domina 18 técnicas normais dos seis elementos e 5 habilidades passivas primordiais.',
      'Diferente de uma simples arma biológica, Nexus possui consciência própria, intelecto frio e dominante e recusa absoluta de obediência — inclusive ao próprio Malakor. Seus superataques Cataclismo dos Seis Elementos (75%) e Gênese da Extinção (90%) representam o maior perigo já registrado pela Academia Nexus.',
    ],
  },
];
