import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  FastForward,
  Heart,
  History,
  Play,
  Square,
  Swords,
  X,
} from 'lucide-react';
import { StudentRecord } from '../../types/game';
import {
  EXPRESSION_META,
  probeExternalExpressionAsset,
  resolveDynamicExpression,
  resolveVnPortrait,
} from '../../story/portraitManager';
import {
  RelationshipRecord,
  VnChoice,
  VnEffect,
  VnExpression,
  VnLine,
  VnScene,
} from '../../story/storyTypes';
import { getFriendshipTier, getRomanceStage } from '../../story/storySimulation';
import { getStudentMeta } from '../../story/studentPersonalities';
import { soundSynth } from '../../engine/soundSynth';

interface VisualNovelOverlayProps {
  scene: VnScene;
  students: StudentRecord[];
  protagonist: StudentRecord;
  relationships: Record<string, RelationshipRecord>;
  textSpeed: 'normal' | 'rapido' | 'instantaneo';
  autoPlay: boolean;
  onChangeTextSpeed: (speed: 'normal' | 'rapido' | 'instantaneo') => void;
  onToggleAutoPlay: () => void;
  onApplyEffect: (effect: VnEffect, primaryTargetId?: string) => void;
  onFinishScene: () => void;
}

interface HistoryEntry {
  speaker: string;
  text: string;
  expression?: string;
}

const PortraitStageCard: React.FC<{
  student: StudentRecord;
  expression: VnExpression;
  isActiveSpeaker: boolean;
  side: 'left' | 'right' | 'center';
  assetRevision: number;
}> = ({ student, expression, isActiveSpeaker, side, assetRevision }) => {
  const resolved = useMemo(
    () => resolveVnPortrait(student, expression),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [student, expression, assetRevision],
  );

  // Transparent anime cutout (VX official portraits) rising cleanly behind the dialogue frame
  if (resolved.isTransparentCutout) {
    return (
      <div
        className={`pointer-events-none relative flex flex-col items-center transition-all duration-200 ease-out ${
          isActiveSpeaker
            ? 'z-20 scale-100 opacity-100 translate-y-2'
            : 'z-10 scale-[0.92] opacity-55 translate-y-5 brightness-75'
        } ${side === 'left' ? '-ml-2 sm:ml-2' : side === 'right' ? '-mr-2 sm:mr-2' : ''}`}
      >
        <div className="relative flex h-56 items-end justify-center sm:h-72">
          <img
            key={`${student.id}_${expression}`}
            src={resolved.imageUrl}
            alt={`${student.name} (${resolved.expressionLabel})`}
            referrerPolicy="no-referrer"
            className="h-full w-auto max-w-[240px] object-contain object-bottom drop-shadow-[0_14px_30px_rgba(0,0,0,0.8)] transition-opacity duration-200 sm:max-w-[300px]"
            style={{ filter: resolved.filterCss }}
          />
        </div>
      </div>
    );
  }

  const auraGradient =
    resolved.auraType === 'pink'
      ? 'radial-gradient(circle at 50% 45%, rgba(244,114,182,0.22), transparent 70%)'
      : resolved.auraType === 'crimson'
      ? 'radial-gradient(circle at 50% 45%, rgba(239,68,68,0.2), transparent 70%)'
      : resolved.auraType === 'gold'
      ? 'radial-gradient(circle at 50% 45%, rgba(229,184,92,0.22), transparent 70%)'
      : resolved.auraType === 'blue'
      ? 'radial-gradient(circle at 50% 45%, rgba(96,165,250,0.18), transparent 70%)'
      : resolved.auraType === 'warm'
      ? 'radial-gradient(circle at 50% 45%, rgba(251,191,36,0.18), transparent 70%)'
      : 'none';

  return (
    <div
      className={`pointer-events-none relative flex flex-col items-center transition-all duration-200 ease-out ${
        isActiveSpeaker
          ? 'z-20 scale-100 opacity-100 translate-y-1'
          : 'z-10 scale-[0.91] opacity-50 translate-y-4 brightness-75'
      } ${side === 'left' ? 'sm:ml-2' : side === 'right' ? 'sm:mr-2' : ''}`}
    >
      <div
        className="relative h-48 w-40 overflow-hidden rounded-t-2xl border border-b-0 bg-[#0d1220] shadow-[0_18px_40px_rgba(0,0,0,0.65)] transition-all duration-200 sm:h-64 sm:w-52"
        style={{
          borderColor: isActiveSpeaker ? 'rgba(229,184,92,0.45)' : 'rgba(255,255,255,0.1)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 78%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 78%, transparent 100%)',
        }}
      >
        {auraGradient !== 'none' && (
          <div
            className="pointer-events-none absolute inset-0 z-10 mix-blend-screen"
            style={{ background: auraGradient }}
          />
        )}

        {resolved.isSheetSlice ? (
          <div
            className="h-full w-full bg-no-repeat transition-all duration-200"
            style={{
              backgroundImage: `url(${resolved.imageUrl})`,
              backgroundPosition: resolved.sheetPos,
              backgroundSize: resolved.sheetSize,
              filter: resolved.filterCss,
            }}
          />
        ) : (
          <img
            src={resolved.imageUrl}
            alt={student.name}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-top transition-all duration-200"
            style={{ filter: resolved.filterCss }}
          />
        )}

        {resolved.blushLevel > 0 && (
          <div
            className="pointer-events-none absolute inset-x-4 top-[46%] z-10 h-6 rounded-full blur-md"
            style={{
              background: `rgba(251, 113, 133, ${resolved.blushLevel * 0.36})`,
            }}
          />
        )}
      </div>
    </div>
  );
};

export const VisualNovelOverlay: React.FC<VisualNovelOverlayProps> = ({
  scene,
  students,
  protagonist,
  relationships,
  textSpeed,
  autoPlay,
  onChangeTextSpeed,
  onToggleAutoPlay,
  onApplyEffect,
  onFinishScene,
}) => {
  const [queue, setQueue] = useState<VnLine[]>(scene.lines);
  const [lineIdx, setLineIdx] = useState<number>(0);
  const [revealedChars, setRevealedChars] = useState<number>(0);
  const [historyLog, setHistoryLog] = useState<HistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [assetRevision, setAssetRevision] = useState<number>(0);
  const [appliedEffectIndices, setAppliedEffectIndices] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setQueue(scene.lines);
    setLineIdx(0);
    setRevealedChars(0);
    setHistoryLog([]);
    setShowHistory(false);
    setAppliedEffectIndices({});
  }, [scene]);

  const currentLine = queue[lineIdx] || null;
  const fullText = currentLine?.text || '';
  const isTypingDone = revealedChars >= fullText.length;

  const findStudent = useCallback(
    (id?: string): StudentRecord | null => {
      if (!id || id === 'narrador') return null;
      if (id === 'player') return protagonist;
      return students.find((s) => s.id === id) || null;
    },
    [protagonist, students],
  );

  const activeSpeakerStudent = findStudent(
    currentLine?.speakerId === 'narrador' ? scene.primaryCharacterId : currentLine?.speakerId,
  );
  const secondarySpeakerStudent = findStudent(currentLine?.secondarySpeakerId);

  const trackedRel = scene.primaryCharacterId ? relationships[scene.primaryCharacterId] : undefined;
  const trackedMeta = scene.primaryCharacterId ? getStudentMeta(scene.primaryCharacterId) : undefined;

  const activeExpression: VnExpression = useMemo(
    () => resolveDynamicExpression(currentLine, activeSpeakerStudent, trackedRel),
    [currentLine, activeSpeakerStudent, trackedRel],
  );
  const secondaryExpression: VnExpression = currentLine?.secondaryExpression || 'neutro';

  const stageSlots = useMemo(() => {
    if (!activeSpeakerStudent && !secondarySpeakerStudent) return { left: null, right: null, center: null };
    if (activeSpeakerStudent && !secondarySpeakerStudent) {
      return {
        left: null,
        right: null,
        center: {
          student: activeSpeakerStudent,
          expression: activeExpression,
          isActive: currentLine?.speakerId !== 'narrador',
        },
      };
    }
    if (activeSpeakerStudent && secondarySpeakerStudent) {
      const activeIsProtag = activeSpeakerStudent.id === protagonist.id || activeSpeakerStudent.id === 'vx';
      if (activeIsProtag) {
        return {
          left: { student: activeSpeakerStudent, expression: activeExpression, isActive: true },
          right: { student: secondarySpeakerStudent, expression: secondaryExpression, isActive: false },
          center: null,
        };
      }
      const secondaryIsProtag = secondarySpeakerStudent.id === protagonist.id || secondarySpeakerStudent.id === 'vx';
      if (secondaryIsProtag) {
        return {
          left: { student: secondarySpeakerStudent, expression: secondaryExpression, isActive: false },
          right: { student: activeSpeakerStudent, expression: activeExpression, isActive: true },
          center: null,
        };
      }
      return {
        left: { student: activeSpeakerStudent, expression: activeExpression, isActive: true },
        right: { student: secondarySpeakerStudent, expression: secondaryExpression, isActive: false },
        center: null,
      };
    }
    return { left: null, right: null, center: null };
  }, [activeSpeakerStudent, secondarySpeakerStudent, activeExpression, secondaryExpression, currentLine?.speakerId, protagonist.id]);

  useEffect(() => {
    if (activeSpeakerStudent) {
      probeExternalExpressionAsset(activeSpeakerStudent.id, activeExpression, () =>
        setAssetRevision((r) => r + 1),
      );
    }
    if (secondarySpeakerStudent) {
      probeExternalExpressionAsset(secondarySpeakerStudent.id, secondaryExpression, () =>
        setAssetRevision((r) => r + 1),
      );
    }
  }, [activeSpeakerStudent, secondarySpeakerStudent, activeExpression, secondaryExpression]);

  useEffect(() => {
    if (!currentLine?.effect || appliedEffectIndices[lineIdx]) return;
    setAppliedEffectIndices((prev) => ({ ...prev, [lineIdx]: true }));
    onApplyEffect(currentLine.effect, scene.primaryCharacterId);
  }, [currentLine, lineIdx, appliedEffectIndices, onApplyEffect, scene.primaryCharacterId]);

  useEffect(() => {
    if (!currentLine) return;
    if (textSpeed === 'instantaneo') {
      setRevealedChars(fullText.length);
      return;
    }
    setRevealedChars(0);
    const delayMs = textSpeed === 'rapido' ? 11 : 21;
    const id = window.setInterval(() => {
      setRevealedChars((prev) => {
        if (prev >= fullText.length) {
          clearInterval(id);
          return fullText.length;
        }
        return prev + 1;
      });
    }, delayMs);
    return () => clearInterval(id);
  }, [currentLine, fullText, textSpeed]);

  const speakerDisplayName = useMemo(() => {
    if (!currentLine) return '';
    if (currentLine.speakerName) return currentLine.speakerName;
    if (currentLine.speakerId === 'narrador') return 'Narrador';
    if (currentLine.speakerId === 'player') return protagonist.name;
    return findStudent(currentLine.speakerId)?.name || 'Estudante';
  }, [currentLine, findStudent, protagonist.name]);

  const pushCurrentToHistory = useCallback(() => {
    if (!currentLine) return;
    setHistoryLog((prev) => [
      ...prev,
      {
        speaker: speakerDisplayName,
        text: currentLine.text,
        expression: EXPRESSION_META[activeExpression]?.label || activeExpression,
      },
    ]);
  }, [currentLine, speakerDisplayName, activeExpression]);

  const handleAdvance = useCallback(() => {
    if (!currentLine) {
      onFinishScene();
      return;
    }
    if (!isTypingDone) {
      setRevealedChars(fullText.length);
      return;
    }
    if (currentLine.choices && currentLine.choices.length > 0) {
      return;
    }
    soundSynth.playClick();
    pushCurrentToHistory();
    if (lineIdx + 1 < queue.length) {
      setLineIdx((i) => i + 1);
    } else {
      onFinishScene();
    }
  }, [currentLine, fullText.length, isTypingDone, lineIdx, onFinishScene, pushCurrentToHistory, queue.length]);

  const handleSelectChoice = useCallback(
    (choice: VnChoice) => {
      soundSynth.playClick();
      pushCurrentToHistory();
      setHistoryLog((prev) => [
        ...prev,
        { speaker: protagonist.name, text: `» ${choice.label}` },
      ]);
      if (choice.effect) {
        onApplyEffect(choice.effect, scene.primaryCharacterId);
      }
      if (choice.responseLines && choice.responseLines.length > 0) {
        const before = queue.slice(0, lineIdx + 1);
        const after = queue.slice(lineIdx + 1);
        setQueue([...before, ...choice.responseLines, ...after]);
        setLineIdx(lineIdx + 1);
      } else if (lineIdx + 1 < queue.length) {
        setLineIdx(lineIdx + 1);
      } else {
        onFinishScene();
      }
    },
    [lineIdx, onApplyEffect, onFinishScene, protagonist.name, pushCurrentToHistory, queue, scene.primaryCharacterId],
  );

  useEffect(() => {
    if (!autoPlay || !isTypingDone || showHistory) return;
    if (currentLine?.choices && currentLine.choices.length > 0) return;
    const t = window.setTimeout(() => {
      handleAdvance();
    }, 1750);
    return () => clearTimeout(t);
  }, [autoPlay, isTypingDone, showHistory, currentLine, handleAdvance]);

  const cycleSpeed = () => {
    const next =
      textSpeed === 'normal' ? 'rapido' : textSpeed === 'rapido' ? 'instantaneo' : 'normal';
    onChangeTextSpeed(next);
    soundSynth.playClick();
  };

  if (!currentLine) return null;

  const hasChoices = isTypingDone && currentLine.choices && currentLine.choices.length > 0;
  const activeExprInfo = EXPRESSION_META[activeExpression] || EXPRESSION_META.neutro;

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex flex-col justify-end bg-gradient-to-t from-[#05070e]/92 via-[#070b15]/38 to-[#05070e]/45">
      {/* Minimal Cinematic Top Bar */}
      <div className="absolute top-3 right-4 left-4 z-30 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#0a0e18]/86 px-3.5 py-1.5 text-xs shadow-lg">
          <span className="font-display font-semibold tracking-wide text-slate-100 whitespace-nowrap">
            {scene.title}
          </span>
          {trackedRel && (
            <span className="hidden items-center gap-2 text-[11px] text-slate-400 sm:flex whitespace-nowrap">
              <span aria-hidden="true">·</span>
              <span>
                Amizade <strong className="font-mono-num text-slate-100">{trackedRel.amizade}</strong> ({getFriendshipTier(trackedRel.amizade)})
              </span>
              {trackedRel.rivalidade >= 15 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-rose-300">
                    <Swords className="h-3 w-3" />
                    Rival <strong className="font-mono-num">{trackedRel.rivalidade}</strong>
                  </span>
                </>
              )}
              {trackedMeta?.romanceEligible && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-pink-300">
                    <Heart className="h-3 w-3" />
                    <strong className="font-mono-num">{trackedRel.interesseRomantico}</strong> ({getRomanceStage(trackedRel.interesseRomantico, trackedRel.romanceStatus)})
                  </span>
                </>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0a0e18]/86 p-1 shadow-lg">
          <button
            type="button"
            onClick={cycleSpeed}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
          >
            <FastForward className="h-3 w-3 text-[#e5b85c]" />
            {textSpeed === 'normal' ? '1x' : textSpeed === 'rapido' ? '2x' : 'Inst.'}
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleAutoPlay();
              soundSynth.playClick();
            }}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
              autoPlay
                ? 'bg-[#e5b85c] text-slate-950'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            {autoPlay ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            Auto
          </button>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
          >
            <History className="h-3 w-3" />
            Histórico
          </button>
          <button
            type="button"
            onClick={() => {
              soundSynth.playClick();
              onFinishScene();
            }}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200 whitespace-nowrap"
          >
            <X className="h-3 w-3" />
            Pular
          </button>
        </div>
      </div>

      {/* History Log Modal */}
      {showHistory && (
        <div className="absolute inset-x-4 top-16 bottom-44 z-40 mx-auto flex max-w-2xl flex-col rounded-2xl border border-white/12 bg-[#0a0e18]/96 p-5 shadow-2xl">
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
            <span className="font-display text-sm font-semibold text-slate-100">
              Histórico da Conversa
            </span>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="rounded-lg border border-white/12 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10"
            >
              Fechar
            </button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto pr-1 text-xs sm:text-sm">
            {historyLog.length === 0 ? (
              <p className="text-slate-400">Nenhuma fala anterior registrada ainda.</p>
            ) : (
              historyLog.map((h, i) => (
                <div key={i} className="border-b border-white/8 pb-2.5">
                  <div className="font-medium text-[#e5b85c]">
                    {h.speaker}
                    {h.expression ? (
                      <span className="ml-2 text-[11px] font-normal text-slate-400">
                        · {h.expression}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-0.5 leading-relaxed text-slate-200">{h.text}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Character Portrait Stage seamlessly anchored behind the dialogue panel */}
      <div className="mx-auto -mb-3 flex w-full max-w-4xl items-end justify-between px-4 sm:px-8">
        {stageSlots.center ? (
          <div className="mx-auto">
            <PortraitStageCard
              student={stageSlots.center.student}
              expression={stageSlots.center.expression}
              isActiveSpeaker={stageSlots.center.isActive}
              side="center"
              assetRevision={assetRevision}
            />
          </div>
        ) : (
          <>
            <div>
              {stageSlots.left && (
                <PortraitStageCard
                  student={stageSlots.left.student}
                  expression={stageSlots.left.expression}
                  isActiveSpeaker={stageSlots.left.isActive}
                  side="left"
                  assetRevision={assetRevision}
                />
              )}
            </div>
            <div>
              {stageSlots.right && (
                <PortraitStageCard
                  student={stageSlots.right.student}
                  expression={stageSlots.right.expression}
                  isActiveSpeaker={stageSlots.right.isActive}
                  side="right"
                  assetRevision={assetRevision}
                />
              )}
            </div>
          </>
        )}
      </div>

      {/* Choice Cards */}
      {hasChoices && (
        <div className="relative z-30 mx-auto mb-3 flex w-full max-w-3xl flex-col gap-2 px-4">
          {currentLine.choices!.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => handleSelectChoice(ch)}
              className="group flex items-center justify-between gap-4 rounded-xl border border-white/15 bg-[#0e1422]/95 px-4 py-3 text-left text-xs transition-all duration-150 hover:border-[#e5b85c]/80 hover:bg-[#171f33] sm:text-sm"
            >
              <span className="font-medium text-slate-100 group-hover:text-white">{ch.label}</span>
              {ch.hint && (
                <span className="shrink-0 text-[11px] font-medium text-[#e5b85c] whitespace-nowrap">
                  {ch.hint}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Sleek Modern Anime-RPG Dialogue Frame */}
      <div className="relative z-30 mx-auto mb-4 w-full max-w-4xl px-4">
        <div
          onClick={handleAdvance}
          className="relative cursor-pointer rounded-2xl border border-white/14 bg-[#0a0e18]/94 px-5 pt-5 pb-4 shadow-[0_20px_50px_rgba(0,0,0,0.85)] transition-colors hover:border-white/22 sm:px-7 sm:pt-6 sm:pb-5"
        >
          {/* Floating Speaker Nameplate */}
          <div className="absolute -top-4 left-5 flex items-center gap-2 rounded-lg border border-white/15 bg-[#121828] px-3.5 py-1 shadow-lg sm:left-7">
            <span className="font-display text-sm font-semibold tracking-wide text-white">
              {speakerDisplayName}
            </span>
            {currentLine.speakerId !== 'narrador' && (
              <span
                className="text-[11px] font-medium"
                style={{ color: activeExprInfo.accentHex }}
              >
                · {activeExprInfo.label}
              </span>
            )}
          </div>

          <p className="min-h-[3.6rem] text-sm leading-relaxed text-slate-100 sm:text-[15px] sm:leading-7">
            {fullText.slice(0, revealedChars)}
          </p>

          <div className="mt-2.5 flex items-center justify-between text-[11px]">
            <span className="font-mono-num text-slate-500">
              {lineIdx + 1} / {queue.length}
            </span>
            {hasChoices ? (
              <span className="text-slate-400">Escolha uma resposta acima</span>
            ) : (
              <span className="flex items-center gap-1 font-medium text-[#e5b85c]">
                {isTypingDone
                  ? lineIdx + 1 < queue.length
                    ? 'Continuar'
                    : 'Concluir'
                  : 'Mostrar tudo'}
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
