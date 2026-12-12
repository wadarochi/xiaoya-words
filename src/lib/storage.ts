import { get, set } from 'idb-keyval';
import type {
  AiGrammarAssist,
  AiWordAssist,
  AppSettings,
  ArticleBook,
  BackupPayload,
  DailyStudyStat,
  FsrsWordRecord,
  WordBook,
} from '../types';

const SETTINGS_KEY = 'typewords_studio_settings_v1';

const IDB_KEYS = {
  customWordBooks: 'tw_custom_word_books_v1',
  customArticleBooks: 'tw_custom_article_books_v1',
  fsrsRecords: 'tw_fsrs_records_v1',
  aiWordCache: 'tw_ai_word_cache_v1',
  aiGrammarCache: 'tw_ai_grammar_cache_v1',
  dailyStats: 'tw_daily_stats_v1',
  bookProgress: 'tw_book_progress_v1',
} as const;

function getFutureDateKey(daysAhead: number): string {
  const target = new Date(Date.now() + daysAhead * 86400000);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  darkTheme: 'obsidian',
  backgroundScene: 'auto',
  accent: 'US',
  speechRate: 1.0,
  autoPronounce: true,
  keySound: 'mech',
  feedbackSound: true,
  clearOnMistake: false,
  skipPunctuation: false,
  fsrsRetention: 0.9,
  dailyGoalMode: 'unit',
  dailyGoal: 20,
  examDate: getFutureDateKey(14),
  examInterleave: true,
  bookUnitScopes: {},
  activeWordBookId: 'cet4',
  activeArticleBookId: 'nce1',
  practiceMode: 'typing',
  queueStrategy: 'fsrs',
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in restricted iframe environments
  }
}

export async function loadCustomWordBooks(): Promise<WordBook[]> {
  return (await get<WordBook[]>(IDB_KEYS.customWordBooks)) ?? [];
}

export async function saveCustomWordBooks(books: WordBook[]): Promise<void> {
  await set(IDB_KEYS.customWordBooks, books);
}

export async function loadCustomArticleBooks(): Promise<ArticleBook[]> {
  return (await get<ArticleBook[]>(IDB_KEYS.customArticleBooks)) ?? [];
}

export async function saveCustomArticleBooks(books: ArticleBook[]): Promise<void> {
  await set(IDB_KEYS.customArticleBooks, books);
}

export async function loadFsrsRecords(): Promise<Record<string, FsrsWordRecord>> {
  return (await get<Record<string, FsrsWordRecord>>(IDB_KEYS.fsrsRecords)) ?? {};
}

export async function saveFsrsRecords(records: Record<string, FsrsWordRecord>): Promise<void> {
  await set(IDB_KEYS.fsrsRecords, records);
}

export async function loadAiWordCache(): Promise<Record<string, AiWordAssist>> {
  return (await get<Record<string, AiWordAssist>>(IDB_KEYS.aiWordCache)) ?? {};
}

export async function saveAiWordCache(cache: Record<string, AiWordAssist>): Promise<void> {
  await set(IDB_KEYS.aiWordCache, cache);
}

export async function loadAiGrammarCache(): Promise<Record<string, AiGrammarAssist>> {
  return (await get<Record<string, AiGrammarAssist>>(IDB_KEYS.aiGrammarCache)) ?? {};
}

export async function saveAiGrammarCache(cache: Record<string, AiGrammarAssist>): Promise<void> {
  await set(IDB_KEYS.aiGrammarCache, cache);
}

export async function loadDailyStats(): Promise<Record<string, DailyStudyStat>> {
  return (await get<Record<string, DailyStudyStat>>(IDB_KEYS.dailyStats)) ?? {};
}

export async function saveDailyStats(stats: Record<string, DailyStudyStat>): Promise<void> {
  await set(IDB_KEYS.dailyStats, stats);
}

export async function loadBookProgress(): Promise<Record<string, number>> {
  return (await get<Record<string, number>>(IDB_KEYS.bookProgress)) ?? {};
}

export async function saveBookProgress(progress: Record<string, number>): Promise<void> {
  await set(IDB_KEYS.bookProgress, progress);
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function buildBackupPayload(settings: AppSettings): Promise<BackupPayload> {
  const [customWordBooks, customArticleBooks, fsrsRecords, dailyStats, bookProgress] = await Promise.all([
    loadCustomWordBooks(),
    loadCustomArticleBooks(),
    loadFsrsRecords(),
    loadDailyStats(),
    loadBookProgress(),
  ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    customWordBooks,
    customArticleBooks,
    fsrsRecords,
    dailyStats,
    bookProgress,
  };
}

export async function restoreBackupPayload(payload: BackupPayload): Promise<AppSettings> {
  const mergedSettings: AppSettings = { ...DEFAULT_SETTINGS, ...(payload.settings || {}) };
  saveSettings(mergedSettings);
  await Promise.all([
    saveCustomWordBooks(Array.isArray(payload.customWordBooks) ? payload.customWordBooks : []),
    saveCustomArticleBooks(Array.isArray(payload.customArticleBooks) ? payload.customArticleBooks : []),
    saveFsrsRecords(payload.fsrsRecords && typeof payload.fsrsRecords === 'object' ? payload.fsrsRecords : {}),
    saveDailyStats(payload.dailyStats && typeof payload.dailyStats === 'object' ? payload.dailyStats : {}),
    saveBookProgress(payload.bookProgress && typeof payload.bookProgress === 'object' ? payload.bookProgress : {}),
  ]);
  return mergedSettings;
}

export async function clearLearningProgress(): Promise<void> {
  await Promise.all([
    saveFsrsRecords({}),
    saveDailyStats({}),
    saveBookProgress({}),
  ]);
}
