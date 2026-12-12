export interface WordTrans {
  pos: string;
  cn: string;
}

export interface WordSentence {
  c: string;
  cn: string;
}

export interface WordPhrase {
  c: string;
  cn: string;
}

export interface WordSyno {
  pos: string;
  cn: string;
  ws: string[];
}

export interface WordEtymology {
  t: string;
  d: string;
}

export interface WordItem {
  id: string | number;
  word: string;
  unit?: string;
  phonetic0?: string; // UK
  phonetic1?: string; // US
  trans: WordTrans[];
  sentences?: WordSentence[];
  phrases?: WordPhrase[];
  synos?: WordSyno[];
  etymology?: WordEtymology[];
}

export interface WordBook {
  id: string;
  name: string;
  description: string;
  category: string;
  source: 'builtin' | 'custom';
  dataUrl?: string;
  wordCount: number;
  words?: WordItem[];
  createdAt: string;
}

export interface RawTypeWordsArticle {
  id: string | number;
  title: string;
  titleTranslate?: string;
  text: string;
  textTranslate?: string;
}

export interface ArticleSentence {
  en: string;
  zh: string;
}

export interface ArticleItem {
  id: string;
  title: string;
  titleTranslate: string;
  difficulty: string;
  sentences: ArticleSentence[];
}

export interface ArticleBook {
  id: string;
  name: string;
  description: string;
  category: string;
  source: 'builtin' | 'custom';
  dataUrl?: string;
  articleCount: number;
  articles?: ArticleItem[];
  createdAt: string;
}

export interface SerializedFsrsCard {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: string;
}

export interface FsrsWordRecord {
  wordKey: string;
  bookId: string;
  word: string;
  card: SerializedFsrsCard;
  mistakeCount: number;
  totalReviews: number;
  mastered: boolean;
  updatedAt: string;
}

export interface AiWordExample {
  en: string;
  zh: string;
  scene: string;
}

export interface AiWordSynonym {
  word: string;
  nuance: string;
}

export interface AiWordAssist {
  word: string;
  mnemonic: string;
  rootAnalysis: string;
  usageTip: string;
  examples: AiWordExample[];
  synonyms: AiWordSynonym[];
  generatedAt: string;
}

export interface AiGrammarPoint {
  title: string;
  explanation: string;
}

export interface AiKeyVocabulary {
  term: string;
  meaning: string;
}

export interface AiGrammarAssist {
  sentence: string;
  translation: string;
  structure: string;
  grammarPoints: AiGrammarPoint[];
  keyVocabulary: AiKeyVocabulary[];
  generatedAt: string;
}

export interface DailyStudyStat {
  date: string; // YYYY-MM-DD
  wordsPracticed: number;
  articlesCompleted: number;
  correctKeys: number;
  totalKeys: number;
  studySeconds: number;
}

export type KeySoundPreset = 'mech' | 'laptop' | 'vintage' | 'off';
export type PracticeMode = 'typing' | 'dictation';
export type QueueStrategy = 'fsrs' | 'exam' | 'sequential';
export type DailyGoalMode = 'unit' | 'words';
export type ActiveTab = 'words' | 'articles' | 'library' | 'settings';
export type DarkThemePreset = 'obsidian' | 'espresso' | 'forest' | 'nordic' | 'indigo';
export type BackgroundSceneId =
  | 'auto'
  | 'morning-meadow'
  | 'sunny-bookhouse'
  | 'starry-camping'
  | 'firefly-forest'
  | 'pure';

export interface AppSettings {
  theme: 'light' | 'dark';
  darkTheme: DarkThemePreset;
  backgroundScene: BackgroundSceneId;
  accent: 'US' | 'UK';
  speechRate: number;
  autoPronounce: boolean;
  keySound: KeySoundPreset;
  feedbackSound: boolean;
  clearOnMistake: boolean;
  skipPunctuation: boolean;
  fsrsRetention: number;
  dailyGoalMode: DailyGoalMode;
  dailyGoal: number;
  examDate: string; // YYYY-MM-DD
  examInterleave: boolean;
  bookUnitScopes: Record<string, string[]>;
  activeWordBookId: string;
  activeArticleBookId: string;
  practiceMode: PracticeMode;
  queueStrategy: QueueStrategy;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  settings: AppSettings;
  customWordBooks: WordBook[];
  customArticleBooks: ArticleBook[];
  fsrsRecords: Record<string, FsrsWordRecord>;
  dailyStats: Record<string, DailyStudyStat>;
  bookProgress: Record<string, number>;
}
