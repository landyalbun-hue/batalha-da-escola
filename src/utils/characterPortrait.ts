import { PowerArchetype, PowerDefinition, StudentRecord } from '../types/game';
import vxOfficialPortraitUrl from '../assets/images/vx_official_portrait_1797476793198.jpg';
import { isPrimordialDemonId } from '../engine/primordialDemonsData';
import { getPrimordialDemonPortraitDataUrl } from './primordialPortraits';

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
 * Official high-detail anime character portraits for all 41 Academia Nexus fighters.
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
  vx: vxOfficialPortraitUrl,
  gorath: '/assets/aistudio/file_00000000cdd0820eaca5a49733ddeb62_9eabd754.png',
  ignar: '/assets/aistudio/file_000000004f0c820e8cb0ec1ba3e9811f_020f5cbb.png',
  zephyros: '/assets/aistudio/file_00000000d06c820eae0c046f43718c52_d93be121.png',
  thalass: '/assets/aistudio/file_000000007090820eb65711b871939117_890b6dbd.png',
  raikron: '/assets/aistudio/file_00000000f200820eb5e6e0125372173b_3a9d3e0a.png',
  sylvar: '/assets/aistudio/file_00000000dedc820ea1c826375e9b4d68_66423eba.png',
  nexus: '/assets/aistudio/file_0000000073bc820e99b502c2cd089f9c_4d78d387.png',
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
  if (isPrimordialDemonId(student.id)) {
    const demonPortrait = getPrimordialDemonPortraitDataUrl(student.id, 'neutro');
    if (demonPortrait) return demonPortrait;
  }

  const v = student.visual;
  const key = [
    student.id,
    v.skinHex,
    v.hairStyle,
    v.hairHex,
    v.eyeHex || '#1d4ed8',
    v.accessory || 'none',
    v.outfitStyle,
    v.primaryHex,
    v.secondaryHex,
    v.accentHex,
    v.genderFrame,
    power.colorHex,
  ].join('|');
  const cached = portraitCache.get(key);
  if (cached) return cached;

  const size = 224;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Dramatic anime aura backdrop
  const bg = ctx.createRadialGradient(size * 0.5, size * 0.42, 14, size * 0.5, size * 0.52, size * 0.8);
  bg.addColorStop(0, shadeHex(power.colorHex, 0.72));
  bg.addColorStop(0.45, '#131826');
  bg.addColorStop(1, '#07090f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle diagonal energy streaks
  ctx.save();
  ctx.strokeStyle = power.colorHex;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 3;
  for (let i = -2; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 42, size);
    ctx.lineTo(i * 42 + 88, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Back hair layer for long styles
  ctx.fillStyle = shadeHex(v.hairHex, 0.82);
  if (v.hairStyle === 'long_straight' || v.hairStyle === 'shoulder_wave') {
    ctx.beginPath();
    ctx.ellipse(size * 0.5, size * 0.58, 56, 72, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.hairStyle === 'ponytail') {
    ctx.beginPath();
    ctx.ellipse(size * 0.66, size * 0.56, 22, 54, 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (v.hairStyle === 'twin_buns') {
    ctx.beginPath();
    ctx.arc(size * 0.27, size * 0.26, 20, 0, Math.PI * 2);
    ctx.arc(size * 0.73, size * 0.26, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shoulders & Uniform torso
  ctx.fillStyle = v.primaryHex;
  ctx.beginPath();
  ctx.moveTo(24, size);
  ctx.quadraticCurveTo(38, size * 0.73, size * 0.5, size * 0.7);
  ctx.quadraticCurveTo(size - 38, size * 0.73, size - 24, size);
  ctx.closePath();
  ctx.fill();

  // Inner shirt / collar V
  ctx.fillStyle = v.secondaryHex;
  ctx.beginPath();
  ctx.moveTo(size * 0.37, size * 0.73);
  ctx.lineTo(size * 0.5, size * 0.94);
  ctx.lineTo(size * 0.63, size * 0.73);
  ctx.closePath();
  ctx.fill();

  // Uniform accent trim / tie
  ctx.fillStyle = v.accentHex;
  ctx.fillRect(size * 0.48, size * 0.76, size * 0.04, size * 0.2);
  ctx.strokeStyle = v.accentHex;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(size * 0.36, size * 0.74);
  ctx.lineTo(size * 0.5, size * 0.93);
  ctx.lineTo(size * 0.64, size * 0.74);
  ctx.stroke();

  // Neck
  ctx.fillStyle = shadeHex(v.skinHex, 0.88);
  ctx.fillRect(size * 0.43, size * 0.6, size * 0.14, size * 0.16);

  // Scarf accessory around neck
  if (v.accessory === 'scarf') {
    ctx.fillStyle = v.accentHex;
    ctx.fillRect(size * 0.34, size * 0.68, size * 0.32, 18);
    ctx.fillRect(size * 0.54, size * 0.72, 18, 46);
  }

  // Anime face silhouette
  ctx.fillStyle = v.skinHex;
  ctx.beginPath();
  ctx.moveTo(size * 0.31, size * 0.38);
  ctx.quadraticCurveTo(size * 0.31, size * 0.58, size * 0.5, size * 0.65);
  ctx.quadraticCurveTo(size * 0.69, size * 0.58, size * 0.69, size * 0.38);
  ctx.quadraticCurveTo(size * 0.69, size * 0.21, size * 0.5, size * 0.21);
  ctx.quadraticCurveTo(size * 0.31, size * 0.21, size * 0.31, size * 0.38);
  ctx.fill();

  // Earrings accessory
  if (v.accessory === 'earrings') {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(size * 0.3, size * 0.52, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(size * 0.7, size * 0.52, 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Eyes
  const eyeColor = v.eyeHex || '#1d4ed8';
  for (const side of [-1, 1]) {
    const ex = size * 0.5 + side * 19;
    const ey = size * 0.445;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(ex, ey, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 2, ey - 2, 1.7, 0, Math.PI * 2);
    ctx.fill();
    // Upper lash & brow
    ctx.strokeStyle = '#0b0e14';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ex - 11, ey - 4);
    ctx.quadraticCurveTo(ex, ey - 9, ex + 11, ey - 4);
    ctx.stroke();
    ctx.strokeStyle = v.hairHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ex - 11, ey - 13);
    ctx.lineTo(ex + 10, ey - 11);
    ctx.stroke();
  }

  // Nose & confident anime mouth
  ctx.fillStyle = shadeHex(v.skinHex, 0.78);
  ctx.fillRect(size * 0.495, size * 0.49, 2.5, 8);
  ctx.strokeStyle = v.genderFrame === 'feminine' ? '#9f4f58' : '#5e352b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(size * 0.44, size * 0.575);
  ctx.quadraticCurveTo(size * 0.5, size * 0.595, size * 0.56, size * 0.57);
  ctx.stroke();

  // Glasses / Sunglasses accessory
  if (v.accessory === 'sunglasses' || v.accessory === 'glasses') {
    const isDark = v.accessory === 'sunglasses';
    ctx.fillStyle = isDark ? 'rgba(9,13,22,0.92)' : 'rgba(186,230,253,0.28)';
    ctx.strokeStyle = isDark ? '#111827' : '#d4af37';
    ctx.lineWidth = 3;
    ctx.fillRect(size * 0.34, size * 0.41, 30, 16);
    ctx.strokeRect(size * 0.34, size * 0.41, 30, 16);
    ctx.fillRect(size * 0.525, size * 0.41, 30, 16);
    ctx.strokeRect(size * 0.525, size * 0.41, 30, 16);
    ctx.beginPath();
    ctx.moveTo(size * 0.475, size * 0.44);
    ctx.lineTo(size * 0.525, size * 0.44);
    ctx.stroke();
  }

  // Front hair & stylized spikes/bangs
  ctx.fillStyle = v.hairHex;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.31, 47, Math.PI * 0.92, Math.PI * 2.08);
  ctx.fill();

  if (v.hairStyle === 'spiky' || v.hairStyle === 'messy') {
    const tufts = [
      [0.28, 0.25, 0.2, 0.14],
      [0.39, 0.2, 0.35, 0.08],
      [0.52, 0.19, 0.54, 0.07],
      [0.65, 0.22, 0.74, 0.11],
      [0.73, 0.29, 0.83, 0.22],
    ];
    for (const [x1, y1, tx, ty] of tufts) {
      ctx.beginPath();
      ctx.moveTo(size * (x1 - 0.06), size * (y1 + 0.05));
      ctx.lineTo(size * tx, size * ty);
      ctx.lineTo(size * (x1 + 0.06), size * (y1 + 0.05));
      ctx.closePath();
      ctx.fill();
    }
  }
  if (v.hairStyle !== 'buzz' && v.hairStyle !== 'slick_back') {
    // Bangs strands over forehead
    ctx.beginPath();
    ctx.moveTo(size * 0.32, size * 0.28);
    ctx.lineTo(size * 0.37, size * 0.4);
    ctx.lineTo(size * 0.44, size * 0.32);
    ctx.lineTo(size * 0.51, size * 0.41);
    ctx.lineTo(size * 0.58, size * 0.32);
    ctx.lineTo(size * 0.65, size * 0.39);
    ctx.lineTo(size * 0.69, size * 0.28);
    ctx.closePath();
    ctx.fill();
  }

  // Headband accessory
  if (v.accessory === 'headband') {
    ctx.fillStyle = v.accentHex;
    ctx.fillRect(size * 0.29, size * 0.29, size * 0.42, 13);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(size * 0.42, size * 0.305, size * 0.16, 9);
  }

  // Subtle gold inner rim
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  const url = canvas.toDataURL('image/png');
  portraitCache.set(key, url);
  return url;
}
