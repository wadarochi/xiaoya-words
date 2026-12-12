import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  Info,
  Layers,
  RotateCcw,
  Shuffle,
  SkipForward,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Grade } from 'ts-fsrs';
import { playCorrectSound, playErrorSound, playKeystrokeSound, speakEnglish } from '../lib/audio';
import {
  applyFsrsReview,
  buildScopedPracticePlan,
  formatDateOffset,
  getCardStateLabel,
  getRatingPreviews,
  isRecordDue,
  makeWordKey,
  suggestFsrsRating,
} from '../lib/fsrsEngine';
import { requestWordAssist } from '../lib/api';
import type {
  AiWordAssist,
  AppSettings,
  FsrsWordRecord,
  PracticeMode,
  QueueStrategy,
  WordBook,
  WordItem,
} from '../types';
import { WordAiDeck } from './WordAiDeck';

interface WordPracticeViewProps {
  books: WordBook[];
  activeBook: WordBook;
  words: WordItem[];
  loadingBook: boolean;
  bookError: string | null;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  fsrsRecords: Record<string, FsrsWordRecord>;
  onSaveFsrsRecord: (record: FsrsWordRecord) => void;
  bookProgress: Record<string, number>;
  onUpdateBookCursor: (scopeKey: string, nextCursor: number) => void;
  todayCount: number;
  onRecordPracticeMetric: (params: { wordDone?: boolean; correctKey?: boolean; totalKey?: boolean; elapsedSec?: number }) => void;
  aiWordCache: Record<string, AiWordAssist>;
  onSaveAiWordCache: (wordKey: string, data: AiWordAssist) => void;
}

export function WordPracticeView({
  books,
  activeBook,
  words,
  loadingBook,
  bookError,
  settings,
  onUpdateSettings,
  fsrsRecords,
  onSaveFsrsRecord,
  bookProgress,
  onUpdateBookCursor,
  todayCount,
  onRecordPracticeMetric,
  aiWordCache,
  onSaveAiWordCache,
}: WordPracticeViewProps) {
  const [typed, setTyped] = useState('');
  const [mistakeChar, setMistakeChar] = useState<string | null>(null);
  const [shakeTick, setShakeTick] = useState(0);
  const [sessionMistakes, setSessionMistakes] = useState(0);
  const [usedHint, setUsedHint] = useState(false);
  const [revealWord, setRevealWord] = useState(false);
  const [wordCompleted, setWordCompleted] = useState(false);
  const [manualJumpWord, setManualJumpWord] = useState<WordItem | null>(null);
  const [skippedKeys, setSkippedKeys] = useState<Set<string>>(new Set());
  const [allowExtraPass, setAllowExtraPass] = useState(false);
  const [showStrategyGuide, setShowStrategyGuide] = useState(false);
  const [unitPopoverOpen, setUnitPopoverOpen] = useState(false);
  const [examPopoverOpen, setExamPopoverOpen] = useState(false);
  const unitPopoverRef = useRef<HTMLDivElement | null>(null);
  const examPopoverRef = useRef<HTMLDivElement | null>(null);

  // Session live metrics
  const [streak, setStreak] = useState(0);
  const [sessionChars, setSessionChars] = useState(0);
  const [sessionCorrectChars, setSessionCorrectChars] = useState(0);
  const sessionStartRef = useRef<number | null>(null);
  const wordStartRef = useRef<number>(Date.now());

  // AI state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const isExamMode = settings.queueStrategy === 'exam';

  // Summarize every unit in the active book (with due count & exam-risk count)
  const unitSummaries = useMemo(() => {
    const now = Date.now();
    const map = new Map<string, { unit: string; total: number; learned: number; due: number }>();
    for (const w of words) {
      if (!w.unit) continue;
      let entry = map.get(w.unit);
      if (!entry) {
        entry = { unit: w.unit, total: 0, learned: 0, due: 0 };
        map.set(w.unit, entry);
      }
      entry.total += 1;
      const rec = fsrsRecords[makeWordKey(activeBook.id, w.word)];
      if (rec) {
        entry.learned += 1;
        if (isRecordDue(rec, now)) {
          entry.due += 1;
        }
      }
    }
    return Array.from(map.values());
  }, [words, fsrsRecords, activeBook.id]);

  // Persisted multi-unit selection for the active book ([] means ALL units)
  const validUnitSet = useMemo(() => new Set(unitSummaries.map((u) => u.unit)), [unitSummaries]);
  const selectedUnits = useMemo(() => {
    const saved = settings.bookUnitScopes?.[activeBook.id] ?? [];
    return saved.filter((u) => validUnitSet.has(u));
  }, [settings.bookUnitScopes, activeBook.id, validUnitSet]);

  const selectedUnitSet = useMemo(() => new Set(selectedUnits), [selectedUnits]);

  const setSelectedUnitsForBook = useCallback(
    (nextUnits: string[]) => {
      const unique = Array.from(new Set(nextUnits)).filter((u) => validUnitSet.has(u));
      // Normalize selecting all units back to empty array (= all)
      const normalized = unique.length >= unitSummaries.length ? [] : unique;
      onUpdateSettings({
        bookUnitScopes: {
          ...(settings.bookUnitScopes ?? {}),
          [activeBook.id]: normalized,
        },
      });
    },
    [activeBook.id, onUpdateSettings, settings.bookUnitScopes, unitSummaries.length, validUnitSet],
  );

  const toggleUnit = useCallback(
    (unitName: string) => {
      if (selectedUnits.length === 0) {
        // Switching from "All units" to focused single unit
        setSelectedUnitsForBook([unitName]);
        return;
      }
      if (selectedUnitSet.has(unitName)) {
        const next = selectedUnits.filter((u) => u !== unitName);
        setSelectedUnitsForBook(next);
      } else {
        setSelectedUnitsForBook([...selectedUnits, unitName]);
      }
    },
    [selectedUnits, selectedUnitSet, setSelectedUnitsForBook],
  );

  const regularUnitSummaries = useMemo(
    () => unitSummaries.filter((u) => !/^review\b/i.test(u.unit.trim())),
    [unitSummaries],
  );
  const hasReviewUnit = regularUnitSummaries.length < unitSummaries.length;
  const halfUnitSplit = Math.ceil(
    (regularUnitSummaries.length >= 2 ? regularUnitSummaries.length : unitSummaries.length) / 2,
  );
  const firstHalfUnits = useMemo(
    () =>
      (regularUnitSummaries.length >= 2 ? regularUnitSummaries : unitSummaries)
        .slice(0, halfUnitSplit)
        .map((u) => u.unit),
    [regularUnitSummaries, unitSummaries, halfUnitSplit],
  );
  const secondHalfUnits = useMemo(() => {
    const firstSet = new Set(firstHalfUnits);
    return unitSummaries.filter((u) => !firstSet.has(u.unit)).map((u) => u.unit);
  }, [unitSummaries, firstHalfUnits]);

  const isFirstHalfActive =
    unitSummaries.length >= 4 &&
    selectedUnits.length === firstHalfUnits.length &&
    firstHalfUnits.every((u) => selectedUnitSet.has(u));

  const isSecondHalfActive =
    unitSummaries.length >= 4 &&
    selectedUnits.length === secondHalfUnits.length &&
    secondHalfUnits.every((u) => selectedUnitSet.has(u));

  const scopedWords = useMemo(() => {
    if (selectedUnits.length === 0) return words;
    return words.filter((w) => w.unit && selectedUnitSet.has(w.unit));
  }, [words, selectedUnits.length, selectedUnitSet]);

  const scopeSignature = useMemo(
    () => (selectedUnits.length === 0 ? 'ALL' : [...selectedUnits].sort().join('|')),
    [selectedUnits],
  );

  const cursorScopeKey = selectedUnits.length === 0 ? activeBook.id : `${activeBook.id}::${scopeSignature}`;
  const activeCursor = bookProgress[cursorScopeKey] ?? 0;

  const plan = useMemo(
    () =>
      buildScopedPracticePlan({
        scopedWords,
        bookId: activeBook.id,
        fsrsRecords,
        strategy: settings.queueStrategy,
        retention: settings.fsrsRetention,
        examDate: settings.examDate,
        examInterleave: settings.examInterleave,
        activeCursor,
        skippedKeys,
        allowExtraPass,
      }),
    [
      scopedWords,
      activeBook.id,
      fsrsRecords,
      settings.queueStrategy,
      settings.fsrsRetention,
      settings.examDate,
      settings.examInterleave,
      activeCursor,
      skippedKeys,
      allowExtraPass,
    ],
  );

  const queue = plan.queue;

  const currentWord = useMemo(() => {
    if (manualJumpWord && scopedWords.some((w) => w.word === manualJumpWord.word)) {
      return manualJumpWord;
    }
    return queue[0] ?? null;
  }, [manualJumpWord, queue, scopedWords]);

  const currentWordKey = currentWord ? makeWordKey(activeBook.id, currentWord.word) : '';
  const currentRecord = currentWordKey ? fsrsRecords[currentWordKey] : undefined;
  const currentRisk = currentWordKey ? plan.wordRiskMap[currentWordKey] : undefined;
  const aiCacheKey = currentWord ? currentWord.word.toLowerCase() : '';
  const currentAiAssist = aiCacheKey ? aiWordCache[aiCacheKey] : undefined;

  const examScheduleOptions = useMemo(
    () => ({ examMode: isExamMode, examDate: settings.examDate }),
    [isExamMode, settings.examDate],
  );

  const ratingPreviews = useMemo(
    () => getRatingPreviews(currentRecord, settings.fsrsRetention, examScheduleOptions),
    [currentRecord, settings.fsrsRetention, examScheduleOptions],
  );

  const recommendedRating = useMemo(
    () => suggestFsrsRating(sessionMistakes, usedHint),
    [sessionMistakes, usedHint],
  );

  const resetWordInput = useCallback(() => {
    setTyped('');
    setMistakeChar(null);
    setSessionMistakes(0);
    setUsedHint(false);
    setRevealWord(false);
    setWordCompleted(false);
    setAiError(null);
    wordStartRef.current = Date.now();
  }, []);

  // Reset when switching books or word changes
  useEffect(() => {
    resetWordInput();
  }, [activeBook.id, currentWord?.word, resetWordInput]);

  // Reset jump/skipped/extra-pass state when book, scope, or strategy changes
  useEffect(() => {
    setManualJumpWord(null);
    setSkippedKeys(new Set());
    setAllowExtraPass(false);
    resetWordInput();
  }, [activeBook.id, scopeSignature, settings.queueStrategy, resetWordInput]);

  // Auto pronounce on word change
  useEffect(() => {
    if (!currentWord || !settings.autoPronounce) return;
    speakEnglish(currentWord.word, settings.accent, settings.speechRate);
  }, [currentWord?.word, settings.autoPronounce, settings.accent, settings.speechRate]);

  const handleGenerateAi = useCallback(
    async (forceRefresh = false) => {
      if (!currentWord) return;
      const cacheKey = currentWord.word.toLowerCase();
      if (!forceRefresh && aiWordCache[cacheKey]) return;

      setAiLoading(true);
      setAiError(null);
      try {
        const meaning = currentWord.trans?.map((t) => `${t.pos} ${t.cn}`.trim()).join('；');
        const result = await requestWordAssist({
          word: currentWord.word,
          meaning,
          context: currentWord.unit ? `${activeBook.name} · ${currentWord.unit}` : activeBook.name,
        });
        onSaveAiWordCache(cacheKey, result);
      } catch (err) {
        setAiError(err instanceof Error ? err.message : '请求失败，请稍后重试');
      } finally {
        setAiLoading(false);
      }
    },
    [currentWord, aiWordCache, activeBook.name, onSaveAiWordCache],
  );

  const advanceToNextWord = useCallback(() => {
    setManualJumpWord(null);
    if (settings.queueStrategy === 'sequential' && scopedWords.length > 0 && currentWord) {
      const idx = scopedWords.findIndex((w) => w.word === currentWord.word);
      const nextIdx = idx >= 0 ? (idx + 1) % scopedWords.length : (activeCursor + 1) % scopedWords.length;
      onUpdateBookCursor(cursorScopeKey, nextIdx);
    }
    resetWordInput();
  }, [
    settings.queueStrategy,
    scopedWords,
    currentWord,
    activeCursor,
    onUpdateBookCursor,
    cursorScopeKey,
    resetWordInput,
  ]);

  const handleSubmitRating = useCallback(
    (rating: Grade) => {
      if (!currentWord) return;
      const elapsedSec = Math.max(1, Math.round((Date.now() - wordStartRef.current) / 1000));
      const updated = applyFsrsReview(
        currentRecord,
        rating,
        {
          bookId: activeBook.id,
          word: currentWord.word,
          mistakesInSession: sessionMistakes,
        },
        settings.fsrsRetention,
        examScheduleOptions,
      );
      onSaveFsrsRecord(updated);
      onRecordPracticeMetric({ wordDone: true, elapsedSec });
      advanceToNextWord();
    },
    [
      currentWord,
      currentRecord,
      activeBook.id,
      sessionMistakes,
      settings.fsrsRetention,
      examScheduleOptions,
      onSaveFsrsRecord,
      onRecordPracticeMetric,
      advanceToNextWord,
    ],
  );

  const handleSkipWord = useCallback(() => {
    if (!currentWord) return;
    if (settings.queueStrategy !== 'sequential') {
      setSkippedKeys((prev) => {
        const next = new Set(prev);
        next.add(makeWordKey(activeBook.id, currentWord.word));
        return next;
      });
    }
    advanceToNextWord();
  }, [currentWord, settings.queueStrategy, activeBook.id, advanceToNextWord]);

  // Global keydown listener for smooth keyboard-first typing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!currentWord || unitPopoverOpen || examPopoverOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        speakEnglish(currentWord.word, settings.accent, settings.speechRate);
        return;
      }

      if ((e.ctrlKey || e.metaKey || e.altKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        void handleGenerateAi(false);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setUsedHint(true);
        setRevealWord((prev) => !prev);
        return;
      }

      if (wordCompleted) {
        if (e.key === '1') {
          e.preventDefault();
          handleSubmitRating(ratingPreviews[0].rating);
          return;
        }
        if (e.key === '2') {
          e.preventDefault();
          handleSubmitRating(ratingPreviews[1].rating);
          return;
        }
        if (e.key === '3') {
          e.preventDefault();
          handleSubmitRating(ratingPreviews[2].rating);
          return;
        }
        if (e.key === '4') {
          e.preventDefault();
          handleSubmitRating(ratingPreviews[3].rating);
          return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleSubmitRating(recommendedRating);
          return;
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        setMistakeChar(null);
        setTyped((prev) => prev.slice(0, -1));
        return;
      }

      if (e.key.length !== 1) return;
      e.preventDefault();

      const expectedWord = currentWord.word;
      const expectedChar = expectedWord[typed.length];
      if (!expectedChar) return;

      if (!sessionStartRef.current) {
        sessionStartRef.current = Date.now();
      }

      const isMatch = e.key.toLowerCase() === expectedChar.toLowerCase();
      setSessionChars((n) => n + 1);

      if (isMatch) {
        playKeystrokeSound(settings.keySound);
        setMistakeChar(null);
        setSessionCorrectChars((n) => n + 1);
        onRecordPracticeMetric({ correctKey: true, totalKey: true });

        const nextTyped = typed + expectedChar;
        setTyped(nextTyped);

        if (nextTyped.length >= expectedWord.length) {
          setWordCompleted(true);
          setStreak((s) => s + 1);
          playCorrectSound(settings.feedbackSound);
          speakEnglish(expectedWord, settings.accent, settings.speechRate);
        }
      } else {
        playErrorSound(settings.feedbackSound);
        setMistakeChar(e.key);
        setShakeTick((t) => t + 1);
        setSessionMistakes((m) => m + 1);
        setStreak(0);
        onRecordPracticeMetric({ correctKey: false, totalKey: true });
        if (settings.clearOnMistake) {
          setTyped('');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentWord,
    typed,
    wordCompleted,
    settings,
    ratingPreviews,
    recommendedRating,
    handleSubmitRating,
    handleGenerateAi,
    onRecordPracticeMetric,
    unitPopoverOpen,
    examPopoverOpen,
  ]);

  // Close unit or exam popovers on click outside / Escape
  useEffect(() => {
    if (!unitPopoverOpen && !examPopoverOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (unitPopoverOpen && unitPopoverRef.current && !unitPopoverRef.current.contains(target)) {
        setUnitPopoverOpen(false);
      }
      if (examPopoverOpen && examPopoverRef.current && !examPopoverRef.current.contains(target)) {
        setExamPopoverOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUnitPopoverOpen(false);
        setExamPopoverOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [unitPopoverOpen, examPopoverOpen]);

  const wpm = useMemo(() => {
    if (!sessionStartRef.current || sessionCorrectChars === 0) return 0;
    const mins = Math.max(0.15, (Date.now() - sessionStartRef.current) / 60000);
    return Math.round(sessionCorrectChars / 5 / mins);
  }, [sessionCorrectChars]);

  const accuracy = sessionChars > 0 ? Math.round((sessionCorrectChars / sessionChars) * 100) : 100;
  const phoneticText =
    settings.accent === 'UK'
      ? currentWord?.phonetic0 || currentWord?.phonetic1
      : currentWord?.phonetic1 || currentWord?.phonetic0;

  const activeUnitLabel =
    unitSummaries.length === 0
      ? '全书范围'
      : selectedUnits.length === 0
        ? `全部 ${unitSummaries.length} 个单元`
        : `已选 ${selectedUnits.length} / ${unitSummaries.length} 个单元`;

  const activeUnitShortLabel =
    unitSummaries.length === 0
      ? '全书范围'
      : selectedUnits.length === 0
        ? `全部 ${unitSummaries.length} 单元`
        : selectedUnits.length === 1
          ? selectedUnits[0].split('·')[0].trim()
          : isFirstHalfActive
            ? `期中 1–${halfUnitSplit} 单元`
            : isSecondHalfActive
              ? `后半册 ${halfUnitSplit + 1}–${regularUnitSummaries.length >= 2 ? regularUnitSummaries.length : unitSummaries.length}${hasReviewUnit ? '+Rev' : ''}`
              : `已选 ${selectedUnits.length} 单元`;

  const useUnitGoalDisplay = settings.dailyGoalMode === 'unit' && unitSummaries.length > 0;

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 py-4 lg:py-5 space-y-4">
      {/* Unified compact studio control bar (Book + Unit Popover + Mode + Strategy + Exam Popover) */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--tw-border)] tw-glass-card px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <label htmlFor="active-word-book" className="sr-only">
            选择当前词书
          </label>
          <select
            id="active-word-book"
            value={activeBook.id}
            onChange={(e) => {
              setUnitPopoverOpen(false);
              onUpdateSettings({ activeWordBookId: e.target.value });
            }}
            className="max-w-[220px] sm:max-w-[260px] truncate rounded-lg border border-[var(--tw-border)] bg-[var(--tw-surface)] px-2.5 py-1.5 text-xs sm:text-sm font-medium text-[var(--tw-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tw-accent)]"
          >
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.wordCount})
              </option>
            ))}
          </select>

          {unitSummaries.length > 0 && (
            <div ref={unitPopoverRef} className="relative">
              <button
                type="button"
                aria-expanded={unitPopoverOpen}
                onClick={() => {
                  setExamPopoverOpen(false);
                  setUnitPopoverOpen((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tw-accent)] ${
                  selectedUnits.length > 0 || unitPopoverOpen
                    ? 'border-[var(--tw-accent)] bg-[var(--tw-accent-soft)] text-[var(--tw-accent-text)]'
                    : 'border-[var(--tw-border)] bg-[var(--tw-surface)] text-[var(--tw-text-secondary)] hover:text-[var(--tw-text)]'
                }`}
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span>{activeUnitShortLabel}</span>
                <span className="font-mono tabular-nums opacity-75">({scopedWords.length})</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 opacity-70 transition-transform duration-150 ${
                    unitPopoverOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {unitPopoverOpen && (
                <div
                  role="dialog"
                  aria-label="选择学习与复习单元"
                  className="absolute left-0 top-[calc(100%+8px)] w-[min(92vw,560px)] rounded-2xl border border-[var(--tw-border)] bg-[var(--tw-surface)] p-4 shadow-xl z-40 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--tw-text)]">
                      选择单元范围（{activeUnitLabel} · 共 {scopedWords.length} 词）
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedUnitsForBook([])}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          selectedUnits.length === 0
                            ? 'bg-[var(--tw-accent)] text-[var(--tw-accent-fg)]'
                            : 'bg-[var(--tw-elevated)] border border-[var(--tw-border)] text-[var(--tw-text-secondary)] hover:text-[var(--tw-text)]'
                        }`}
                      >
                        全册 · 期末 ({words.length})
                      </button>

                      {unitSummaries.length >= 4 && (
                        <>
                          <button
                            type="button"
                            onClick={() => setSelectedUnitsForBook(firstHalfUnits)}
                            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              isFirstHalfActive
                                ? 'bg-[var(--tw-accent)] text-[var(--tw-accent-fg)]'
                                : 'bg-[var(--tw-elevated)] border border-[var(--tw-border)] text-[var(--tw-text-secondary)] hover:text-[var(--tw-text)]'
                            }`}
                          >
                            前半册 · 期中 (1–{halfUnitSplit})
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedUnitsForBook(secondHalfUnits)}
                            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              isSecondHalfActive
                                ? 'bg-[var(--tw-accent)] text-[var(--tw-accent-fg)]'
                                : 'bg-[var(--tw-elevated)] border border-[var(--tw-border)] text-[var(--tw-text-secondary)] hover:text-[var(--tw-text)]'
                            }`}
                          >
                            后半册 ({halfUnitSplit + 1}–
                            {regularUnitSummaries.length >= 2
                              ? regularUnitSummaries.length
                              : unitSummaries.length}
                            {hasReviewUnit ? ' + Review' : ''})
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 max-h-60 overflow-y-auto pr-1">
                    {unitSummaries.map((u) => {
                      const isSelected = selectedUnits.length === 0 || selectedUnitSet.has(u.unit);
                      const isExplicitlyPicked = selectedUnitSet.has(u.unit);
                      return (
                        <button
                          key={u.unit}
                          type="button"
                          aria-pressed={isExplicitlyPicked}
                          onClick={() => toggleUnit(u.unit)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            isExplicitlyPicked
                              ? 'bg-[var(--tw-accent)] text-[var(--tw-accent-fg)] font-semibold'
                              : isSelected
                                ? 'bg-[var(--tw-elevated)] border border-[var(--tw-border)] text-[var(--tw-text)] hover:border-[var(--tw-accent)]'
                                : 'bg-transparent border border-[var(--tw-border-subtle)] text-[var(--tw-text-muted)] hover:text-[var(--tw-text)] hover:border-[var(--tw-border)]'
                          }`}
                        >
                          {isExplicitlyPicked && <Check className="h-3.5 w-3.5 shrink-0" />}
                          <span>{u.unit}</span>
                          <span
                            className={`font-mono tabular-nums ${
                              isExplicitlyPicked ? 'opacity-85' : 'text-[var(--tw-text-muted)]'
                            }`}
                          >
                            {u.learned}/{u.total}
                            {u.due > 0 ? ` · 复${u.due}` : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[var(--tw-border-subtle)] text-xs text-[var(--tw-text-muted)]">
                    <span>点击单元可单选或自由多选，自动保存记忆进度</span>
                    <button
                      type="button"
                      onClick={() => setUnitPopoverOpen(false)}
                      className="rounded-lg bg-[var(--tw-accent)] hover:bg-[var(--tw-accent-hover)] px-3 py-1 text-xs font-semibold text-[var(--tw-accent-fg)] transition-colors cursor-pointer"
                    >
                      完成
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="hidden xl:flex items-center gap-2 pl-1 text-xs text-[var(--tw-text-muted)]">
            {isExamMode ? (
              <>
                <span className="font-mono tabular-nums text-[var(--tw-accent-text)] font-medium">
                  待冲刺 {plan.atRiskCount}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  稳固 {plan.solidCount}/{scopedWords.length}
                </span>
              </>
            ) : (
              <>
                <span className="font-mono tabular-nums">待复 {plan.dueCount}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  已学 {plan.learnedCount}/{scopedWords.length}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {useUnitGoalDisplay ? `今日 ${todayCount} 词` : `今日 ${todayCount}/${settings.dailyGoal}`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Practice Mode segmented control */}
          <div className="flex items-center gap-0.5 rounded-lg bg-[var(--tw-elevated)] border border-[var(--tw-border)] p-0.5">
            {(
              [
                { id: 'typing', label: '跟打' },
                { id: 'dictation', label: '听写' },
              ] as Array<{ id: PracticeMode; label: string }>
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => onUpdateSettings({ practiceMode: mode.id })}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.practiceMode === mode.id
                    ? 'bg-[var(--tw-surface)] text-[var(--tw-text)] shadow-xs'
                    : 'text-[var(--tw-text-muted)] hover:text-[var(--tw-text)]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {/* Queue Strategy segmented control */}
          <div className="flex items-center gap-0.5 rounded-lg bg-[var(--tw-elevated)] border border-[var(--tw-border)] p-0.5">
            {(
              [
                { id: 'fsrs', label: '记忆曲线' },
                { id: 'exam', label: '考前冲刺' },
                { id: 'sequential', label: '顺序刷词' },
              ] as Array<{ id: QueueStrategy; label: string }>
            ).map((strategy) => (
              <button
                key={strategy.id}
                type="button"
                onClick={() => onUpdateSettings({ queueStrategy: strategy.id })}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.queueStrategy === strategy.id
                    ? 'bg-[var(--tw-surface)] text-[var(--tw-text)] shadow-xs'
                    : 'text-[var(--tw-text-muted)] hover:text-[var(--tw-text)]'
                }`}
              >
                {strategy.label}
              </button>
            ))}
          </div>

          {/* Exam Sprint compact popover trigger (only visible when in exam mode) */}
          {isExamMode && (
            <div ref={examPopoverRef} className="relative">
              <button
                type="button"
                aria-expanded={examPopoverOpen}
                onClick={() => {
                  setUnitPopoverOpen(false);
                  setExamPopoverOpen((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--tw-accent)] bg-[var(--tw-accent-soft)] px-2.5 py-1.5 text-xs font-medium text-[var(--tw-accent-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span className="font-mono tabular-nums">距考 {plan.daysUntilExam}天</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 opacity-70 transition-transform duration-150 ${
                    examPopoverOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {examPopoverOpen && (
                <div
                  role="dialog"
                  aria-label="考前冲刺记忆曲线配置"
                  className="absolute right-0 top-[calc(100%+8px)] w-[min(92vw,420px)] rounded-2xl border border-[var(--tw-border)] bg-[var(--tw-surface)] p-4 shadow-xl z-40 space-y-3.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--tw-text)]">考前冲刺日期与节奏</span>
                    <span className="font-mono tabular-nums text-[var(--tw-accent-text)] font-semibold">
                      考日留存 {plan.avgExamRetrievability}% / {Math.round(settings.fsrsRetention * 100)}%
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {[3, 7, 14, 30].map((d) => {
                      const presetDate = formatDateOffset(d);
                      const active = settings.examDate === presetDate;
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => onUpdateSettings({ examDate: presetDate })}
                          className={`rounded-md px-2.5 py-1 text-xs font-mono transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--tw-accent)] text-[var(--tw-accent-fg)] font-semibold'
                              : 'bg-[var(--tw-elevated)] border border-[var(--tw-border)] text-[var(--tw-text-secondary)] hover:text-[var(--tw-text)]'
                          }`}
                        >
                          {d}天
                        </button>
                      );
                    })}
                    <input
                      type="date"
                      aria-label="选择目标考试日期"
                      value={settings.examDate}
                      onChange={(e) => {
                        if (e.target.value) {
                          onUpdateSettings({ examDate: e.target.value });
                        }
                      }}
                      className="rounded-md border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-2 py-1 text-xs font-mono text-[var(--tw-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tw-accent)]"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[var(--tw-text-secondary)]">
                    <span className="font-mono tabular-nums">
                      建议节奏：约 <strong className="text-[var(--tw-text)]">{plan.suggestedDailyPace}</strong> 词/天
                    </span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[var(--tw-text)]">
                      <input
                        type="checkbox"
                        checked={settings.examInterleave}
                        onChange={(e) => onUpdateSettings({ examInterleave: e.target.checked })}
                        className="h-3.5 w-3.5 rounded accent-[var(--tw-accent)]"
                      />
                      <Shuffle className="h-3.5 w-3.5" />
                      <span>跨单元交错</span>
                    </label>
                  </div>

                  <div className="border-t border-[var(--tw-border-subtle)] pt-2.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => setShowStrategyGuide((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-[var(--tw-accent-text)] hover:underline underline-offset-2 cursor-pointer"
                    >
                      <Info className="h-3.5 w-3.5" />
                      <span>{showStrategyGuide ? '收起策略原理' : '查看考前记忆曲线原理'}</span>
                    </button>

                    {showStrategyGuide && (
                      <div className="space-y-2 text-[11px] text-[var(--tw-text-secondary)] leading-relaxed">
                        <p>
                          <strong className="text-[var(--tw-text)]">1. 间隔压缩（Cepeda &amp; Pashler）：</strong>
                          按距考天数将复习间隔动态压缩在剩余时间的 18%–30%，确保考前完成最后一次巩固。
                        </p>
                        <p>
                          <strong className="text-[var(--tw-text)]">2. FSRS 考日留存推算：</strong>
                          只把未学词与考日预计回忆率低于 {Math.round(settings.fsrsRetention * 100)}% 的薄弱词排入冲刺队列。
                        </p>
                        <p>
                          <strong className="text-[var(--tw-text)]">3. 跨单元交错（Rohrer &amp; Taylor）：</strong>
                          多单元复习时打散单元顺序交错提取，更贴近真实考卷情境。
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Two-Zone Sandbox: 65% Interactive Stage + 35% Concept & AI Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 space-y-3.5">
          <div className="rounded-2xl border border-[var(--tw-border)] tw-glass-card p-6 sm:p-9 min-h-[430px] flex flex-col justify-between">
            {loadingBook ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-[var(--tw-text-muted)]">
                <div className="h-6 w-6 rounded-full border-2 border-[var(--tw-accent)] border-t-transparent animate-spin" />
                <p className="text-sm">正在加载词库数据...</p>
              </div>
            ) : bookError ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-2 text-red-600 dark:text-red-400">
                <AlertTriangle className="h-6 w-6" />
                <p className="text-sm">{bookError}</p>
              </div>
            ) : scopedWords.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-2 text-[var(--tw-text-muted)]">
                <p className="text-sm">当前词书还没有单词，请前往「词库管理」添加词汇。</p>
              </div>
            ) : !currentWord && plan.scopeCompleted ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-8">
                <div className="h-12 w-12 rounded-2xl bg-[var(--tw-accent-soft)] text-[var(--tw-accent-text)] flex items-center justify-center">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="space-y-1.5 max-w-md">
                  <h2 className="font-display text-xl font-semibold text-[var(--tw-text)]">
                    {isExamMode ? '当前范围考前冲刺已全部达标' : '当前范围的到期与新词已全部完成'}
                  </h2>
                  <p className="text-sm text-[var(--tw-text-secondary)] leading-relaxed">
                    所选范围共 <span className="font-mono font-semibold">{scopedWords.length}</span> 词
                    {isExamMode
                      ? `，所有词汇的考试当日预计回忆率均已达标（平均 ${plan.avgExamRetrievability}%）。`
                      : `，已全部纳入 FSRS 记忆曲线调度，无需盲目重复刷已稳固词汇。`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAllowExtraPass(true)}
                    className="rounded-lg bg-[var(--tw-accent)] hover:bg-[var(--tw-accent-hover)] px-4 py-2 text-xs font-semibold text-[var(--tw-accent-fg)] transition-colors cursor-pointer"
                  >
                    继续强化巩固（从最易遗忘词开始）
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ practiceMode: 'dictation' });
                      setAllowExtraPass(true);
                    }}
                    className="rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-4 py-2 text-xs font-medium text-[var(--tw-text-secondary)] hover:text-[var(--tw-text)] transition-colors cursor-pointer"
                  >
                    切换听写模式进行考前自测
                  </button>
                </div>
              </div>
            ) : !currentWord ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-[var(--tw-text-muted)]">
                <p className="text-sm">当前队列中剩余词汇已全部跳过。</p>
                <button
                  type="button"
                  onClick={() => setSkippedKeys(new Set())}
                  className="rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3.5 py-1.5 text-xs font-medium text-[var(--tw-text)] hover:border-[var(--tw-accent)] transition-colors cursor-pointer"
                >
                  恢复已跳过词汇
                </button>
              </div>
            ) : (
              <>
                {/* Stage top bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--tw-text-muted)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[var(--tw-text-secondary)]">
                      {getCardStateLabel(currentRecord?.card.state)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{currentWord.word.includes(' ') ? '短语' : '单词'}</span>
                    {currentWord.unit && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[var(--tw-accent-text)]">{currentWord.unit}</span>
                      </>
                    )}
                    {isExamMode && currentRisk && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[var(--tw-text-secondary)]">
                          {currentRisk.isNew ? '考前未学' : `考日留存 ${Math.round(currentRisk.examR * 100)}%`}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      第 {(currentRecord?.totalReviews ?? 0) + 1} 次练习
                    </span>
                    {sessionMistakes > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-red-600 dark:text-red-400 font-mono tabular-nums">
                          本词误敲 {sessionMistakes} 次
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => speakEnglish(currentWord.word, settings.accent, settings.speechRate)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--tw-text-secondary)] hover:bg-[var(--tw-hover)] hover:text-[var(--tw-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[var(--tw-accent-text)]" />
                      <span className="font-mono">
                        {settings.accent} {phoneticText ? `/${phoneticText}/` : '朗读'}
                      </span>
                    </button>

                    {settings.practiceMode === 'dictation' && !wordCompleted && (
                      <button
                        type="button"
                        onClick={() => {
                          setUsedHint(true);
                          setRevealWord((prev) => !prev);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--tw-text-secondary)] hover:bg-[var(--tw-hover)] hover:text-[var(--tw-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{revealWord ? '隐藏拼写' : '提示拼写'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={resetWordInput}
                      aria-label="重置当前单词输入"
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--tw-text-muted)] hover:bg-[var(--tw-hover)] hover:text-[var(--tw-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>重打</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSkipWord}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--tw-text-muted)] hover:bg-[var(--tw-hover)] hover:text-[var(--tw-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>跳过</span>
                    </button>
                  </div>
                </div>

                {/* Focal Anchor: Typing Canvas */}
                <div className="my-10 flex flex-col items-center text-center space-y-6">
                  <div
                    key={shakeTick}
                    className={`font-mono font-semibold tracking-wider select-none flex flex-wrap justify-center ${
                      currentWord.word.length > 14
                        ? 'text-2xl sm:text-3xl md:text-4xl'
                        : 'text-4xl sm:text-5xl md:text-6xl'
                    } ${mistakeChar ? 'animate-key-shake' : ''}`}
                    aria-live="polite"
                  >
                    {currentWord.word.split('').map((char, idx) => {
                      const isTyped = idx < typed.length;
                      const isCurrent = idx === typed.length && !wordCompleted;
                      const isSpace = char === ' ';
                      const isHiddenDictation =
                        settings.practiceMode === 'dictation' && !isTyped && !revealWord && !wordCompleted;

                      let colorClass = 'text-[var(--tw-text-muted)] opacity-45';
                      if (isTyped || wordCompleted) {
                        colorClass = 'text-emerald-600 dark:text-emerald-400';
                      } else if (isCurrent && mistakeChar) {
                        colorClass = 'text-red-600 dark:text-red-400 border-b-2 border-red-500';
                      } else if (isCurrent) {
                        colorClass = 'text-[var(--tw-text)] border-b-2 border-[var(--tw-accent)]';
                      }

                      let rendered = char;
                      if (isSpace) {
                        rendered = isCurrent ? '␣' : '\u00A0';
                      } else if (isHiddenDictation) {
                        rendered = '_';
                      }

                      return (
                        <span
                          key={idx}
                          className={`inline-block pb-1 transition-colors duration-100 ${
                            isSpace ? 'min-w-[0.75ch] mx-0.5' : 'min-w-[0.65ch]'
                          } ${colorClass}`}
                        >
                          {rendered}
                        </span>
                      );
                    })}
                  </div>

                  {/* Dual-coded status feedback (color + icon + text) */}
                  <div className="min-h-[24px] flex items-center justify-center text-xs">
                    {mistakeChar ? (
                      <span className="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 font-medium">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>
                          误敲 "{mistakeChar}"，请继续输入正确字母
                          {settings.clearOnMistake ? '（已自动清空）' : ''}
                        </span>
                      </span>
                    ) : wordCompleted ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>输入完成 — 按 1-4 选择记忆反馈，或按 Enter 接受推荐评分</span>
                      </span>
                    ) : (
                      <span className="text-[var(--tw-text-muted)]">
                        {settings.practiceMode === 'dictation'
                          ? '听写模式已开启，直接敲击键盘默写（Tab 重听）'
                          : '直接敲击键盘开始跟打'}
                      </span>
                    )}
                  </div>

                  {/* Chinese Meaning */}
                  <div className="max-w-xl space-y-1.5 pt-2">
                    {currentWord.trans?.slice(0, 3).map((t, idx) => (
                      <p key={idx} className="text-base text-[var(--tw-text-secondary)] leading-relaxed">
                        {t.pos && (
                          <span className="font-mono text-xs font-medium text-[var(--tw-accent-text)] mr-2">
                            {t.pos}
                          </span>
                        )}
                        <span>{t.cn}</span>
                      </p>
                    ))}
                  </div>

                  {/* Quick built-in example sentence */}
                  {currentWord.sentences?.[0] && (settings.practiceMode === 'typing' || wordCompleted) && (
                    <div className="max-w-xl pt-3 border-t border-[var(--tw-border-subtle)] space-y-1">
                      <p className="text-sm text-[var(--tw-text-secondary)]">{currentWord.sentences[0].c}</p>
                      <p className="text-xs text-[var(--tw-text-muted)]">{currentWord.sentences[0].cn}</p>
                    </div>
                  )}
                </div>

                {/* FSRS Rating Deck */}
                <div className="pt-5 border-t border-[var(--tw-border-subtle)]">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {ratingPreviews.map((item) => {
                      const isRecommended = wordCompleted && item.rating === recommendedRating;
                      const toneStyles: Record<typeof item.tone, string> = {
                        red: 'hover:border-red-400 dark:hover:border-red-500 text-red-700 dark:text-red-300',
                        amber: 'hover:border-amber-400 dark:hover:border-amber-500 text-amber-700 dark:text-amber-300',
                        sky: 'hover:border-[var(--tw-accent)] text-[var(--tw-accent-text)]',
                        emerald: 'hover:border-emerald-500 dark:hover:border-emerald-400 text-emerald-700 dark:text-emerald-300',
                      };

                      return (
                        <button
                          key={item.keyHint}
                          type="button"
                          onClick={() => handleSubmitRating(item.rating)}
                          className={`rounded-xl border px-4 py-3 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tw-accent)] ${
                            isRecommended
                              ? 'border-[var(--tw-accent)] bg-[var(--tw-accent-soft)]'
                              : 'border-[var(--tw-border)] bg-[var(--tw-elevated)]'
                          } ${toneStyles[item.tone]}`}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold">{item.label}</span>
                            <kbd className="font-mono text-[11px] opacity-70">{item.keyHint}</kbd>
                          </div>
                          <div className="font-mono tabular-nums text-xs text-[var(--tw-text-muted)] mt-1">
                            {item.intervalText}后{item.isExamCapped ? ' · 考前压缩' : ''}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Live session strip & shortcut reference (subtle glass pill-free bar for contrast over scenic backdrop) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[var(--tw-border-subtle)] bg-[var(--tw-bg-glass)] backdrop-blur-sm px-3.5 py-2 text-xs text-[var(--tw-text-muted)]">
            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
              <span>速度 {wpm} WPM</span>
              <span aria-hidden="true">·</span>
              <span>正确率 {accuracy}%</span>
              <span aria-hidden="true">·</span>
              <span>连击 {streak}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span>Tab 重听</span>
              <span aria-hidden="true">·</span>
              <span>Ctrl+H 提示</span>
              <span aria-hidden="true">·</span>
              <span>Alt+A AI助学</span>
              <span aria-hidden="true">·</span>
              <span>1-4 / Enter 评分</span>
            </div>
          </div>
        </section>

        {/* Right Zone (35%): AI Assist & Dictionary Deck */}
        <div className="lg:col-span-4">
          <WordAiDeck
            word={currentWord}
            bookId={activeBook.id}
            bookName={activeBook.name}
            fsrsRecord={currentRecord}
            aiAssist={currentAiAssist}
            aiLoading={aiLoading}
            aiError={aiError}
            onGenerateAi={handleGenerateAi}
            upcomingWords={queue.slice(0, 30)}
            onJumpToWord={(item) => {
              setManualJumpWord(item);
              resetWordInput();
            }}
            accent={settings.accent}
            speechRate={settings.speechRate}
            examMode={isExamMode}
            wordRiskMap={plan.wordRiskMap}
          />
        </div>
      </div>
    </div>
  );
}
