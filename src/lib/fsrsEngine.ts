import { createEmptyCard, fsrs, Rating, State, type Card, type Grade } from 'ts-fsrs';
import type { FsrsWordRecord, QueueStrategy, SerializedFsrsCard, WordItem } from '../types';

export { Rating, State };

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export function makeWordKey(bookId: string, word: string): string {
  return `${bookId}::${word.trim().toLowerCase()}`;
}

export function serializeCard(card: Card): SerializedFsrsCard {
  const c = card as Card & { elapsed_days?: number; learning_steps?: number };
  return {
    due: card.due instanceof Date ? card.due.toISOString() : new Date(card.due).toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: typeof c.elapsed_days === 'number' ? c.elapsed_days : 0,
    scheduled_days: card.scheduled_days,
    learning_steps: typeof c.learning_steps === 'number' ? c.learning_steps : 0,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review
      ? card.last_review instanceof Date
        ? card.last_review.toISOString()
        : new Date(card.last_review).toISOString()
      : undefined,
  };
}

export function deserializeCard(serialized?: SerializedFsrsCard): Card {
  if (!serialized) {
    return createEmptyCard(new Date());
  }
  return {
    due: new Date(serialized.due),
    stability: serialized.stability,
    difficulty: serialized.difficulty,
    elapsed_days: serialized.elapsed_days ?? 0,
    scheduled_days: serialized.scheduled_days ?? 0,
    learning_steps: serialized.learning_steps ?? 0,
    reps: serialized.reps ?? 0,
    lapses: serialized.lapses ?? 0,
    state: serialized.state ?? State.New,
    last_review: serialized.last_review ? new Date(serialized.last_review) : undefined,
  } as Card;
}

export function formatIntervalMs(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) {
    return `${minutes} 分钟`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return `${hours} 小时`;
  }
  const days = Math.round(hours / 24);
  if (days < 30) {
    return `${days} 天`;
  }
  const months = Math.round(days / 30);
  if (months < 12) {
    return `${months} 个月`;
  }
  return `${(days / 365).toFixed(1)} 年`;
}

export function formatDateOffset(daysAhead: number): string {
  const target = new Date(Date.now() + daysAhead * DAY_MS);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseExamTargetDate(examDateStr?: string): Date {
  if (examDateStr && /^\d{4}-\d{2}-\d{2}$/.test(examDateStr)) {
    const [y, m, d] = examDateStr.split('-').map(Number);
    // Anchor at 09:00 local time on exam morning
    const parsed = new Date(y, m - 1, d, 9, 0, 0, 0);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date(Date.now() + 14 * DAY_MS);
}

export function getDaysUntilExam(examDateStr?: string, nowMs = Date.now()): number {
  const target = parseExamTargetDate(examDateStr);
  const diffDays = (target.getTime() - nowMs) / DAY_MS;
  return Math.max(1, Math.ceil(diffDays));
}

/**
 * Predicts exact FSRS recall probability R(t, S) at a target date (e.g., exam morning).
 * Unlearned cards return 0.
 */
export function getWordRetrievability(
  record: FsrsWordRecord | undefined,
  targetDate: Date,
  retention = 0.9,
): number {
  if (!record || record.card.state === State.New || record.card.stability <= 0) {
    return 0;
  }
  const scheduler = fsrs({ request_retention: retention, enable_fuzz: false });
  const card = deserializeCard(record.card);
  const value = scheduler.retrievability(card, targetDate);
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

export interface ExamScheduleOptions {
  examMode?: boolean;
  examDate?: string;
}

/**
 * Cepeda & Pashler (2008) Temporal Ridgeline + Deadline-Aware FSRS Compression:
 * Standard infinite-horizon FSRS can schedule well-known cards past an upcoming exam date.
 * In Exam Mode, intervals for Hard/Good/Easy are bounded proportionally to remaining days
 * before the exam (optimal gap ~18%–30% of remaining horizon, capped before exam morning),
 * guaranteeing at least one final consolidation pass before the test without over-cramming.
 */
function computeExamCompressedIntervalMs(
  rawIntervalMs: number,
  rating: Grade,
  daysUntilExam: number,
): number {
  if (rating === Rating.Again) {
    return rawIntervalMs;
  }

  if (daysUntilExam <= 1) {
    const lastDayCaps: Record<number, number> = {
      [Rating.Hard]: 3 * HOUR_MS,
      [Rating.Good]: 6 * HOUR_MS,
      [Rating.Easy]: 12 * HOUR_MS,
    };
    return Math.min(rawIntervalMs, lastDayCaps[rating] ?? 6 * HOUR_MS);
  }

  const preExamHorizonMs = Math.max(8 * HOUR_MS, (daysUntilExam - 0.5) * DAY_MS);
  const ratio =
    rating === Rating.Hard
      ? 0.18
      : rating === Rating.Good
        ? 0.30
        : 0.52;
  const minFloorMs =
    rating === Rating.Hard
      ? 4 * HOUR_MS
      : rating === Rating.Good
        ? 8 * HOUR_MS
        : 12 * HOUR_MS;

  const capMs = Math.min(preExamHorizonMs, Math.max(minFloorMs, daysUntilExam * ratio * DAY_MS));
  return Math.min(rawIntervalMs, capMs);
}

export interface RatingPreview {
  rating: Grade;
  keyHint: string;
  label: string;
  intervalText: string;
  tone: 'red' | 'amber' | 'sky' | 'emerald';
  isExamCapped?: boolean;
}

export function getRatingPreviews(
  record?: FsrsWordRecord,
  retention = 0.9,
  options?: ExamScheduleOptions,
): RatingPreview[] {
  const now = new Date();
  const scheduler = fsrs({ request_retention: retention, enable_fuzz: !options?.examMode });
  const card = deserializeCard(record?.card);
  const outcomes = scheduler.repeat(card, now);
  const daysUntilExam = options?.examMode ? getDaysUntilExam(options.examDate, now.getTime()) : 0;

  const items: Array<{ rating: Grade; keyHint: string; label: string; tone: RatingPreview['tone'] }> = [
    { rating: Rating.Again, keyHint: '1', label: '重来', tone: 'red' },
    { rating: Rating.Hard, keyHint: '2', label: '困难', tone: 'amber' },
    { rating: Rating.Good, keyHint: '3', label: '良好', tone: 'sky' },
    { rating: Rating.Easy, keyHint: '4', label: '简单', tone: 'emerald' },
  ];

  return items.map((item) => {
    const nextCard = outcomes[item.rating].card;
    const rawDiffMs = Math.max(60000, nextCard.due.getTime() - now.getTime());
    const finalDiffMs = options?.examMode
      ? computeExamCompressedIntervalMs(rawDiffMs, item.rating, daysUntilExam)
      : rawDiffMs;

    return {
      ...item,
      intervalText: formatIntervalMs(finalDiffMs),
      isExamCapped: Boolean(options?.examMode && finalDiffMs < rawDiffMs - 60000),
    };
  });
}

export function applyFsrsReview(
  existing: FsrsWordRecord | undefined,
  rating: Grade,
  meta: { bookId: string; word: string; mistakesInSession: number },
  retention = 0.9,
  options?: ExamScheduleOptions,
): FsrsWordRecord {
  const now = new Date();
  const scheduler = fsrs({ request_retention: retention, enable_fuzz: !options?.examMode });
  const prevCard = deserializeCard(existing?.card);
  const outcome = scheduler.repeat(prevCard, now)[rating];
  const nextCard = { ...outcome.card };

  if (options?.examMode) {
    const daysUntilExam = getDaysUntilExam(options.examDate, now.getTime());
    const rawDiffMs = Math.max(60000, nextCard.due.getTime() - now.getTime());
    const compressedMs = computeExamCompressedIntervalMs(rawDiffMs, rating, daysUntilExam);
    if (compressedMs < rawDiffMs) {
      nextCard.due = new Date(now.getTime() + compressedMs);
      nextCard.scheduled_days = Math.max(0, Math.round(compressedMs / DAY_MS));
    }
  }

  const nextSerialized = serializeCard(nextCard);
  const wordKey = makeWordKey(meta.bookId, meta.word);

  return {
    wordKey,
    bookId: meta.bookId,
    word: meta.word,
    card: nextSerialized,
    mistakeCount: (existing?.mistakeCount ?? 0) + meta.mistakesInSession,
    totalReviews: (existing?.totalReviews ?? 0) + 1,
    mastered: rating === Rating.Easy && nextSerialized.scheduled_days >= 14,
    updatedAt: now.toISOString(),
  };
}

export function isRecordDue(record: FsrsWordRecord, now = Date.now()): boolean {
  return new Date(record.card.due).getTime() <= now;
}

export function getCardStateLabel(state?: number): string {
  switch (state) {
    case State.Learning:
      return '学习中';
    case State.Review:
      return '复习巩固';
    case State.Relearning:
      return '重新学习';
    case State.New:
    default:
      return '新词';
  }
}

export function suggestFsrsRating(mistakes: number, usedHint: boolean): Grade {
  if (usedHint || mistakes >= 3) return Rating.Again;
  if (mistakes >= 1) return Rating.Hard;
  return Rating.Good;
}

/**
 * Cross-Unit Interleaving (Rohrer & Taylor, 2007; Bjork's Desirable Difficulties):
 * Takes risk-ordered words across multiple units and interleaves them across units
 * so consecutive prompts come from different units while preserving urgency bands.
 */
function interleaveAcrossUnits(items: WordItem[]): WordItem[] {
  if (items.length <= 2) return items;

  const buckets = new Map<string, WordItem[]>();
  for (const item of items) {
    const unitKey = item.unit || '__default__';
    let list = buckets.get(unitKey);
    if (!list) {
      list = [];
      buckets.set(unitKey, list);
    }
    list.push(item);
  }

  if (buckets.size <= 1) return items;

  const result: WordItem[] = [];
  let lastUnit = '';

  while (result.length < items.length) {
    // Pick the non-empty bucket with the largest remaining queue, avoiding lastUnit if possible
    let bestKey = '';
    let bestLen = -1;

    for (const [key, list] of buckets.entries()) {
      if (list.length === 0) continue;
      if (key === lastUnit) continue;
      if (list.length > bestLen) {
        bestLen = list.length;
        bestKey = key;
      }
    }

    // Fallback to lastUnit if it is the only bucket left
    if (!bestKey) {
      for (const [key, list] of buckets.entries()) {
        if (list.length > 0) {
          bestKey = key;
          break;
        }
      }
    }

    if (!bestKey) break;
    const picked = buckets.get(bestKey)!.shift()!;
    result.push(picked);
    lastUnit = bestKey;
  }

  return result;
}

export interface WordRiskInfo {
  examR: number;
  nowR: number;
  isAtRisk: boolean;
  isDue: boolean;
  isNew: boolean;
}

export interface ScopedPracticePlan {
  queue: WordItem[];
  activeRemainingCount: number;
  dueCount: number;
  newCount: number;
  learnedCount: number;
  atRiskCount: number;
  solidCount: number;
  avgExamRetrievability: number; // 0..100
  daysUntilExam: number;
  suggestedDailyPace: number;
  isInterleaved: boolean;
  scopeCompleted: boolean;
  wordRiskMap: Record<string, WordRiskInfo>;
}

export function buildScopedPracticePlan(params: {
  scopedWords: WordItem[];
  bookId: string;
  fsrsRecords: Record<string, FsrsWordRecord>;
  strategy: QueueStrategy;
  retention: number;
  examDate: string;
  examInterleave: boolean;
  activeCursor: number;
  skippedKeys: Set<string>;
  allowExtraPass: boolean;
}): ScopedPracticePlan {
  const {
    scopedWords,
    bookId,
    fsrsRecords,
    strategy,
    retention,
    examDate,
    examInterleave,
    activeCursor,
    skippedKeys,
    allowExtraPass,
  } = params;

  const nowMs = Date.now();
  const nowDate = new Date(nowMs);
  const examTargetDate = parseExamTargetDate(examDate);
  const daysUntilExam = getDaysUntilExam(examDate, nowMs);

  let dueCount = 0;
  let newCount = 0;
  let learnedCount = 0;
  let atRiskCount = 0;
  let solidCount = 0;
  let totalExamR = 0;

  const wordRiskMap: Record<string, WordRiskInfo> = {};

  for (const w of scopedWords) {
    const key = makeWordKey(bookId, w.word);
    const rec = fsrsRecords[key];
    const isNew = !rec;
    const isDue = Boolean(rec && isRecordDue(rec, nowMs));
    const nowR = getWordRetrievability(rec, nowDate, retention);
    const examR = getWordRetrievability(rec, examTargetDate, retention);

    // A word is "at risk for the exam" if it hasn't been learned, is currently due,
    // or its predicted recall probability on exam morning falls below target retention.
    const isAtRisk = isNew || isDue || examR < retention;

    wordRiskMap[key] = { examR, nowR, isAtRisk, isDue, isNew };
    totalExamR += examR;

    if (isNew) {
      newCount += 1;
    } else {
      learnedCount += 1;
      if (isDue) dueCount += 1;
    }

    if (isAtRisk) {
      atRiskCount += 1;
    } else {
      solidCount += 1;
    }
  }

  const avgExamRetrievability =
    scopedWords.length > 0 ? Math.round((totalExamR / scopedWords.length) * 100) : 0;
  const suggestedDailyPace =
    atRiskCount > 0 ? Math.max(1, Math.ceil(atRiskCount / Math.max(1, daysUntilExam))) : 0;

  if (scopedWords.length === 0) {
    return {
      queue: [],
      activeRemainingCount: 0,
      dueCount: 0,
      newCount: 0,
      learnedCount: 0,
      atRiskCount: 0,
      solidCount: 0,
      avgExamRetrievability: 0,
      daysUntilExam,
      suggestedDailyPace: 0,
      isInterleaved: false,
      scopeCompleted: false,
      wordRiskMap,
    };
  }

  // Strategy 1: Sequential walkthrough of selected units
  if (strategy === 'sequential') {
    const safeCursor = Math.min(Math.max(0, activeCursor), scopedWords.length - 1);
    const ordered = [...scopedWords.slice(safeCursor), ...scopedWords.slice(0, safeCursor)].filter(
      (w) => !skippedKeys.has(makeWordKey(bookId, w.word)),
    );
    return {
      queue: ordered,
      activeRemainingCount: ordered.length,
      dueCount,
      newCount,
      learnedCount,
      atRiskCount,
      solidCount,
      avgExamRetrievability,
      daysUntilExam,
      suggestedDailyPace,
      isInterleaved: false,
      scopeCompleted: false,
      wordRiskMap,
    };
  }

  // Strategy 2: Exam Sprint Mode (Cepeda Temporal Ridgeline + Exam-Day R Projection + Cross-Unit Interleaving)
  if (strategy === 'exam') {
    const highRisk: WordItem[] = [];
    const borderlineRisk: WordItem[] = [];
    const solidWords: WordItem[] = [];

    for (const w of scopedWords) {
      const key = makeWordKey(bookId, w.word);
      if (skippedKeys.has(key)) continue;
      const risk = wordRiskMap[key];
      if (!risk.isAtRisk) {
        solidWords.push(w);
      } else if (risk.isNew || risk.isDue || risk.examR < Math.max(0.65, retention - 0.16)) {
        highRisk.push(w);
      } else {
        borderlineRisk.push(w);
      }
    }

    const riskComparator = (a: WordItem, b: WordItem) => {
      const keyA = makeWordKey(bookId, a.word);
      const keyB = makeWordKey(bookId, b.word);
      const rA = wordRiskMap[keyA];
      const rB = wordRiskMap[keyB];
      const recA = fsrsRecords[keyA];
      const recB = fsrsRecords[keyB];

      // Lowest predicted exam-day retrievability comes first; break ties by lapses + mistakes
      const scoreA = rA.examR - (recA?.card.lapses ?? 0) * 0.04 - Math.min(0.15, (recA?.mistakeCount ?? 0) * 0.015);
      const scoreB = rB.examR - (recB?.card.lapses ?? 0) * 0.04 - Math.min(0.15, (recB?.mistakeCount ?? 0) * 0.015);
      return scoreA - scoreB;
    };

    highRisk.sort(riskComparator);
    borderlineRisk.sort(riskComparator);
    solidWords.sort(riskComparator);

    const distinctUnitsInActive = new Set([...highRisk, ...borderlineRisk].map((w) => w.unit || '')).size;
    const shouldInterleave = examInterleave && distinctUnitsInActive >= 2;

    const orderedHigh = shouldInterleave ? interleaveAcrossUnits(highRisk) : highRisk;
    const orderedBorderline = shouldInterleave ? interleaveAcrossUnits(borderlineRisk) : borderlineRisk;
    const activeQueue = [...orderedHigh, ...orderedBorderline];
    const scopeCompleted = activeQueue.length === 0;

    return {
      queue: scopeCompleted && allowExtraPass ? solidWords : activeQueue,
      activeRemainingCount: activeQueue.length,
      dueCount,
      newCount,
      learnedCount,
      atRiskCount,
      solidCount,
      avgExamRetrievability,
      daysUntilExam,
      suggestedDailyPace,
      isInterleaved: shouldInterleave,
      scopeCompleted,
      wordRiskMap,
    };
  }

  // Strategy 3: Standard Unit-Scoped FSRS (due first -> new words in unit order)
  const dueWords: WordItem[] = [];
  const newWords: WordItem[] = [];
  const futureWords: WordItem[] = [];

  for (const w of scopedWords) {
    const key = makeWordKey(bookId, w.word);
    if (skippedKeys.has(key)) continue;
    const rec = fsrsRecords[key];
    if (!rec) {
      newWords.push(w);
    } else if (isRecordDue(rec, nowMs)) {
      dueWords.push(w);
    } else {
      futureWords.push(w);
    }
  }

  dueWords.sort((a, b) => {
    const ra = fsrsRecords[makeWordKey(bookId, a.word)];
    const rb = fsrsRecords[makeWordKey(bookId, b.word)];
    return new Date(ra.card.due).getTime() - new Date(rb.card.due).getTime();
  });

  futureWords.sort((a, b) => {
    const keyA = makeWordKey(bookId, a.word);
    const keyB = makeWordKey(bookId, b.word);
    return wordRiskMap[keyA].nowR - wordRiskMap[keyB].nowR;
  });

  const activeQueue = [...dueWords, ...newWords];
  const scopeCompleted = activeQueue.length === 0;

  return {
    queue: scopeCompleted && allowExtraPass ? futureWords : activeQueue,
    activeRemainingCount: activeQueue.length,
    dueCount,
    newCount,
    learnedCount,
    atRiskCount,
    solidCount,
    avgExamRetrievability,
    daysUntilExam,
    suggestedDailyPace,
    isInterleaved: false,
    scopeCompleted,
    wordRiskMap,
  };
}
