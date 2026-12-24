import { ArenaId, StudentAttributes, StudentRecord } from '../types/game';
import { isPrimordialDemonId } from '../engine/primordialDemonsData';

export type CampusLocationId =
  | 'sala_aula'
  | 'patio_central'
  | 'cidade_ilha'
  | 'dormitorio_alfa'
  | 'arena_estadio'
  | 'dormitorio_omega'
  | 'biblioteca_lab'
  | 'porto_praia'
  | 'mirante_vulcao'
  | 'torre_conselho';

export type ExplorableZoneId = 'sala_aula' | 'patio_central' | 'cidade_ilha' | 'dormitorio_alfa';

export type DayPeriod = 'manha' | 'tarde' | 'entardecer' | 'noite';

export interface CampusLocationDef {
  id: CampusLocationId;
  name: string;
  shortName: string;
  zoneType: 'escola' | 'cidade' | 'ilha';
  description: string;
  explorable3D: boolean;
  exploreZoneId: ExplorableZoneId;
  duelArenaId: ArenaId;
  /** 3D world anchor on the aerial Island Overview diorama */
  islandAnchor: [number, number, number];
  accentHex: string;
}

export interface ClassScheduleSlot {
  id: string;
  startMinute: number; // minutes from 00:00 (e.g. 8 * 60 = 480)
  endMinute: number;
  title: string;
  shortTitle: string;
  professor: string;
  locationId: CampusLocationId;
  isClass: boolean;
  description: string;
  focusStat: keyof StudentAttributes;
  lessonPrompt: string;
  lessonChoices: {
    label: string;
    outcome: string;
    xpBonus: number;
    powerXpBonus: number;
  }[];
}

export const ISLAND_LOCATIONS: CampusLocationDef[] = [
  {
    id: 'sala_aula',
    name: 'Sala de Aula Principal (Auditório)',
    shortName: 'Sala de Aula',
    zoneType: 'escola',
    description:
      'Auditório em degraus da Academia Nexus com lousa holográfica e fileiras de carteiras no estilo Tag Force. Onde o Prof. Jack ministra as aulas teóricas e estratégicas.',
    explorable3D: true,
    exploreZoneId: 'sala_aula',
    duelArenaId: 'campo_treinamento',
    islandAnchor: [0, 7.6, -4.5],
    accentHex: '#38bdf8',
  },
  {
    id: 'patio_central',
    name: 'Pátio Central da Academia',
    shortName: 'Pátio Central',
    zoneType: 'escola',
    description:
      'Grande praça em frente ao edifício colossal da Academia Nexus, com fonte central, estandartes e alunos reunidos nos intervalos.',
    explorable3D: true,
    exploreZoneId: 'patio_central',
    duelArenaId: 'patio_escola',
    islandAnchor: [0, 3.8, 3.4],
    accentHex: '#f59e0b',
  },
  {
    id: 'cidade_ilha',
    name: 'Cidade da Ilha (Praça & Comércio)',
    shortName: 'Cidade da Ilha',
    zoneType: 'cidade',
    description:
      'Cidade costeira conectada à escola por ponte. Possui cafés, lojas de equipamentos, livraria e praça iluminada à noite.',
    explorable3D: true,
    exploreZoneId: 'cidade_ilha',
    duelArenaId: 'cidade_metropole',
    islandAnchor: [-11.5, 1.9, 10.2],
    accentHex: '#fb923c',
  },
  {
    id: 'dormitorio_alfa',
    name: 'Dormitório Alfa · Masculino',
    shortName: 'Dormitório Alfa',
    zoneType: 'escola',
    description:
      'Residência masculina de 3 andares (Quartos 101–120), incluindo VX & Clark (101), William & Luke (102), Morkai & Pedro L + mini Kaiju vivo (103) e Mistushi & Maike (104).',
    explorable3D: true,
    exploreZoneId: 'dormitorio_alfa',
    duelArenaId: 'campus_externo',
    islandAnchor: [-9.8, 3.2, -1.2],
    accentHex: '#60a5fa',
  },
  {
    id: 'arena_estadio',
    name: 'Estádio & Arena de Combate',
    shortName: 'Arena Nexus',
    zoneType: 'escola',
    description:
      'Coliseu coberto da ilha onde ocorrem treinos supervisionados, testes de poder e os grandes torneios da Academia.',
    explorable3D: false,
    exploreZoneId: 'patio_central',
    duelArenaId: 'grand_tournament',
    islandAnchor: [10.8, 3.5, 1.4],
    accentHex: '#ef4444',
  },
  {
    id: 'dormitorio_omega',
    name: 'Dormitório Ômega · Feminino',
    shortName: 'Dormitório Ômega',
    zoneType: 'escola',
    description:
      'Residência feminina de 3 andares (Quartos 101–120) com lounge iluminado, cabines de estudo e o Quarto 101 compartilhado por Alice Moura e Isadora Black.',
    explorable3D: true,
    exploreZoneId: 'dormitorio_alfa',
    duelArenaId: 'floresta_ilha',
    islandAnchor: [10.4, 3.8, -7.8],
    accentHex: '#ec4899',
  },
  {
    id: 'biblioteca_lab',
    name: 'Biblioteca & Laboratório',
    shortName: 'Biblioteca',
    zoneType: 'escola',
    description:
      'Acervo científico e simulador de controle energético, frequentado por Helena, Sofia e pesquisadores.',
    explorable3D: false,
    exploreZoneId: 'sala_aula',
    duelArenaId: 'campo_treinamento',
    islandAnchor: [-6.8, 5.2, -8.8],
    accentHex: '#2dd4bf',
  },
  {
    id: 'porto_praia',
    name: 'Cais do Porto & Praia',
    shortName: 'Porto & Praia',
    zoneType: 'cidade',
    description:
      'Píer de balsas que liga a ilha ao continente, com barcos atracados, farol e brisa marítima ao entardecer.',
    explorable3D: false,
    exploreZoneId: 'cidade_ilha',
    duelArenaId: 'cidade_clandestina',
    islandAnchor: [-3.2, 1.3, 14.8],
    accentHex: '#06b6d4',
  },
  {
    id: 'mirante_vulcao',
    name: 'Mirante do Pico da Ilha',
    shortName: 'Pico da Ilha',
    zoneType: 'ilha',
    description:
      'Trilha montanhosa acima da escola com vista panorâmica do oceano — ponto secreto de treinos intensos.',
    explorable3D: false,
    exploreZoneId: 'patio_central',
    duelArenaId: 'vulcao_ilha',
    islandAnchor: [3.2, 8.8, -14.2],
    accentHex: '#f43f5e',
  },
  {
    id: 'torre_conselho',
    name: 'Torre Central da Diretoria',
    shortName: 'Torre Central',
    zoneType: 'escola',
    description:
      'Cúpula mais alta da escola gigante onde ficam os gabinetes dos professores e o observatório da ilha.',
    explorable3D: false,
    exploreZoneId: 'sala_aula',
    duelArenaId: 'super_torneio',
    islandAnchor: [0, 10.6, -7.4],
    accentHex: '#eab308',
  },
];

export const CLASS_SCHEDULE: ClassScheduleSlot[] = [
  {
    id: 'manha_livre',
    startMinute: 6 * 60,
    endMinute: 8 * 60,
    title: 'Despertar na Ilha (Horário Livre)',
    shortTitle: 'Manhã Livre',
    professor: '—',
    locationId: 'patio_central',
    isClass: false,
    description: 'Os alunos saem dos dormitórios, tomam café na cidade e seguem para a escola.',
    focusStat: 'disciplina',
    lessonPrompt: '',
    lessonChoices: [],
  },
  {
    id: 'aula_1',
    startMinute: 8 * 60,
    endMinute: 9 * 60 + 40,
    title: '1ª Aula: Física dos Poderes & Campos Energéticos',
    shortTitle: '1ª Aula · Física',
    professor: 'Prof. Jack',
    locationId: 'sala_aula',
    isClass: true,
    description:
      'O Prof. Jack explica como converter energia interna em manipulação espacial, magnética e defensiva.',
    focusStat: 'inteligencia',
    lessonPrompt:
      'Prof. Jack: "Pedro, observe o vetor no quadro. Quando um oponente avança com carga total, qual é a resposta mais eficiente?"',
    lessonChoices: [
      {
        label: 'Desviar a trajetória com campo magnético calculado',
        outcome: 'Prof. Jack sorri atrás da venda: "Precisão impecável. Você domina física aplicada melhor que metade da turma."',
        xpBonus: 70,
        powerXpBonus: 48,
      },
      {
        label: 'Anotar os cálculos de fluxo energético em silêncio',
        outcome: 'Pedro registra fórmulas detalhadas de controle energético para testar nos treinos de boxe.',
        xpBonus: 55,
        powerXpBonus: 36,
      },
    ],
  },
  {
    id: 'intervalo',
    startMinute: 9 * 60 + 40,
    endMinute: 10 * 60 + 10,
    title: 'Intervalo da Manhã',
    shortTitle: 'Intervalo',
    professor: '—',
    locationId: 'patio_central',
    isClass: false,
    description: 'Pausa rápida entre aulas. Os alunos conversam no Pátio Central e nos corredores.',
    focusStat: 'inteligenciaCombate',
    lessonPrompt: '',
    lessonChoices: [],
  },
  {
    id: 'aula_2',
    startMinute: 10 * 60 + 10,
    endMinute: 11 * 60 + 50,
    title: '2ª Aula: Tática de Combate & Leitura de Oponentes',
    shortTitle: '2ª Aula · Tática',
    professor: 'Prof. Jack',
    locationId: 'sala_aula',
    isClass: true,
    description:
      'Estudo de arquétipos de combate, neutralização de invocações e leitura de padrões sob pressão.',
    focusStat: 'inteligenciaCombate',
    lessonPrompt:
      'Prof. Jack: "Contra usuários de clones ou invocações como Morkai e Alice, onde vocês concentram a pressão tática?"',
    lessonChoices: [
      {
        label: 'Ler o tempo de recarga e encurtar distância no usuário real',
        outcome: 'Helena concorda com um aceno discreto e Prof. Jack elogia sua leitura fria de combate.',
        xpBonus: 75,
        powerXpBonus: 44,
      },
      {
        label: 'Testar o alcance com fintas curtas antes de investir',
        outcome: 'Pedro aprimora sua paciência estratégica e ganha domínio sobre contra-ataques.',
        xpBonus: 60,
        powerXpBonus: 38,
      },
    ],
  },
  {
    id: 'almoco',
    startMinute: 11 * 60 + 50,
    endMinute: 13 * 60 + 30,
    title: 'Horário de Almoço na Ilha',
    shortTitle: 'Almoço',
    professor: '—',
    locationId: 'cidade_ilha',
    isClass: false,
    description: 'Os alunos descem para a Cidade da Ilha, cafés do Porto e Pátio Central para almoçar.',
    focusStat: 'resistencia',
    lessonPrompt: '',
    lessonChoices: [],
  },
  {
    id: 'aula_3',
    startMinute: 13 * 60 + 30,
    endMinute: 15 * 60 + 10,
    title: '3ª Aula: Controle de Aura & Prática Supervisionada',
    shortTitle: '3ª Aula · Prática',
    professor: 'Prof. Jack',
    locationId: 'sala_aula',
    isClass: true,
    description:
      'Sessão prática de foco energético, postura marcial e preparação para duelos oficiais na arena.',
    focusStat: 'dominioPoder',
    lessonPrompt:
      'Prof. Jack: "Último bloco do dia! Como manter o poder estável mesmo quando a estamina cai abaixo de 30%?"',
    lessonChoices: [
      {
        label: 'Sincronizar respiração de boxe com pulsos curtos de poder',
        outcome: 'Uma leve faísca azulada percorre as mãos de Pedro — seu controle magnético evoluiu!',
        xpBonus: 80,
        powerXpBonus: 56,
      },
      {
        label: 'Conservar energia na guarda e esperar a abertura certa',
        outcome: 'Disciplina de ferro! Pedro sai da aula pronto para enfrentar qualquer rival na arena.',
        xpBonus: 65,
        powerXpBonus: 42,
      },
    ],
  },
  {
    id: 'tarde_livre',
    startMinute: 15 * 60 + 10,
    endMinute: 17 * 60 + 30,
    title: 'Tempo Livre da Tarde & Treinos',
    shortTitle: 'Tarde Livre',
    professor: '—',
    locationId: 'cidade_ilha',
    isClass: false,
    description: 'Aulas encerradas! Alunos espalhados pela Cidade da Ilha, Arena, Porto e Biblioteca.',
    focusStat: 'forcaFisica',
    lessonPrompt: '',
    lessonChoices: [],
  },
  {
    id: 'entardecer_ilha',
    startMinute: 17 * 60 + 30,
    endMinute: 19 * 60 + 30,
    title: 'Entardecer na Ilha Nexus',
    shortTitle: 'Entardecer',
    professor: '—',
    locationId: 'porto_praia',
    isClass: false,
    description: 'Céu dourado sobre o mar. Alunos passeiam pela Cidade da Ilha, Porto e Mirante do Pico.',
    focusStat: 'adaptacao',
    lessonPrompt: '',
    lessonChoices: [],
  },
  {
    id: 'noite_campus',
    startMinute: 19 * 60 + 30,
    endMinute: 24 * 60,
    title: 'Noite nos Dormitórios & Cidade Iluminada',
    shortTitle: 'Noite',
    professor: '—',
    locationId: 'dormitorio_alfa',
    isClass: false,
    description: 'A maioria retorna aos dormitórios; alguns alunos treinam em segredo ou passeiam na cidade.',
    focusStat: 'autocontrole',
    lessonPrompt: '',
    lessonChoices: [],
  },
];

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export function getWeekdayLabel(gameDay: number): string {
  return WEEKDAYS[(Math.max(1, gameDay) - 1) % WEEKDAYS.length];
}

export function formatClock(totalMinutes: number): string {
  const clamped = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function getDayPeriod(totalMinutes: number): DayPeriod {
  const m = ((totalMinutes % 1440) + 1440) % 1440;
  if (m >= 6 * 60 && m < 12 * 60) return 'manha';
  if (m >= 12 * 60 && m < 17 * 60 + 15) return 'tarde';
  if (m >= 17 * 60 + 15 && m < 19 * 60 + 30) return 'entardecer';
  return 'noite';
}

export function getDayPeriodLabel(period: DayPeriod): string {
  if (period === 'manha') return 'Manhã';
  if (period === 'tarde') return 'Tarde';
  if (period === 'entardecer') return 'Entardecer';
  return 'Noite';
}

export function getCurrentScheduleSlot(totalMinutes: number): ClassScheduleSlot {
  const m = ((totalMinutes % 1440) + 1440) % 1440;
  for (const slot of CLASS_SCHEDULE) {
    if (m >= slot.startMinute && m < slot.endMinute) return slot;
  }
  return CLASS_SCHEDULE[CLASS_SCHEDULE.length - 1];
}

export function getLocationById(id: CampusLocationId): CampusLocationDef {
  return ISLAND_LOCATIONS.find((l) => l.id === id) || ISLAND_LOCATIONS[0];
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export interface StudentMapPlacement {
  student: StudentRecord;
  locationId: CampusLocationId;
  activity: string;
  isSeatedInClass: boolean;
}

/**
 * Deterministically spreads all students across the Island & Giant Academy according to the current hour,
 * day, class schedule, and each character's personality/role!
 */
export function computeStudentPlacements(
  students: StudentRecord[],
  totalMinutes: number,
  gameDay: number,
  protagonistId = 'pedro_azevedo',
): StudentMapPlacement[] {
  const slot = getCurrentScheduleSlot(totalMinutes);
  const period = getDayPeriod(totalMinutes);
  const hourBucket = Math.floor(totalMinutes / 90);

  return students
    .filter((s) => s.id !== protagonistId && !isPrimordialDemonId(s.id) && s.id !== 'vilao_mahoraga' && s.role !== 'Vilão')
    .map((student) => {
      const seed = hashSeed(`${student.id}_${gameDay}_${hourBucket}`);

      // Professor Jack teaches in the Classroom during all class slots!
      if (student.role === 'Professor' || student.id === 'prof_jack') {
        if (slot.isClass) {
          return {
            student,
            locationId: 'sala_aula',
            activity: `Ministrando ${slot.shortTitle}`,
            isSeatedInClass: false,
          };
        }
        if (slot.id === 'intervalo' || slot.id === 'manha_livre') {
          return {
            student,
            locationId: 'patio_central',
            activity: 'Observando os alunos no pátio',
            isSeatedInClass: false,
          };
        }
        if (slot.id === 'almoco') {
          return {
            student,
            locationId: 'cidade_ilha',
            activity: 'Comprando doces na Cidade da Ilha',
            isSeatedInClass: false,
          };
        }
        return {
          student,
          locationId: period === 'noite' ? 'torre_conselho' : 'arena_estadio',
          activity: period === 'noite' ? 'Revisando registros na Torre' : 'Supervisionando a Arena',
          isSeatedInClass: false,
        };
      }

      // Villain Mahoraga lurks at the volcano ridge, stadium, or city edges
      if (student.role === 'Vilão') {
        const loc: CampusLocationId =
          period === 'noite' || period === 'entardecer'
            ? 'mirante_vulcao'
            : slot.id === 'almoco'
            ? 'porto_praia'
            : 'arena_estadio';
        return {
          student,
          locationId: loc,
          activity:
            loc === 'mirante_vulcao'
              ? 'Rondando o Pico da Ilha silenciosamente'
              : 'Testando resistência na arena',
          isSeatedInClass: false,
        };
      }

      // During CLASS HOURS, most students attend the Tag Force Classroom!
      if (slot.isClass) {
        // Key cast guaranteed in class so Pedro always sees recognizable classmates seated!
        const alwaysInClass = new Set([
          'william_duarte',
          'arthur_montenegro',
          'helena_vasconcelos',
          'dante_ferreira',
          'luna_martins',
          'victor_almeida',
          'sofia_nakamura',
          'morkai',
          'mistushi',
          'maike',
          'lucio_jonatham',
        ]);
        if (alwaysInClass.has(student.id) || seed % 10 < 5) {
          const classNote =
            student.id === 'maike'
              ? 'Tentando não ser chamado ao quadro...'
              : student.id === 'william_duarte'
              ? 'Confiante, já dominando a matéria'
              : student.id === 'dante_ferreira'
              ? 'Impaciente esperando o duelo prático'
              : student.id === 'helena_vasconcelos'
              ? 'Fazendo anotações impecáveis'
              : `Assistindo ${slot.shortTitle}`;
          return {
            student,
            locationId: 'sala_aula',
            activity: classNote,
            isSeatedInClass: true,
          };
        }
        // Remaining students are in parallel classes (Arena / Library / Courtyard)
        const altClassLocs: CampusLocationId[] = [
          'arena_estadio',
          'biblioteca_lab',
          'patio_central',
          'cidade_ilha',
        ];
        const chosen = altClassLocs[seed % altClassLocs.length];
        return {
          student,
          locationId: chosen,
          activity:
            chosen === 'arena_estadio'
              ? 'Treino físico na Arena'
              : chosen === 'biblioteca_lab'
              ? 'Pesquisa de campo na Biblioteca'
              : chosen === 'cidade_ilha'
              ? 'Matando aula na Cidade da Ilha'
              : 'Treino no Pátio Central',
          isSeatedInClass: false,
        };
      }

      // BREAK / INTERVALO
      if (slot.id === 'intervalo') {
        const breakLocs: CampusLocationId[] = [
          'patio_central',
          'patio_central',
          'sala_aula',
          'cidade_ilha',
          'biblioteca_lab',
        ];
        const loc = breakLocs[seed % breakLocs.length];
        return {
          student,
          locationId: loc,
          activity:
            loc === 'patio_central'
              ? 'Conversando no intervalo do pátio'
              : loc === 'sala_aula'
              ? 'Descansando na sala entre aulas'
              : 'Lanche rápido antes do sinal',
          isSeatedInClass: false,
        };
      }

      // LUNCH / ALMOÇO
      if (slot.id === 'almoco') {
        const lunchLocs: CampusLocationId[] = [
          'cidade_ilha',
          'cidade_ilha',
          'patio_central',
          'porto_praia',
          'dormitorio_alfa',
          'dormitorio_omega',
        ];
        const loc = lunchLocs[seed % lunchLocs.length];
        return {
          student,
          locationId: loc,
          activity:
            loc === 'cidade_ilha'
              ? 'Almoçando na Praça da Cidade'
              : loc === 'porto_praia'
              ? 'Almoçando olhando o mar no Porto'
              : 'Descansando no horário de almoço',
          isSeatedInClass: false,
        };
      }

      // MORNING FREE (06:00 - 08:00)
      if (slot.id === 'manha_livre') {
        const morningLocs: CampusLocationId[] = [
          'patio_central',
          'dormitorio_alfa',
          'dormitorio_omega',
          'cidade_ilha',
          'sala_aula',
          'arena_estadio',
        ];
        const loc = morningLocs[seed % morningLocs.length];
        return {
          student,
          locationId: loc,
          activity:
            loc === 'sala_aula'
              ? 'Chegou cedo na Sala de Aula'
              : loc === 'patio_central'
              ? 'Caminhando para a escola'
              : loc === 'cidade_ilha'
              ? 'Tomando café da manhã na cidade'
              : 'Se preparando no dormitório',
          isSeatedInClass: false,
        };
      }

      // AFTERNOON / SUNSET FREE TIME
      if (slot.id === 'tarde_livre' || slot.id === 'entardecer_ilha') {
        const freeLocs: CampusLocationId[] = [
          'cidade_ilha',
          'cidade_ilha',
          'patio_central',
          'arena_estadio',
          'porto_praia',
          'biblioteca_lab',
          'mirante_vulcao',
          'sala_aula',
          'dormitorio_alfa',
          'dormitorio_omega',
        ];
        // Give key characters favorite afternoon hangouts
        let loc = freeLocs[seed % freeLocs.length];
        if (student.id === 'helena_vasconcelos' && seed % 2 === 0) loc = 'biblioteca_lab';
        if (student.id === 'maike' && seed % 2 === 0) loc = 'patio_central';
        if (student.id === 'morkai' && seed % 2 === 0) loc = 'cidade_ilha';
        if (student.id === 'mistushi' && seed % 2 === 0) loc = 'cidade_ilha';
        if (student.id === 'william_duarte' && seed % 2 === 0) loc = 'patio_central';
        if (student.id === 'arthur_montenegro' && seed % 2 === 0) loc = 'arena_estadio';
        return {
          student,
          locationId: loc,
          activity:
            loc === 'cidade_ilha'
              ? 'Passeando pelas lojas da Cidade da Ilha'
              : loc === 'porto_praia'
              ? 'Observando o pôr do sol no Porto'
              : loc === 'arena_estadio'
              ? 'Treinando golpes na Arena'
              : loc === 'sala_aula'
              ? 'Revisando anotações na Sala de Aula'
              : loc === 'mirante_vulcao'
              ? 'Treino solitário no Pico da Ilha'
              : 'Relaxando pelo campus',
          isSeatedInClass: false,
        };
      }

      // NIGHT (19:30 - 24:00)
      const nightLocs: CampusLocationId[] = [
        'dormitorio_alfa',
        'dormitorio_alfa',
        'dormitorio_omega',
        'dormitorio_omega',
        'cidade_ilha',
        'patio_central',
        'mirante_vulcao',
      ];
      const loc = nightLocs[seed % nightLocs.length];
      return {
        student,
        locationId: loc,
        activity:
          loc === 'dormitorio_alfa' || loc === 'dormitorio_omega'
            ? 'Descansando no dormitório'
            : loc === 'cidade_ilha'
            ? 'Passeio noturno pela cidade iluminada'
            : 'Treino noturno sob as estrelas',
        isSeatedInClass: false,
      };
    });
}

export function getStudentDialogue(
  student: StudentRecord,
  powerName: string,
  locationId: CampusLocationId,
  period: DayPeriod,
  affinity: number,
  isClassTime: boolean,
  protagonistName = 'Pedro',
  protagonistPowerName = 'Magnetismo',
): string {
  const locName = getLocationById(locationId).shortName;
  const heroShort = protagonistName.trim().split(/\s+/)[0] || 'Pedro';
  const isPedroPlayer = heroShort.toLowerCase() === 'pedro';

  if (student.id === 'pedro_azevedo') {
    if (isClassTime && locationId === 'sala_aula') {
      return `Fala, ${heroShort}! Estava anotando umas equações de física aqui. Seu ${protagonistPowerName} chamou atenção na Academia Nexus — depois da aula, que tal um duelo para testar nossos limites?`;
    }
    return affinity >= 2
      ? `E aí, ${heroShort}! *ajusta o blazer enquanto esferas metálicas flutuam discretamente ao lado* Bom te encontrar em ${locName}. Se quiser medir seu ${protagonistPowerName} contra o meu Magnetismo, estou pronto!`
      : `Olá, ${heroShort}! Sou Pedro L. Fiquei sabendo do seu despertar com ${protagonistPowerName} aqui em ${locName} — quando quiser um duelo 3D, é só me chamar!`;
  }

  if (student.id === 'prof_jack') {
    if (locationId === 'sala_aula' && isClassTime) {
      return `Bem na hora, ${heroShort}! Sente-se em sua carteira ou interaja com o quadro para acompanhar a aula. Seu ${protagonistPowerName} combinado com disciplina tática tem um potencial raro na ilha.`;
    }
    return `E aí, ${heroShort}! Aproveitando o tempo livre em ${locName}? Quando quiser testar seus limites contra o Ilimitado, é só me chamar para um duelo!`;
  }

  if (student.id === 'vilao_mahoraga') {
    if (isClassTime) {
      return `${heroShort}. Mantenha postura e observe os fundamentos: força sem adaptação é apenas desperdício de energia. Se quiser avaliar seu progresso com ${protagonistPowerName}, agende um treino supervisionado.`;
    }
    return `Boa tarde, ${heroShort}. *observa o campus com serenidade calculada* A Academia Nexus revela muito sobre quem aprende a evoluir sob pressão. Quando estiver pronto para testar seu ${protagonistPowerName} de verdade, basta me procurar.`;
  }

  if (student.id === 'william_duarte') {
    return affinity >= 2
      ? `Hmpf... tenho que admitir, ${heroShort}, você não é tão fraco quanto eu pensava. Que tal um duelo para ver se seu ${protagonistPowerName} segura minhas sombras?`
      : `Olha só quem apareceu em ${locName}... ${isPedroPlayer ? 'Pedro L' : protagonistName}. Se não sair da minha frente, vou ter que te dar uma aula prática na arena.`;
  }

  if (student.id === 'helena_vasconcelos') {
    return isClassTime && locationId === 'sala_aula'
      ? `Silêncio, ${heroShort}. A demonstração do Prof. Jack sobre controle energético é útil demais para perdermos com conversa paralela.`
      : `${heroShort}. Estava analisando os dados dos últimos combates da ilha. Sua disciplina tática chama atenção — gostaria de fazer um sparring comigo?`;
  }

  if (student.id === 'arthur_montenegro') {
    return affinity >= 2
      ? `E aí, ${heroShort}! *ajusta os óculos escuros com um sorriso* A galera em ${locName} tá olhando — bora pra Arena dar um show e ver quanto peso eu levanto hoje? Só tenta não acertar meus óculos!`
      : `Fala, ${heroShort}! *dá uma piscada confiante* Clark Kenny na área! Se quiser ver a verdadeira Superforça em ação aqui na Academia Nexus, me chama pra um duelo — prometo pegar leve... até você mexer nos meus óculos!`;
  }

  if (student.id === 'maike') {
    return affinity >= 2
      ? `O-oi, ${heroShort}! Obrigado por conversar comigo... Às vezes sinto algo gigante se mexendo lá na outra dimensão, mas aqui em ${locName} fico mais calmo.`
      : `A-ah! Desculpa, ${heroShort}, quase tropecei na minha própria mochila! Você também veio explorar ${locName}?`;
  }

  if (student.id === 'morkai') {
    return `Ei, ${heroShort}! Meu Kaiju tá ficando inquieto com a energia dessa ilha. Se quiser ver os raios dele de perto, me desafia pra um combate!`;
  }

  if (student.id === 'mistushi') {
    return `Fala, ${heroShort}. Hoje ainda tenho minhas cargas do Vínculo Pactual guardadas. O vento aqui em ${locName} deixa tanto o Anjo quanto o Demônio alertas.`;
  }

  if (student.id === 'lucio_jonatham') {
    return `HEHEHE! ${heroShort.toUpperCase()}!! Meus dentes estão afiadíssimos hoje! Vamos correr pela ilha ou cair na porrada agora mesmo?!`;
  }

  if (student.id === 'luna_martins') {
    return `Ah, oi ${heroShort}... fico feliz que você tenha me notado em ${locName}. Gosto de observar a movimentação da escola daqui.`;
  }

  if (student.id === 'sofia_nakamura') {
    return `Oi, ${heroShort}! ${period === 'noite' ? 'Não vá treinar até tarde demais sem descansar no Dormitório Alfa, tá?' : 'Se alguém se machucar nas aulas práticas hoje, estou pronta para ajudar!'}`;
  }

  if (student.id === 'dante_ferreira') {
    return `Tsc! Ficar parado em ${locName} me deixa irritado! ${heroShort}, me chama pra uma luta de verdade logo!`;
  }

  if (isClassTime && locationId === 'sala_aula') {
    return `Ei, ${heroShort}! Senta rápido antes que o Prof. Jack olhe pra cá. Hoje estou tentando aperfeiçoar meu ${powerName}!`;
  }

  if (locationId === 'cidade_ilha') {
    return `E aí, ${heroShort}! A Cidade da Ilha fica muito boa ${period === 'noite' ? 'toda iluminada à noite' : 'depois das aulas'}. Quer conversar ou marcar um duelo?`;
  }

  return `Olá, ${heroShort}! Estava por aqui em ${locName} treinando meu ${powerName}. Se quiser testar sua estratégia num duelo 3D, estou dentro!`;
}
