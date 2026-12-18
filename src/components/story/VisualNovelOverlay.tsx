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
  probeExternalExpressionAsset,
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

  const auraGradient =
    resolved.auraType === 'pink'
      ? 'radial-gradient(circle at 50% 60%, rgba(244,114,182,0.28), transparent 72%)'
      : resolved.auraType === 'crimson'
      ? 'radial-gradient(circle at 50% 60%, rgba(239,68,68,0.26), transparent 72%)'
      : resolved.auraType === 'gold'
      ? 'radial-gradient(circle at 50% 60%, rgba(212,175,55,0.28), transparent 72%)'
      : resolved.auraType === 'blue'
      ? 'radial-gradient(circle at 50% 60%, rgba(96,165,250,0.22), transparent 72%)'
      : resolved.auraType === 'warm'
      ? 'radial-gradient(circle at 50% 60%, rgba(251,191,36,0.22), transparent 72%)'
      : 'none';

  return (
    <div
      className={`relative flex flex-col items-center transition-all duration-300 ${
        isActiveSpeaker
          ? 'z-20 scale-100 opacity-100 translate-y-0'
          : 'z-10 scale-90 opacity-55 translate-y-2'
      } ${side === 'left' ? '-mr-2 sm:mr-2' : side === 'right' ? '-ml-2 sm:ml-2' : ''}`}
    >
      <div
        className="relative h-36 w-32 overflow-hidden border bg-[#0c0d12] shadow-2xl transition-all duration-300 sm:h-48 sm:w-44"
        style={{
          borderColor: isActiveSpeaker ? resolved.moodAccentHex : 'rgba(212,175,55,0.25)',
          boxShadow: isActiveSpeaker
            ? `0 12px 32px rgba(0,0,0,0.75), 0 0 22px ${resolved.moodAccentHex}33`
            : '0 8px 20px rgba(0,0,0,0.6)',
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
            className="h-full w-full bg-no-repeat transition-all duration-300"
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
            className="h-full w-full object-cover object-top transition-all duration-300"
            style={{ filter: resolved.filterCss }}
          />
        )}

        {/* Subtle anime blush tint when romance expression is active over official portrait */}
        {resolved.blushLevel > 0 && (
          <div
            className="pointer-events-none absolute inset-x-4 top-[48%] z-10 h-6 rounded-full blur-md"
            style={{
              background: `rgba(251, 113, 133, ${resolved.blushLevel * 0.42})`,
            }}
          />
        )}

        {/* Crisp bottom expression caption */}
        <div className="absolute right-0 bottom-0 left-0 z-20 flex items-center justify-between bg-gradient-to-t from-black/95 via-black/75 to-transparent px-2 pt-3 pb-1 text-[10px]">
          <span className="truncate font-semibold text-amber-100">{student.name}</span>
          <span
            className="ml-1 shrink-0 font-mono-num uppercase tracking-wider text-[9px] font-bold"
            style={{ color: resolved.moodAccentHex }}
          >
            {resolved.expressionLabel}
          </span>
        </div>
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

  const primarySpeaker = findStudent(
    currentLine?.speakerId === 'narrador' ? scene.primaryCharacterId : currentLine?.speakerId,
  );
  const secondarySpeaker = findStudent(currentLine?.secondarySpeakerId);

  // On-demand probe for external Visual Novel expression PNGs (Android RAM friendly)
  useEffect(() => {
    if (primarySpeaker && currentLine?.expression) {
      probeExternalExpressionAsset(primarySpeaker.id, currentLine.expression, () =>
        setAssetRevision((r) => r + 1),
      );
    }
    if (secondarySpeaker && currentLine?.secondaryExpression) {
      probeExternalExpressionAsset(secondarySpeaker.id, currentLine.secondaryExpression, () =>
        setAssetRevision((r) => r + 1),
      );
    }
  }, [primarySpeaker, secondarySpeaker, currentLine?.expression, currentLine?.secondaryExpression]);

  // Apply line-level effect once when entering a line
  useEffect(() => {
    if (!currentLine?.effect || appliedEffectIndices[lineIdx]) return;
    setAppliedEffectIndices((prev) => ({ ...prev, [lineIdx]: true }));
    onApplyEffect(currentLine.effect, scene.primaryCharacterId);
  }, [currentLine, lineIdx, appliedEffectIndices, onApplyEffect, scene.primaryCharacterId]);

  // Typewriter progression
  useEffect(() => {
    if (!currentLine) return;
    if (textSpeed === 'instantaneo') {
      setRevealedChars(fullText.length);
      return;
    }
    setRevealedChars(0);
    const delayMs = textSpeed === 'rapido' ? 11 : 24;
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
        expression: currentLine.expression,
      },
    ]);
  }, [currentLine, speakerDisplayName]);

  const handleAdvance = useCallback(() => {
    if (!currentLine) {
      onFinishScene();
      return;
    }
    if (!isTypingDone) {
      setRevealedChars(fullText.length);
      return;
    }
    // Wait for player to pick a choice if choices are present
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

  // Auto-play timer (only advances when typing done and no active choices)
  useEffect(() => {
    if (!autoPlay || !isTypingDone || showHistory) return;
    if (currentLine?.choices && currentLine.choices.length > 0) return;
    const t = window.setTimeout(() => {
      handleAdvance();
    }, 1700);
    return () => clearTimeout(t);
  }, [autoPlay, isTypingDone, showHistory, currentLine, handleAdvance]);

  const trackedRel = scene.primaryCharacterId ? relationships[scene.primaryCharacterId] : undefined;
  const trackedMeta = scene.primaryCharacterId ? getStudentMeta(scene.primaryCharacterId) : undefined;

  const cycleSpeed = () => {
    const next =
      textSpeed === 'normal' ? 'rapido' : textSpeed === 'rapido' ? 'instantaneo' : 'normal';
    onChangeTextSpeed(next);
    soundSynth.playClick();
  };

  if (!currentLine) return null;

  const hasChoices = isTypingDone && currentLine.choices && currentLine.choices.length > 0;

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex flex-col justify-end bg-gradient-to-t from-black/88 via-black/35 to-black/15">
      {/* Top Scene Strip: Title + Discrete Relationship Indicators + Controls */}
      <div className="absolute top-2 right-2 left-2 z-30 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 border border-amber-500/35 bg-[#09090d]/90 px-3 py-1 text-xs">
          <span className="font-display font-bold text-amber-300 whitespace-nowrap">
            {scene.title}
          </span>
          {trackedRel && (
            <span className="hidden items-center gap-2 text-[11px] text-slate-300 sm:flex whitespace-nowrap">
              <span className="text-slate-600">·</span>
              <span>
                Amizade <strong className="font-mono-num text-amber-200">{trackedRel.amizade}</strong> ({getFriendshipTier(trackedRel.amizade)})
              </span>
              {trackedRel.rivalidade >= 15 && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="flex items-center gap-1 text-rose-300">
                    <Swords className="h-3 w-3" />
                    Rival <strong className="font-mono-num">{trackedRel.rivalidade}</strong>
                  </span>
                </>
              )}
              {trackedMeta?.romanceEligible && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="flex items-center gap-1 text-pink-300">
                    <Heart className="h-3 w-3" />
                    <strong className="font-mono-num">{trackedRel.interesseRomantico}</strong> ({getRomanceStage(trackedRel.interesseRomantico, trackedRel.romanceStatus)})
                  </span>
                </>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={cycleSpeed}
            className="flex items-center gap-1 border border-amber-500/35 bg-[#09090d]/90 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:border-amber-400 whitespace-nowrap"
          >
            <FastForward className="h-3 w-3" />
            {textSpeed === 'normal' ? '1x' : textSpeed === 'rapido' ? '2x' : 'Inst.'}
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleAutoPlay();
              soundSynth.playClick();
            }}
            className={`flex items-center gap-1 border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
              autoPlay
                ? 'border-amber-400 bg-amber-500 text-black'
                : 'border-amber-500/35 bg-[#09090d]/90 text-slate-200 hover:border-amber-400'
            }`}
          >
            {autoPlay ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            Auto
          </button>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="flex items-center gap-1 border border-amber-500/35 bg-[#09090d]/90 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-amber-400 whitespace-nowrap"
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
            className="flex items-center gap-1 border border-rose-500/60 bg-[#1a0b10]/90 px-2 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-600 hover:text-white whitespace-nowrap"
          >
            <X className="h-3 w-3" />
            Pular
          </button>
        </div>
      </div>

      {/* History Drawer */}
      {showHistory && (
        <div className="absolute inset-x-3 top-12 bottom-36 z-40 mx-auto flex max-w-2xl flex-col border border-amber-500/45 bg-[#08090d]/96 p-3 shadow-2xl">
          <div className="mb-2 flex items-center justify-between border-b border-amber-500/25 pb-1.5">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-amber-300">
              Histórico da Conversa
            </span>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:border-amber-400"
            >
              Fechar
            </button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto pr-1 text-xs">
            {historyLog.length === 0 ? (
              <p className="text-slate-400">Nenhuma fala anterior registrada ainda.</p>
            ) : (
              historyLog.map((h, i) => (
                <div key={i} className="border-b border-white/10 pb-1.5">
                  <div className="font-semibold text-amber-300">
                    {h.speaker}
                    {h.expression ? (
                      <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                        · {h.expression}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-slate-200">{h.text}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Portrait Stage directly ABOVE the Dialogue Box */}
      <div className="mx-auto flex w-full max-w-3xl items-end justify-center gap-4 px-3 pb-1">
        {primarySpeaker && (
          <PortraitStageCard
            student={primarySpeaker}
            expression={currentLine.expression || 'neutro'}
            isActiveSpeaker={currentLine.speakerId !== 'narrador'}
            side={secondarySpeaker ? 'left' : 'center'}
            assetRevision={assetRevision}
          />
        )}
        {secondarySpeaker && (
          <PortraitStageCard
            student={secondarySpeaker}
            expression={currentLine.secondaryExpression || 'neutro'}
            isActiveSpeaker={false}
            side="right"
            assetRevision={assetRevision}
          />
        )}
      </div>

      {/* Choice Cards (above dialogue box when active) */}
      {hasChoices && (
        <div className="mx-auto mb-2 flex w-full max-w-3xl flex-col gap-1.5 px-3">
          {currentLine.choices!.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => handleSelectChoice(ch)}
              className="flex items-center justify-between gap-3 border border-amber-400/65 bg-[#0c0d14]/95 px-3.5 py-2 text-left text-xs transition-all hover:border-amber-300 hover:bg-[#19160d] sm:text-sm"
            >
              <span className="font-semibold text-amber-50">{ch.label}</span>
              {ch.hint && (
                <span className="shrink-0 text-[10px] font-medium text-amber-300/90 whitespace-nowrap">
                  {ch.hint}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Visual Novel Dialogue Box (Black & Gold Nexus Palette) */}
      <div className="mx-auto mb-2.5 w-full max-w-3xl px-3">
        <div
          onClick={handleAdvance}
          className="cursor-pointer border border-amber-400/75 bg-[#08090e]/95 px-4 py-3 shadow-[0_12px_36px_rgba(0,0,0,0.85)]"
        >
          <div className="mb-1.5 flex items-center justify-between border-b border-amber-500/25 pb-1">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold text-amber-300">
                {speakerDisplayName}
              </span>
              {currentLine.expression && currentLine.speakerId !== 'narrador' && (
                <span className="text-[11px] text-slate-400">
                  · {currentLine.expression}
                </span>
              )}
            </div>
            <span className="font-mono-num text-[10px] text-slate-400">
              {lineIdx + 1}/{queue.length}
            </span>
          </div>

          <p className="min-h-[3.1rem] text-xs leading-relaxed text-slate-100 sm:text-sm">
            {fullText.slice(0, revealedChars)}
          </p>

          <div className="mt-1.5 flex items-center justify-end gap-2 text-[11px] text-amber-300">
            {hasChoices ? (
              <span className="text-slate-400">Escolha uma resposta acima</span>
            ) : (
              <span className="flex items-center gap-1 font-semibold">
                {isTypingDone
                  ? lineIdx + 1 < queue.length
                    ? 'Avançar'
                    : 'Encerrar cena'
                  : 'Completar texto'}
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
