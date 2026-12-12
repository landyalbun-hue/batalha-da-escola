import { PowerArchetype, PowerDefinition, StudentRecord } from '../types/game';

export const POWER_ARCHETYPE_LABELS: Record<PowerArchetype, string> = {
  melee_enhance: 'Combate Físico',
  projectile: 'Projétil / Energia',
  area_control: 'Controle de Área',
  stealth_mobility: 'Mobilidade / Furtivo',
  defensive_shield: 'Defesa / Barreira',
  mental_disrupt: 'Mental / Ilusão',
  terrain_prop: 'Terreno / Objetos',
  time_prob: 'Tempo / Destino',
  summon_clone: 'Invocação / Clone',
  absorption_regen: 'Absorção / Cura',
};

export const NEXUS_PORTRAIT_FRAME_URL = '/assets/ui/effects/portrait_frame.png';

/**
 * Official high-detail anime character portraits for all 40 Academia Nexus fighters.
 */
export const OFFICIAL_CHARACTER_PORTRAITS: Record<string, string> = {
  pedro_azevedo: '/assets/ui/portraits/01_Pedro_Azevedo_f70e371b.png',
  william_duarte: '/assets/ui/portraits/02_William_Duarte_62b473af.png',
  arthur_montenegro: '/assets/ui/portraits/03_Clark_Kenny_3ffd3357.png',
  helena_vasconcelos: '/assets/ui/portraits/04_Helena_Vasconcelos_1290c965.png',
  dante_ferreira: '/assets/ui/portraits/05_Dante_Ferreira_aea6bcc9.png',
  luna_martins: '/assets/ui/portraits/06_Luna_Martins_38692528.png',
  victor_almeida: '/assets/ui/portraits/07_Victor_Almeida_9c6831af.png',
  sofia_nakamura: '/assets/ui/portraits/08_Sofia_Nakamura_df339141.png',
  gabriel_rocha: '/assets/ui/portraits/09_Gabriel_Rocha_e93bf574.png',
  isadora_black: '/assets/ui/portraits/10_Isadora_Black_608accc9.png',
  miguel_torres: '/assets/ui/portraits/11_Miguel_Torres_f1d022e1.png',
  bianca_reis: '/assets/ui/portraits/12_Bianca_Reis_a6114f33.png',
  nicolas_sato: '/assets/ui/portraits/13_Nicolas_Sato_5651ad47.png',
  vitoria_campos: '/assets/ui/portraits/14_Vitoria_Campos_ee4cd636.png',
  rafael_mendes: '/assets/ui/portraits/15_Rafael_Mendes_8944cc70.png',
  alice_moura: '/assets/ui/portraits/16_Alice_Moura_8fd9e063.png',
  enzo_ribeiro: '/assets/ui/portraits/17_Enzo_Ribeiro_85724022.png',
  clara_fernandes: '/assets/ui/portraits/18_Clara_Fernandes_36f2534c.png',
  samuel_costa: '/assets/ui/portraits/19_Samuel_Costa_47afed6b.png',
  aurora_klein: '/assets/ui/portraits/20_Aurora_Klein_4e72034b.png',
  diego_lopes: '/assets/ui/portraits/21_Diego_Lopes_3af6ca59.png',
  maya_oliveira: '/assets/ui/portraits/22_Maya_Oliveira_36ad5631.png',
  leonardo_cruz: '/assets/ui/portraits/23_Leonardo_Cruz_357e10f4.png',
  yumi_tanaka: '/assets/ui/portraits/24_Yumi_Tanaka_427809f9.png',
  heitor_barbosa: '/assets/ui/portraits/25_Heitor_Barbosa_05c3db6f.png',
  serena_valente: '/assets/ui/portraits/26_Serena_Valente_03003a8e.png',
  theo_cardoso: '/assets/ui/portraits/27_Theo_Cardoso_6ba5b611.png',
  naomi_silva: '/assets/ui/portraits/28_Naomi_Silva_c5874d70.png',
  oliver_santos: '/assets/ui/portraits/29_Oliver_Santos_8be0e97e.png',
  akira_moretti: '/assets/ui/portraits/30_Akira_Moretti_01580ecc.png',
  luke: '/assets/ui/portraits/31_Luke_c9a43c42.png',
  bill: '/assets/ui/portraits/32_Bill_cc9a9a78.png',
  prof_jack: '/assets/ui/portraits/33_Prof_Jack_13b0d46e.png',
  lee_oito_portoes: '/assets/ui/portraits/34_Lee_c569ea6a.png',
  vilao_mahoraga: '/assets/ui/portraits/35_Malakor_cffa2bc8.png',
  brutus_colosso: '/assets/ui/portraits/36_Brutus_c5b6fffe.png',
  lucio_jonatham: '/assets/ui/portraits/37_Lucio_Jonatham_6b92e4dd.png',
  morkai: '/assets/ui/portraits/38_Morkai_b857c4bf.png',
  mistushi: '/assets/ui/portraits/39_Mistushi_1afed112.png',
  maike: '/assets/ui/portraits/40_Maike_8033ff82.png',
};

const portraitCache = new Map<string, string>();

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return hex;
  const r = Math.max(0, Math.min(255, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((num & 255) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Returns the official custom anime portrait PNG for every Academia Nexus character,
 * falling back to a procedural canvas portrait if an unmapped ID is ever passed.
 */
export function getCharacterPortraitDataUrl(student: StudentRecord, power: PowerDefinition): string {
  const official = OFFICIAL_CHARACTER_PORTRAITS[student.id];
  if (official) return official;

  const key = `${student.id}_${student.visual.hairHex}_${student.visual.primaryHex}_${power.colorHex}`;
  const cached = portraitCache.get(key);
  if (cached) return cached;

  const size = 144;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const v = student.visual;
  const bg = ctx.createRadialGradient(size * 0.5, size * 0.42, 10, size * 0.5, size * 0.5, size * 0.78);
  bg.addColorStop(0, shadeHex(power.colorHex, 0.55));
  bg.addColorStop(0.55, '#131926');
  bg.addColorStop(1, '#080b12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = v.primaryHex;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.92, 46, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = v.skinHex;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.48, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = v.hairHex;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.38, 33, Math.PI * 0.95, Math.PI * 0.05);
  ctx.fill();

  const url = canvas.toDataURL('image/png');
  portraitCache.set(key, url);
  return url;
}
