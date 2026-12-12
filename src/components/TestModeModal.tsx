import React from 'react';
import { ArrowLeft, BookOpen, Dumbbell, Flame, Sparkles } from 'lucide-react';

interface TestModeModalProps {
  onOpenClarkViewer: () => void;
  onOpenMaikeViewer: () => void;
  onOpenMorkaiViewer: () => void;
  onOpenCatalog: () => void;
  onBack: () => void;
}

export const TestModeModal: React.FC<TestModeModalProps> = ({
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

        {/* 4 Dedicated Test Stations */}
        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2 sm:p-5">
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
