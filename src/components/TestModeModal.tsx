import React from 'react';
import { Activity, ArrowLeft, BookOpen, Dumbbell, Flame, Magnet, Sparkles, Zap } from 'lucide-react';

interface TestModeModalProps {
  onOpenAnimationLab: () => void;
  onOpenNexusFusion: () => void;
  onOpenRaijinViewer: () => void;
  onOpenPedroLViewer: () => void;
  onOpenClarkViewer: () => void;
  onOpenMaikeViewer: () => void;
  onOpenMorkaiViewer: () => void;
  onOpenCatalog: () => void;
  onBack: () => void;
}

export const TestModeModal: React.FC<TestModeModalProps> = ({
  onOpenAnimationLab,
  onOpenNexusFusion,
  onOpenRaijinViewer,
  onOpenPedroLViewer,
  onOpenClarkViewer,
  onOpenMaikeViewer,
  onOpenMorkaiViewer,
  onOpenCatalog,
  onBack,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#070a12]/94 p-3 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden border border-slate-700 bg-[#0d1320] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-display text-base font-black tracking-wider text-sky-300 uppercase sm:text-lg">
              Modo Teste — Laboratório 3D &amp; Enciclopédia
            </h2>
            <p className="text-xs text-slate-400">
              Inspecione modelos 3D, teste habilidades, física de óculos, transformações e consulte os 200 poderes.
            </p>
          </div>
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 border border-slate-700 bg-[#141d2e] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400 hover:text-white whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao Menu
          </button>
        </div>

        {/* Dedicated 3D Lab & Encyclopedia Test Stations */}
        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2 sm:p-5">
          <button
            onClick={onOpenAnimationLab}
            className="flex flex-col items-start justify-between gap-3 border-2 border-purple-400/90 bg-gradient-to-r from-[#140a21] via-[#10182b] to-[#1e0a16] p-4 text-left transition-colors hover:border-purple-300 hover:from-[#1d0e30] hover:to-[#2b0d1f] sm:col-span-2"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center border border-purple-300 bg-gradient-to-br from-purple-600 to-rose-600 text-white">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-sm font-extrabold text-purple-200">
                  Laboratório de Animações 3D — Nexus Animation System 2.0 (Malakor)
                </div>
                <div className="text-[11px] text-rose-300">
                  UAL1_Standard.glb · Retargeting 51 Ossos · Modo História · Combos 1/2/3 · 4 Braços + Fumaça · Esqueleto &amp; Lua Vermelha
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-200">
              Inspecione Malakor Humano e Malakor Transformado (4 braços) em 360° e Close Rosto, teste todas as animações reais retargetadas, os 3 combos de boxe, a suíte exclusiva de 4 braços com fumaça na boca, as 12 expressões faciais, SkeletonHelper, Transformação Completa (15s) e o modo de segurança Fallback.
            </p>
          </button>

          <button
            onClick={onOpenNexusFusion}
            className="flex flex-col items-start justify-between gap-3 border-2 border-amber-400/90 bg-gradient-to-r from-[#1a0a0d] via-[#1b1024] to-[#1a0f08] p-4 text-left transition-colors hover:border-amber-300 hover:from-[#260d12] hover:to-[#29170a] sm:col-span-2"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center border border-amber-300 bg-gradient-to-br from-red-600 to-amber-500 text-white">
                <Flame className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-sm font-extrabold text-amber-200">
                  Nascimento de Nexus — Cinemática Especial de Fusão 3D (45s)
                </div>
                <div className="text-[11px] text-red-300">
                  6 Demônios Primordiais · Arena Ritual · 6 Feixes · Esqueleto 4,20 m · Classe Absoluta · Qualidade Cinematográfica
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-200">
              Assista em tempo real à fusão de Gorath, Ignar, Zephyros, Thalass, Raikron e Sylvar no núcleo negro subterrâneo até o despertar completo de Nexus, o Demônio da Convergência.
            </p>
          </button>

          <button
            onClick={onOpenRaijinViewer}
            className="flex flex-col items-start justify-between gap-3 border border-sky-400/90 bg-[#08172b] p-4 text-left transition-colors hover:border-cyan-300 hover:bg-[#0d2240] sm:col-span-2"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center border border-cyan-300/80 bg-[#147CFF] text-white">
                <Zap className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-sm font-extrabold text-white">
                  Raijin 3D — Dragão Celestial do Trovão (Miguel Torres)
                </div>
                <div className="text-[11px] text-sky-300">
                  200 m · 134 Ossos · Câmeras 360°, Boca 80°, Voo, Rugido, Mergulho &amp; Anatomia Sem Efeitos
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Valide isoladamente o novo modelo 3D de Raijin em vista frontal, lateral, traseira, superior e close da cabeça, alternando entre boca aberta/fechada, animações de voo/rugido/mergulho/formação e ativando ou desativando os efeitos elétricos.
            </p>
          </button>

          <button
            onClick={onOpenPedroLViewer}
            className="flex flex-col items-start justify-between gap-3 border border-cyan-400/85 bg-[#0a1828] p-4 text-left transition-colors hover:border-amber-400 hover:bg-[#0f243b] sm:col-span-2"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center border border-amber-400/80 bg-cyan-600 text-white">
                <Magnet className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-sm font-extrabold text-white">
                  Pedro L 3D — Magnetismo (Estilo Storm 3)
                </div>
                <div className="text-[11px] text-cyan-300">
                  1,83 m · 78 kg · Nv. 1–100 · Armadura, 100 Esferas Incandescentes, Planetário &amp; Exportar .GLB
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Inspecione Pedro L em 360° com cel-shading anime, olhos pretos em todos os níveis, 8 expressões faciais, Voo, Escudo Magnético, Ponta de Ferro Líquido em morph real, Armadura Magnética, Esferas Incandescentes, Domínio Urbano e Soberania Planetária.
            </p>
          </button>

          <button
            onClick={onOpenClarkViewer}
            className="flex flex-col items-start justify-between gap-3 border border-[#C51B2D]/80 bg-[#1b0e14] p-4 text-left transition-colors hover:border-amber-400 hover:bg-[#261119]"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center border border-amber-400/70 bg-[#C51B2D] text-white">
                <Dumbbell className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-sm font-extrabold text-white">
                  Clark Kenny 3D — Superforça
                </div>
                <div className="text-[11px] text-amber-300">
                  1,90 m · 500 kg até 1.000 toneladas · Óculos 3D
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Teste as 13 expressões faciais, física de dano/queda/estilhaçamento dos óculos, levantamento de objetos até 1.000 toneladas e todas as 6 habilidades físicas.
            </p>
          </button>

          <button
            onClick={onOpenMaikeViewer}
            className="flex flex-col items-start justify-between gap-3 border border-purple-500/75 bg-[#130e20] p-4 text-left transition-colors hover:border-fuchsia-400 hover:bg-[#1c1330]"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center border border-emerald-400/70 bg-purple-700 text-white">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-sm font-extrabold text-white">
                  Maike &amp; Nhar&apos;Zul 3D
                </div>
                <div className="text-[11px] text-emerald-300">
                  Domínio Dimensional (???) · Titã de 5,00 m
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Inspecione Maike humano e a transformação colossal do Titã do Vazio Nhar&apos;Zul, intangibilidade, arsenal dimensional e animações especiais.
            </p>
          </button>

          <button
            onClick={onOpenMorkaiViewer}
            className="flex flex-col items-start justify-between gap-3 border border-orange-500/70 bg-[#1a1210] p-4 text-left transition-colors hover:border-amber-400 hover:bg-[#251814]"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center border border-orange-400/70 bg-orange-600 text-white">
                <Flame className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-sm font-extrabold text-white">
                  Morkai &amp; Kaiju Elétrico 3D
                </div>
                <div className="text-[11px] text-orange-300">
                  6 Formas Evolutivas · Mega Evolução (4,50 m)
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Visualize todas as formas evolutivas do Kaiju elétrico de Morkai em 360°, testes de escala comparada e golpes de relâmpago.
            </p>
          </button>

          <button
            onClick={onOpenCatalog}
            className="flex flex-col items-start justify-between gap-3 border border-sky-500/65 bg-[#0e1726] p-4 text-left transition-colors hover:border-sky-300 hover:bg-[#132035]"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center border border-sky-400/70 bg-sky-700 text-white">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-sm font-extrabold text-white">
                  Catálogo dos 200 Poderes
                </div>
                <div className="text-[11px] text-sky-300">
                  Raridades, Técnicas, Fraquezas &amp; Evoluções
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Consulte todos os poderes despertos da Academia Nexus com filtros por raridade, arquétipo e descrições completas das técnicas.
            </p>
          </button>
        </div>
      </div>
    </div>
  );
};
