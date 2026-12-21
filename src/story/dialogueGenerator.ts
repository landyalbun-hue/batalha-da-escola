import { ArenaId, StudentRecord } from '../types/game';
import { getPowerById } from '../data/powersCatalog';
import { getStudentMeta } from './studentPersonalities';
import {
  GiftItemDef,
  IslandSpotId,
  RelationshipRecord,
  StoryDuelResult,
  VnExpression,
  VnScene,
} from './storyTypes';

function shortName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/**
 * Canonical VX & Clark Kenny Pátio Central conversation demonstrating
 * real-time per-line expression switching across all 6 core VX portraits
 * (Neutro -> Confiante -> Feliz -> Surpreso -> Entediado -> Irritado).
 */
export function buildVxClarkPatioScene(
  spotId: IslandSpotId,
  day: number,
  minuteOfDay: number,
): VnScene {
  return {
    id: `vx_clark_patio_${day}_${minuteOfDay}`,
    title: 'Conversa no Pátio Central · VX & Clark Kenny',
    spotId,
    primaryCharacterId: 'arthur_montenegro',
    lines: [
      {
        speakerId: 'vx',
        expression: 'neutro',
        secondarySpeakerId: 'arthur_montenegro',
        secondaryExpression: 'neutro',
        text: 'A Academia Nexus está mais movimentada hoje.',
      },
      {
        speakerId: 'arthur_montenegro',
        expression: 'confiante',
        secondarySpeakerId: 'vx',
        secondaryExpression: 'neutro',
        text: 'É porque muita gente acha que já está pronta para o próximo torneio.',
      },
      {
        speakerId: 'vx',
        expression: 'confiante',
        secondarySpeakerId: 'arthur_montenegro',
        secondaryExpression: 'confiante',
        text: 'Se continuarem subestimando os outros, vão cair na primeira rodada.',
      },
      {
        speakerId: 'arthur_montenegro',
        expression: 'feliz',
        secondarySpeakerId: 'vx',
        secondaryExpression: 'confiante',
        text: 'Você sempre fala isso com a maior calma do mundo.',
      },
      {
        speakerId: 'vx',
        expression: 'feliz',
        secondarySpeakerId: 'arthur_montenegro',
        secondaryExpression: 'feliz',
        text: 'É só uma questão de observar direito.',
      },
      {
        speakerId: 'arthur_montenegro',
        expression: 'confiante',
        secondarySpeakerId: 'vx',
        secondaryExpression: 'feliz',
        text: 'Aliás, ouvi dizer que o professor quer testar você contra dois veteranos hoje.',
      },
      {
        speakerId: 'vx',
        expression: 'surpreso',
        secondarySpeakerId: 'arthur_montenegro',
        secondaryExpression: 'confiante',
        text: 'Dois veteranos ao mesmo tempo? Ninguém me avisou sobre isso.',
      },
      {
        speakerId: 'arthur_montenegro',
        expression: 'feliz',
        secondarySpeakerId: 'vx',
        secondaryExpression: 'surpreso',
        text: 'Surpresa. E parece que você vai precisar preencher três relatórios antes do treino.',
      },
      {
        speakerId: 'vx',
        expression: 'entediado',
        secondarySpeakerId: 'arthur_montenegro',
        secondaryExpression: 'feliz',
        text: 'Relatórios... Isso é sério? Achei que fosse uma academia de combate, não um escritório.',
      },
      {
        speakerId: 'arthur_montenegro',
        expression: 'confiante',
        secondarySpeakerId: 'vx',
        secondaryExpression: 'entediado',
        text: 'Relaxa, só estou brincando sobre os relatórios. Mas a parte dos veteranos é verdade.',
      },
      {
        speakerId: 'vx',
        expression: 'irritado',
        secondarySpeakerId: 'arthur_montenegro',
        secondaryExpression: 'feliz',
        text: 'Clark, um dia eu ainda vou testar meu próximo golpe em você.',
        choices: [
          {
            id: 'vx_clark_spar_now',
            label: 'Testar esse golpe agora mesmo (Duelo 3D contra Clark)',
            hint: '+Amizade · +Rivalidade · Combate 3D',
            effect: {
              friendshipDelta: 8,
              rivalryDelta: 9,
              trustDelta: 5,
              energyDelta: -12,
              minutesAdvance: 35,
              startDuel: {
                opponentId: 'arthur_montenegro',
                arenaId: 'patio_escola',
                context: 'spar',
                label: 'Sparring no Pátio: VX vs Clark Kenny',
              },
              logOutcome: 'VX aceitou aquecer com Clark Kenny antes do teste dos veteranos!',
            },
            responseLines: [
              {
                speakerId: 'arthur_montenegro',
                expression: 'feliz',
                secondarySpeakerId: 'vx',
                secondaryExpression: 'determinado',
                text: 'Haha, é assim que eu gosto! Mostra o que você preparou, VX!',
              },
            ],
          },
          {
            id: 'vx_clark_keep_exploring',
            label: 'Rir da brincadeira e continuar explorando a Academia',
            hint: '+Amizade · +Afinidade · +15 min',
            effect: {
              friendshipDelta: 7,
              affinityDelta: 5,
              minutesAdvance: 15,
              logOutcome: 'VX conversou com Clark Kenny no Pátio Central sobre o torneio e os veteranos.',
            },
            responseLines: [
              {
                speakerId: 'vx',
                expression: 'confiante',
                secondarySpeakerId: 'arthur_montenegro',
                secondaryExpression: 'feliz',
                text: 'Deixa os veteranos virem. Vou dar uma volta pelo campus para me preparar antes.',
              },
            ],
          },
        ],
      },
    ],
  };
}

export function buildDailyConversationScene(
  protagonist: StudentRecord,
  target: StudentRecord,
  spotId: IslandSpotId,
  spotArenaId: ArenaId,
  rel: RelationshipRecord,
  day: number,
  minuteOfDay: number,
): VnScene {
  const hero = shortName(protagonist.name);
  const meta = getStudentMeta(target.id);
  const powerName = getPowerById(target.powerId).name;
  const heroPowerName = getPowerById(protagonist.powerId).name;
  const diminished = rel.interactionsToday >= 3;
  const mult = diminished ? 0.35 : rel.interactionsToday === 2 ? 0.65 : 1;
  const scale = (n: number) => Math.max(1, Math.round(n * mult));

  // Canonical VX & Clark Kenny conversation with live per-line expression switching!
  if (protagonist.id === 'vx' && target.id === 'arthur_montenegro' && (spotId === 'patio' || rel.interactionsToday === 0)) {
    return buildVxClarkPatioScene(spotId, day, minuteOfDay);
  }

  // Signature Clark Kenny 4-option Training Invite scene (directly implementing spec Section 3/4 example!)
  if (target.id === 'arthur_montenegro') {
    const nextHour = Math.min(20 * 60, minuteOfDay + 120);
    return {
      id: `chat_clark_${day}_${minuteOfDay}`,
      title: `Conversa com Clark Kenny`,
      spotId,
      primaryCharacterId: target.id,
      lines: [
        {
          speakerId: target.id,
          expression: 'confiante',
          text:
            rel.amizade >= 40
              ? `E aí, ${hero}! *ajusta os óculos escuros com um sorriso aberto* Hoje eu e o VX já destruímos metade dos pesos da academia — bora treinar agora para ver quem aguenta mais?`
              : `Fala, ${hero}! Clark Kenny na área! Ouvi falar do seu ${heroPowerName}. Que tal um treino intenso na Arena para aquecer os músculos hoje?`,
          choices: [
            {
              id: 'clark_accept_now',
              label: 'Aceitar imediatamente (Treinar na Arena 3D)',
              hint: '+Amizade · +Rivalidade · Duelo 3D',
              effect: {
                friendshipDelta: scale(9),
                rivalryDelta: scale(6),
                trustDelta: scale(5),
                energyDelta: -14,
                minutesAdvance: 45,
                startDuel: {
                  opponentId: target.id,
                  arenaId: 'grand_tournament',
                  context: 'spar',
                  label: 'Treino de Sparring com Clark Kenny',
                },
                logOutcome: `Você aceitou o convite de treino imediato de Clark Kenny!`,
              },
              responseLines: [
                {
                  speakerId: target.id,
                  expression: 'feliz',
                  text: `É disso que eu tô falando, ${hero}!! Prepara a guarda — só tenta não acertar meus óculos escuros!`,
                },
              ],
            },
            {
              id: 'clark_decline_polite',
              label: 'Recusar educadamente (estou focado em outra atividade)',
              hint: 'Mantém respeito · +15 min',
              effect: {
                friendshipDelta: scale(2),
                minutesAdvance: 15,
                logOutcome: `Você recusou educadamente o treino com Clark Kenny por enquanto.`,
              },
              responseLines: [
                {
                  speakerId: target.id,
                  expression: 'neutro',
                  text: `Tranquilo, ${hero}! Até os campeões precisam de estratégia e descanso. Quando estiver livre, me procura na Arena!`,
                },
              ],
            },
            {
              id: 'clark_schedule_later',
              label: 'Sugerir outro horário hoje (agendar no Calendário)',
              hint: '+Amizade · +Confiança · Compromisso',
              effect: {
                friendshipDelta: scale(6),
                trustDelta: scale(6),
                minutesAdvance: 15,
                scheduleAppointment: {
                  day,
                  minuteOfDay: nextHour,
                  title: 'Treino marcado com Clark Kenny',
                  spotId: 'arena',
                  withStudentId: target.id,
                  kind: 'treino',
                },
                logOutcome: `Treino com Clark Kenny agendado no calendário para hoje.`,
              },
              responseLines: [
                {
                  speakerId: target.id,
                  expression: 'confiante',
                  text: `Fechado! Anotei aqui no horário da tarde. Não vai furar comigo, hein, ${hero}?!`,
                },
              ],
            },
            {
              id: 'clark_tease',
              label: 'Provocar amistosamente ("Só se você proteger seus óculos!")',
              hint: '+Rivalidade · +Amizade · +Afinidade',
              effect: {
                friendshipDelta: scale(7),
                rivalryDelta: scale(10),
                affinityDelta: scale(6),
                minutesAdvance: 20,
                logOutcome: `Provocação amistosa elevou a rivalidade esportiva com Clark Kenny!`,
              },
              responseLines: [
                {
                  speakerId: target.id,
                  expression: 'surpreso',
                  text: `Ei!! O VX te contou a história dos óculos, né?! Haha, agora você me obrigou a levar nosso próximo duelo a sério, ${hero}!`,
                },
              ],
            },
          ],
        },
      ],
    };
  }

  // Signature VX (Jonathan) dialogue — strategic, confident, competitive, best friend of Clark Kenny
  if (target.id === 'vx') {
    return {
      id: `chat_vx_${day}_${minuteOfDay}`,
      title: `Conversa com VX (Jonathan)`,
      spotId,
      primaryCharacterId: target.id,
      lines: [
        {
          speakerId: target.id,
          expression: rel.rivalidade >= 50 ? 'determinado' : 'confiante',
          text:
            rel.amizade >= 50
              ? `E aí, ${hero}. Acabei de sair de um treino pesado com o Clark — o cara tem força absurda, mas esquece que técnica vence força bruta. E você, evoluiu esse ${heroPowerName}?`
              : `Então você é ${hero}. Meu nome é Jonathan, mas todo mundo aqui me chama de VX. Acabei de chegar na ilha, mas já percebi quem realmente entende de combate aqui.`,
          choices: [
            {
              id: 'vx_strategy',
              label: 'Debater combinações elementais e leitura tática',
              hint: '+Amizade · +Conhecimento Estratégico',
              effect: {
                friendshipDelta: scale(9),
                trustDelta: scale(6),
                knowledgeCategory: 'estrategico',
                knowledgeGain: 4,
                xpGain: 30,
                minutesAdvance: 30,
                energyDelta: -6,
                discoverFact: {
                  targetId: 'vx',
                  fact: 'Acredita que inteligência e domínio técnico superam força bruta.',
                },
                logOutcome: `Você debateu tática avançada com VX (+Conhecimento Estratégico).`,
              },
              responseLines: [
                {
                  speakerId: target.id,
                  expression: 'feliz',
                  text: `Haha, gostei do raciocínio! Fogo aquece o ar, água conduz pressão e terra fecha a fuga. Você pensa rápido, ${hero} — isso é raro por aqui.`,
                },
              ],
            },
            {
              id: 'vx_challenge',
              label: 'Desafiar VX para medir os quatro elementos na Arena 3D',
              hint: '+Rivalidade · Duelo 3D',
              effect: {
                friendshipDelta: scale(5),
                rivalryDelta: scale(11),
                minutesAdvance: 45,
                energyDelta: -15,
                startDuel: {
                  opponentId: target.id,
                  arenaId: spotArenaId,
                  context: 'rival',
                  label: 'Duelo Tático contra VX',
                },
                logOutcome: `Você desafiou VX para um duelo tático 3D!`,
              },
              responseLines: [
                {
                  speakerId: target.id,
                  expression: 'determinado',
                  text: `Adoro quando alguém não foge da raia. Vem com tudo — quero ver quanto tempo você aguenta os quatro elementos em sequência!`,
                },
              ],
            },
            {
              id: 'vx_clark',
              label: 'Perguntar sobre a amizade dele com Clark Kenny',
              hint: '+Amizade · Descoberta',
              effect: {
                friendshipDelta: scale(7),
                affinityDelta: scale(6),
                minutesAdvance: 20,
                discoverFact: {
                  targetId: 'vx',
                  fact: 'Melhor amigo e maior parceiro de treino competitivo de Clark Kenny.',
                },
                logOutcome: `VX contou sobre os treinos competitivos ao lado de Clark Kenny.`,
              },
              responseLines: [
                {
                  speakerId: target.id,
                  expression: 'confiante',
                  text: `O Clark? Cheguei na ilha e no segundo dia já estávamos disputando quem terminava o circuito primeiro. Ele é barulhento, mas é o cara mais leal que você vai encontrar aqui.`,
                },
              ],
            },
          ],
        },
      ],
    };
  }

  // Signature William Duarte (arrogant rival)
  if (target.id === 'william_duarte') {
    return {
      id: `chat_william_${day}_${minuteOfDay}`,
      title: `Encontro com William Duarte`,
      spotId,
      primaryCharacterId: target.id,
      lines: [
        {
          speakerId: target.id,
          expression: rel.amizade < 0 ? 'irritado' : 'confiante',
          text:
            rel.amizade >= 40
              ? `Hmpf... tenho que reconhecer, ${hero}, você não é tão medíocre quanto o resto dessa turma. Ainda assim, o topo do ranking pertence às minhas sombras.`
              : `Olha só quem resolveu aparecer... ${hero}. Ainda tentando provar que seu ${heroPowerName} merece dividir a mesma arena que eu?`,
          choices: [
            {
              id: 'william_duel',
              label: 'Aceitar a provocação e resolver na Arena 3D',
              hint: '+Rivalidade · Duelo 3D',
              effect: {
                rivalryDelta: scale(12),
                friendshipDelta: scale(3),
                energyDelta: -15,
                minutesAdvance: 45,
                startDuel: {
                  opponentId: target.id,
                  arenaId: spotArenaId,
                  context: 'rival',
                  label: 'Duelo de Rivalidade contra William Duarte',
                },
              },
              responseLines: [
                {
                  speakerId: target.id,
                  expression: 'determinado',
                  text: `Excelente! Vou te mostrar na prática a diferença entre ambição comum e supremacia absoluta.`,
                },
              ],
            },
            {
              id: 'william_respect',
              label: 'Elogiar a precisão das sombras sem baixar a cabeça',
              hint: '+Amizade · +Rivalidade saudável',
              effect: {
                friendshipDelta: scale(8),
                rivalryDelta: scale(5),
                trustDelta: scale(5),
                minutesAdvance: 20,
              },
              responseLines: [
                {
                  speakerId: target.id,
                  expression: 'surpreso',
                  text: `...Você tem nervos frios, admito. Poucos elogiam meu poder sem tremer ou bajular. Talvez você realmente dê uma boa luta no próximo torneio.`,
                },
              ],
            },
            {
              id: 'william_ignore',
              label: 'Sorrir com calma e seguir seu caminho',
              hint: '+Autocontrole · +15 min',
              effect: {
                rivalryDelta: scale(4),
                minutesAdvance: 15,
              },
              responseLines: [
                {
                  speakerId: target.id,
                  expression: 'irritado',
                  text: `Tsc! Fica tranquilo — no torneio acadêmico você não vai poder fugir desse confronto.`,
                },
              ],
            },
          ],
        },
      ],
    };
  }

  // Personality-driven rich conversation for ALL other 39 characters (including all 13 heroines, Prof. Jack, Morkai, Mistushi, Maike, Lucio, etc.)
  const openingByStyle: Record<typeof meta.speechStyle, { expr: VnExpression; text: string }> = {
    estrategico: {
      expr: 'confiante',
      text: `${hero}, observei o padrão de treinamento hoje. Se combinarmos leitura tática com o meu ${powerName}, podemos evoluir muito mais rápido para o próximo torneio.`,
    },
    arrogante: {
      expr: 'confiante',
      text: `Não esperava te ver por aqui, ${hero}. Meu ${powerName} já está um nível acima da média da turma — quer testar se consegue acompanhar?`,
    },
    energetico: {
      expr: 'feliz',
      text: `E aí, ${hero}!! Energia lá no alto hoje! Tava treinando meu ${powerName} e pensei: nada melhor do que trocar uma ideia ou cair pra um sparring agora!`,
    },
    frio: {
      expr: 'neutro',
      text: `${hero}. Estou concentrado em refinar meu ${powerName}. Se tiver algo produtivo para discutir — estudos ou estratégia — estou ouvindo.`,
    },
    explosivo: {
      expr: 'determinado',
      text: `Finalmente alguém com cara de quem aguenta uma luta de verdade! ${hero}, ficar parado me dá nos nervos — bora botar esse ${powerName} pra esquentar!`,
    },
    timido: {
      expr: 'surpreso',
      text: `O-oi, ${hero}! Que bom ver você por aqui... eu estava tentando praticar meu ${powerName} sem atrapalhar ninguém. Quer conversar um pouquinho?`,
    },
    gentil: {
      expr: 'feliz',
      text: `Olá, ${hero}! Que bom encontrar você aqui. Como estão suas aulas e seu descanso? Se precisar conversar ou treinar junto, pode contar comigo.`,
    },
    misterioso: {
      expr: 'neutro',
      text: `Curioso encontrarmos o mesmo caminho hoje, ${hero}. O ambiente aqui ressoa bem com o meu ${powerName}... o que você procura nesta parte da ilha?`,
    },
    elegante: {
      expr: 'confiante',
      text: `Boa hora para nos encontrarmos, ${hero}. Estava aprimorando a precisão do meu ${powerName} — aprecio conversas com quem busca excelência.`,
    },
    protetor: {
      expr: 'feliz',
      text: `Fala, ${hero}! Tudo tranquilo por aí? Se algum treino pesado estiver te dando trabalho, lembra que estamos aqui pra apoiar uns aos outros.`,
    },
    brincalhao: {
      expr: 'feliz',
      text: `Haha, olha quem apareceu! ${hero}, eu tava justamente pensando em inventar um desafio maluco com meu ${powerName} — topa entrar nessa?`,
    },
    caotico: {
      expr: 'determinado',
      text: `HEHEHE! ${hero.toUpperCase()}!! Meu ${powerName} tá coçando pra entrar em ação! Vamos correr pela ilha ou cair na porrada agora mesmo?!`,
    },
    mentor: {
      expr: 'confiante',
      text: `E aí, ${hero}! Vejo que está explorando bem a ilha. Lembre-se: conhecimento acadêmico e domínio emocional valem tanto quanto poder bruto. Como posso te orientar hoje?`,
    },
  };

  const opening = openingByStyle[meta.speechStyle];
  const isRomanceEligible = meta.romanceEligible;

  return {
    id: `chat_${target.id}_${day}_${minuteOfDay}`,
    title: `Conversa com ${target.name}`,
    spotId,
    primaryCharacterId: target.id,
    lines: [
      {
        speakerId: target.id,
        expression: opening.expr,
        text: opening.text,
        choices: [
          {
            id: 'chat_deep',
            label: isRomanceEligible
              ? `Conversar com carinho e elogiar o jeito único de ${shortName(target.name)}`
              : `Conversar sobre objetivos, história pessoal e táticas`,
            hint: isRomanceEligible
              ? '+Amizade · +Interesse Romântico'
              : '+Amizade · +Confiança',
            effect: {
              friendshipDelta: scale(7),
              trustDelta: scale(6),
              affinityDelta: scale(6),
              romanceDelta: isRomanceEligible ? scale(7) : 0,
              minutesAdvance: 25,
              energyDelta: -4,
              discoverFact: {
                targetId: target.id,
                fact: `Domina ${powerName} com estilo ${meta.speechStyle}.`,
              },
              logOutcome: `Conversa proveitosa com ${target.name}.`,
            },
            responseLines: [
              {
                speakerId: target.id,
                expression: isRomanceEligible
                  ? rel.interesseRomantico >= 35
                    ? 'corada'
                    : 'feliz'
                  : 'feliz',
                text: isRomanceEligible
                  ? rel.interesseRomantico >= 35
                    ? `V-você sempre diz coisas que me deixam sem jeito, ${hero}... obrigada! Adoro conversar assim com você.`
                    : `Obrigada, ${hero}! É muito bom sentir que você realmente presta atenção no que eu digo.`
                  : `Gostei da conversa, ${hero}. É raro achar alguém na Academia Nexus que realmente escuta e troca ideias de verdade.`,
              },
            ],
          },
          {
            id: 'chat_study',
            label: `Estudar juntos e trocar dicas sobre ${powerName}`,
            hint: '+Conhecimento · +Amizade · +XP',
            effect: {
              friendshipDelta: scale(6),
              trustDelta: scale(4),
              knowledgeCategory: 'outrosPoderes',
              knowledgeGain: 4,
              xpGain: 32,
              masteryGain: 3,
              minutesAdvance: 40,
              energyDelta: -10,
              logOutcome: `Sessão de estudo em dupla com ${target.name} (+Conhecimento de Outros Poderes).`,
            },
            responseLines: [
              {
                speakerId: target.id,
                expression: 'confiante',
                text: `Anotado! Explicar o funcionamento do meu ${powerName} para você me ajudou a enxergar novas aberturas também. Excelente estudo, ${hero}!`,
              },
            ],
          },
          {
            id: 'chat_spar',
            label: `Convidar ${shortName(target.name)} para um duelo amistoso 3D`,
            hint: '+Rivalidade · +XP · Combate 3D',
            effect: {
              friendshipDelta: scale(4),
              rivalryDelta: scale(8),
              energyDelta: -14,
              minutesAdvance: 45,
              startDuel: {
                opponentId: target.id,
                arenaId: spotArenaId,
                context: 'spar',
                label: `Sparring 3D contra ${target.name}`,
              },
              logOutcome: `Duelo amistoso 3D iniciado contra ${target.name}.`,
            },
            responseLines: [
              {
                speakerId: target.id,
                expression: 'determinado',
                text: `Fechado, ${hero}! Vou dar o meu melhor com ${powerName} — vamos ver o quanto evoluímos!`,
              },
            ],
          },
          {
            id: 'chat_bye',
            label: 'Despedir-se rapidamente (+10 min)',
            hint: 'Sem custo de energia',
            effect: {
              friendshipDelta: scale(2),
              minutesAdvance: 10,
            },
            responseLines: [
              {
                speakerId: target.id,
                expression: 'neutro',
                text: `Nos vemos pelo campus, ${hero}! Bom treino por aí.`,
              },
            ],
          },
        ],
      },
    ],
  };
}

export function buildGiftReactionScene(
  target: StudentRecord,
  gift: GiftItemDef,
  spotId: IslandSpotId,
): VnScene {
  const meta = getStudentMeta(target.id);
  const liked = gift.tags.some((t) => meta.likedGiftTags.includes(t));
  const disliked = !liked && gift.tags.some((t) => meta.dislikedGiftTags.includes(t));
  const isRomance = meta.romanceEligible;

  return {
    id: `gift_${target.id}_${gift.id}_${Date.now()}`,
    title: `Presente para ${target.name}`,
    spotId,
    primaryCharacterId: target.id,
    lines: [
      {
        speakerId: 'narrador',
        text: `Você entrega "${gift.name}" para ${target.name}.`,
      },
      {
        speakerId: target.id,
        expression: liked ? (isRomance ? 'emocionada' : 'feliz') : disliked ? 'surpreso' : 'feliz',
        text: liked
          ? isRomance
            ? `Nossa... como você sabia que eu adorava isso?! Você realmente lembra dos meus gostos... muito obrigada!`
            : `Caramba, acertou em cheio! "${gift.name}" é exatamente o tipo de coisa que eu curto. Valeu demais!`
          : disliked
          ? `Ah... obrigado pelo gesto. Não é muito o meu estilo habitual, mas aprecio você ter lembrado de mim.`
          : `Que legal da sua parte! Obrigado pelo presente — vou guardar com carinho.`,
        effect: {
          friendshipDelta: liked ? 12 : disliked ? 1 : 6,
          trustDelta: liked ? 8 : 3,
          romanceDelta: isRomance ? (liked ? 10 : disliked ? 0 : 4) : 0,
          minutesAdvance: 15,
          discoverFact: liked
            ? { targetId: target.id, fact: `Adorou receber "${gift.name}".` }
            : undefined,
          logOutcome: `${target.name} ${liked ? 'adorou' : 'recebeu'} o presente "${gift.name}".`,
        },
      },
    ],
  };
}

export function buildPostDuelReactionScene(
  protagonist: StudentRecord,
  opponent: StudentRecord,
  result: StoryDuelResult,
  spotId: IslandSpotId,
): VnScene {
  const meta = getStudentMeta(opponent.id);
  const hero = shortName(protagonist.name);
  const won = result.protagonistWon;
  const highArrogance = meta.personality.arrogancia >= 65;

  const reactionText = won
    ? highArrogance
      ? `Tsc...! Admito que você me pegou desprevenido nessa, ${hero}. Não ache que vai repetir isso fácil na próxima — vou treinar o dobro!`
      : `Que luta incrível, ${hero}! Sua leitura de combate evoluiu muito. Você mereceu totalmente essa vitória!`
    : highArrogance
    ? `Haha! Como eu disse, ${hero} — ainda falta um pouco para alcançar meu nível. Mas gostei da coragem de me enfrentar!`
    : `Boa luta, ${hero}! Você me pressionou bastante. Vamos continuar treinando juntos para ficarmos ainda mais fortes!`;

  return {
    id: `post_duel_${opponent.id}_${Date.now()}`,
    title: `Pós-Duelo · ${result.request.label}`,
    spotId,
    primaryCharacterId: opponent.id,
    lines: [
      {
        speakerId: 'narrador',
        text: won
          ? `Vitória de ${protagonist.name} sobre ${opponent.name} (${result.reason})! A plateia reage ao desfecho do combate.`
          : `${opponent.name} venceu o confronto (${result.reason}). Mesmo na derrota, a experiência fortalece sua leitura de combate.`,
      },
      {
        speakerId: opponent.id,
        expression: won ? (highArrogance ? 'irritado' : 'surpreso') : highArrogance ? 'confiante' : 'feliz',
        text: reactionText,
        effect: {
          friendshipDelta: won ? (highArrogance ? 2 : 7) : 5,
          rivalryDelta: 8,
          trustDelta: 4,
          xpGain: won ? 65 : 35,
          masteryGain: won ? 5 : 3,
          knowledgeCategory: 'combate',
          knowledgeGain: won ? 5 : 3,
          reputationDelta: won ? 18 : 6,
        },
      },
    ],
  };
}
