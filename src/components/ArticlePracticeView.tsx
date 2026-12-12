import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Languages,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { requestArticleGrammar } from '../lib/api';
import { playCorrectSound, playErrorSound, playKeystrokeSound, speakEnglish } from '../lib/audio';
import type { AiGrammarAssist, AppSettings, ArticleBook, ArticleItem } from '../types';

interface ArticlePracticeViewProps {
  books: ArticleBook[];
  activeBook: ArticleBook;
  articles: ArticleItem[];
  loadingBook: boolean;
  bookError: string | null;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  aiGrammarCache: Record<string, AiGrammarAssist>;
  onSaveAiGrammarCache: (key: string, data: AiGrammarAssist) => void;
  onArticleCompleted: () => void;
}

const PUNCTUATION_RE = /^[,.;:!?'"()\-—]$/;

function normalizeSentenceKey(sentence: string): string {
  return sentence.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function ArticlePracticeView({
  books,
  activeBook,
  articles,
  loadingBook,
  bookError,
  settings,
  onUpdateSettings,
  aiGrammarCache,
  onSaveAiGrammarCache,
  onArticleCompleted,
}: ArticlePracticeViewProps) {
  const [articleIndex, setArticleIndex] = useState(0);
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [mistakeChar, setMistakeChar] = useState<string | null>(null);
  const [shakeTick, setShakeTick] = useState(0);
  const [showTranslation, setShowTranslation] = useState(true);
  const [hideSource, setHideSource] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [totalKeys, setTotalKeys] = useState(0);
  const [correctKeys, setCorrectKeys] = useState(0);

  // AI grammar state
  const [inspectedSentence, setInspectedSentence] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const safeArticleIndex = articles.length > 0 ? Math.min(articleIndex, articles.length - 1) : 0;
  const currentArticle = articles[safeArticleIndex] ?? null;
  const sentences = currentArticle?.sentences ?? [];
  const currentSentence = sentences[sentenceIndex] ?? null;

  const targetSentenceForAi = inspectedSentence || currentSentence?.en || '';
  const grammarCacheKey = targetSentenceForAi ? normalizeSentenceKey(targetSentenceForAi) : '';
  const activeGrammar = grammarCacheKey ? aiGrammarCache[grammarCacheKey] : undefined;

  const resetArticleProgress = useCallback(() => {
    setSentenceIndex(0);
    setTyped('');
    setMistakeChar(null);
    setCompleted(false);
    setTotalKeys(0);
    setCorrectKeys(0);
    setInspectedSentence('');
    setAiError(null);
  }, []);

  useEffect(() => {
    setArticleIndex(0);
    resetArticleProgress();
  }, [activeBook.id, resetArticleProgress]);

  useEffect(() => {
    resetArticleProgress();
  }, [safeArticleIndex, resetArticleProgress]);

  const advanceOverSkippedPunctuation = useCallback(
    (source: string, nextTyped: string): string => {
      if (!settings.skipPunctuation) return nextTyped;
      let cursor = nextTyped;
      while (cursor.length < source.length && PUNCTUATION_RE.test(source[cursor.length])) {
        cursor += source[cursor.length];
      }
      return cursor;
    },
    [settings.skipPunctuation],
  );

  const handleRequestGrammar = useCallback(
    async (sentence: string, forceRefresh = false) => {
      const trimmed = sentence.trim();
      if (!trimmed) return;
      setInspectedSentence(trimmed);
      const key = normalizeSentenceKey(trimmed);
      if (!forceRefresh && aiGrammarCache[key]) {
        setAiError(null);
        return;
      }

      setAiLoading(true);
      setAiError(null);
      try {
        const result = await requestArticleGrammar({
          sentence: trimmed,
          articleTitle: currentArticle?.title,
        });
        onSaveAiGrammarCache(key, result);
      } catch (err) {
        setAiError(err instanceof Error ? err.message : '语法解析请求失败，请重试');
      } finally {
        setAiLoading(false);
      }
    },
    [aiGrammarCache, currentArticle?.title, onSaveAiGrammarCache],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!currentSentence || completed) return;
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
        speakEnglish(currentSentence.en, settings.accent, settings.speechRate);
        return;
      }

      if ((e.ctrlKey || e.metaKey || e.altKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        void handleRequestGrammar(currentSentence.en, false);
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

      const source = currentSentence.en;
      const currentPos = advanceOverSkippedPunctuation(source, typed);
      const expected = source[currentPos.length];
      if (!expected) return;

      setTotalKeys((n) => n + 1);
      const normalizedKey = e.key;
      const isMatch =
        normalizedKey === expected ||
        normalizedKey.toLowerCase() === expected.toLowerCase() ||
        (expected === '’' && normalizedKey === "'") ||
        (expected === '“' && normalizedKey === '"') ||
        (expected === '”' && normalizedKey === '"');

      if (isMatch) {
        playKeystrokeSound(settings.keySound);
        setMistakeChar(null);
        setCorrectKeys((n) => n + 1);

        const nextTyped = advanceOverSkippedPunctuation(source, currentPos + expected);
        setTyped(nextTyped);

        if (nextTyped.length >= source.length) {
          playCorrectSound(settings.feedbackSound);
          if (sentenceIndex + 1 < sentences.length) {
            const nextIdx = sentenceIndex + 1;
            setSentenceIndex(nextIdx);
            setTyped('');
            setInspectedSentence('');
            if (settings.autoPronounce && sentences[nextIdx]) {
              speakEnglish(sentences[nextIdx].en, settings.accent, settings.speechRate);
            }
          } else {
            setCompleted(true);
            onArticleCompleted();
          }
        }
      } else {
        playErrorSound(settings.feedbackSound);
        setMistakeChar(e.key);
        setShakeTick((t) => t + 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentSentence,
    completed,
    typed,
    sentenceIndex,
    sentences,
    settings,
    advanceOverSkippedPunctuation,
    handleRequestGrammar,
    onArticleCompleted,
  ]);

  const accuracy = totalKeys > 0 ? Math.round((correctKeys / totalKeys) * 100) : 100;

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 py-4 lg:py-5 space-y-4">
      {/* Compact glass header controls */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between rounded-xl border border-[var(--tw-border)] tw-glass-card px-3 py-2">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-[var(--tw-text-muted)]">
          <label htmlFor="active-article-book" className="sr-only">
            选择文章合集
          </label>
          <select
            id="active-article-book"
            value={activeBook.id}
            onChange={(e) => onUpdateSettings({ activeArticleBookId: e.target.value })}
            className="rounded-lg border border-[var(--tw-border)] bg-[var(--tw-surface)] px-3 py-1.5 text-sm font-medium text-[var(--tw-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tw-accent)]"
          >
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.articleCount})
              </option>
            ))}
          </select>

          {articles.length > 0 && (
            <select
              aria-label="选择文章篇目"
              value={safeArticleIndex}
              onChange={(e) => setArticleIndex(Number(e.target.value))}
              className="rounded-lg border border-[var(--tw-border)] bg-[var(--tw-surface)] px-3 py-1.5 text-sm text-[var(--tw-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tw-accent)]"
            >
              {articles.map((art, idx) => (
                <option key={art.id} value={idx}>
                  {idx + 1}. {art.title}
                </option>
              ))}
            </select>
          )}

          {currentArticle && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                进度 {completed ? sentences.length : sentenceIndex + 1} / {sentences.length} 句
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">正确率 {accuracy}%</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTranslation((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showTranslation
                ? 'border-[var(--tw-accent)] bg-[var(--tw-accent-soft)] text-[var(--tw-accent-text)]'
                : 'border-[var(--tw-border)] bg-[var(--tw-surface)] text-[var(--tw-text-secondary)] hover:bg-[var(--tw-hover)]'
            }`}
          >
            <Languages className="h-3.5 w-3.5" />
            <span>{showTranslation ? '显示译文' : '隐藏译文'}</span>
          </button>

          <button
            type="button"
            onClick={() => setHideSource((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              hideSource
                ? 'border-[var(--tw-accent)] bg-[var(--tw-accent-soft)] text-[var(--tw-accent-text)]'
                : 'border-[var(--tw-border)] bg-[var(--tw-surface)] text-[var(--tw-text-secondary)] hover:bg-[var(--tw-hover)]'
            }`}
          >
            {hideSource ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{hideSource ? '听打盲填' : '显示原文'}</span>
          </button>

          <button
            type="button"
            onClick={resetArticleProgress}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--tw-border)] bg-[var(--tw-surface)] px-3 py-1.5 text-xs font-medium text-[var(--tw-text-secondary)] hover:bg-[var(--tw-hover)] hover:text-[var(--tw-text)] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>重练本篇</span>
          </button>
        </div>
      </div>

      {/* Two-Zone Article Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 rounded-2xl border border-[var(--tw-border)] tw-glass-card p-6 sm:p-9 space-y-6">
          {loadingBook ? (
            <div className="py-20 flex flex-col items-center gap-3 text-[var(--tw-text-muted)]">
              <div className="h-6 w-6 rounded-full border-2 border-[var(--tw-accent)] border-t-transparent animate-spin" />
              <p className="text-sm">正在加载文章集...</p>
            </div>
          ) : bookError ? (
            <div className="py-20 text-center text-sm text-red-600 dark:text-red-400">{bookError}</div>
          ) : !currentArticle ? (
            <div className="py-20 text-center text-sm text-[var(--tw-text-muted)]">
              当前文章集暂无篇目，请前往「词库管理」新建文章。
            </div>
          ) : (
            <>
              <div className="border-b border-[var(--tw-border-subtle)] pb-5 flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-semibold text-[var(--tw-text)]">
                    {currentArticle.title}
                  </h1>
                  <p className="text-sm text-[var(--tw-text-muted)] mt-1">
                    {currentArticle.titleTranslate || currentArticle.difficulty}
                  </p>
                </div>
                {currentSentence && (
                  <button
                    type="button"
                    onClick={() => speakEnglish(currentSentence.en, settings.accent, settings.speechRate)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--tw-accent-text)] hover:bg-[var(--tw-accent-soft)] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>朗读当前句 (Tab)</span>
                  </button>
                )}
              </div>

              {completed && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                        本篇文章跟打完成
                      </p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5 font-mono tabular-nums">
                        共 {sentences.length} 句 · 最终正确率 {accuracy}%
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={resetArticleProgress}
                      className="rounded-lg border border-emerald-300 dark:border-emerald-700 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors whitespace-nowrap"
                    >
                      再练一遍
                    </button>
                    {safeArticleIndex + 1 < articles.length && (
                      <button
                        type="button"
                        onClick={() => setArticleIndex((i) => i + 1)}
                        className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap"
                      >
                        下一篇文章
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="divide-y divide-[var(--tw-border-subtle)]">
                {sentences.map((sent, idx) => {
                  const isDone = completed || idx < sentenceIndex;
                  const isActive = !completed && idx === sentenceIndex;

                  return (
                    <div
                      key={idx}
                      className={`py-5 transition-colors ${isActive ? 'opacity-100' : isDone ? 'opacity-75' : 'opacity-65 hover:opacity-90'}`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div
                          className="flex-1 space-y-2 cursor-pointer"
                          onClick={() => {
                            if (!isActive) {
                              setSentenceIndex(idx);
                              setTyped('');
                              setMistakeChar(null);
                              setCompleted(false);
                            }
                          }}
                        >
                          {isActive ? (
                            <div
                              key={shakeTick}
                              className={`font-mono text-lg sm:text-xl leading-relaxed tracking-normal break-words ${
                                mistakeChar ? 'animate-key-shake' : ''
                              }`}
                            >
                              {sent.en.split('').map((ch, cIdx) => {
                                const typedSoFar = advanceOverSkippedPunctuation(sent.en, typed);
                                const charDone = cIdx < typedSoFar.length;
                                const charActive = cIdx === typedSoFar.length;
                                let cls = 'text-[var(--tw-text-muted)]';
                                if (charDone) {
                                  cls = 'text-emerald-600 dark:text-emerald-400';
                                } else if (charActive && mistakeChar) {
                                  cls = 'text-red-600 dark:text-red-400 border-b-2 border-red-500';
                                } else if (charActive) {
                                  cls = 'text-[var(--tw-text)] border-b-2 border-[var(--tw-accent)]';
                                }

                                const displayChar =
                                  hideSource && !charDone ? (ch === ' ' ? ' ' : '_') : ch;

                                return (
                                  <span key={cIdx} className={cls}>
                                    {displayChar}
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <p
                              className={`font-mono text-base leading-relaxed ${
                                isDone
                                  ? 'text-emerald-700 dark:text-emerald-400/90'
                                  : 'text-[var(--tw-text-secondary)]'
                              }`}
                            >
                              {sent.en}
                            </p>
                          )}

                          {showTranslation && sent.zh && (
                            <p className="text-sm text-[var(--tw-text-muted)] leading-relaxed">
                              {sent.zh}
                            </p>
                          )}

                          {isActive && mistakeChar && (
                            <p className="inline-flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 font-medium">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>误敲 "{mistakeChar}"，请核对当前下划线字符</span>
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0 pt-0.5">
                          <button
                            type="button"
                            onClick={() => speakEnglish(sent.en, settings.accent, settings.speechRate)}
                            aria-label="朗读此句"
                            className="p-2 rounded-lg text-[var(--tw-text-muted)] hover:text-[var(--tw-accent-text)] hover:bg-[var(--tw-hover)] transition-colors"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRequestGrammar(sent.en, false)}
                            aria-label="AI 语法解析此句"
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--tw-text-secondary)] hover:text-[var(--tw-accent-text)] hover:bg-[var(--tw-hover)] transition-colors whitespace-nowrap"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">语法精讲</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* Right Zone: AI Grammar Breakdown Deck */}
        <aside className="lg:col-span-4 rounded-2xl border border-[var(--tw-border)] tw-glass-card p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--tw-text)]">
                AI 句子语法精讲
              </h2>
              <p className="text-xs text-[var(--tw-text-muted)] mt-0.5">
                主干拆解 · 语法要点 · 固定搭配
              </p>
            </div>
            <button
              type="button"
              disabled={!targetSentenceForAi || aiLoading}
              onClick={() => void handleRequestGrammar(targetSentenceForAi, Boolean(activeGrammar))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tw-accent)] hover:bg-[var(--tw-accent-hover)] disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-[var(--tw-accent-fg)] transition-colors whitespace-nowrap shrink-0"
            >
              {activeGrammar ? (
                <RefreshCw className={`h-3.5 w-3.5 ${aiLoading ? 'animate-spin' : ''}`} />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>{aiLoading ? '分析中...' : activeGrammar ? '重新分析' : '解析当前句'}</span>
            </button>
          </div>

          {targetSentenceForAi && (
            <p className="font-mono text-xs text-[var(--tw-text-secondary)] bg-[var(--tw-elevated)] border border-[var(--tw-border-subtle)] rounded-xl p-3.5 leading-relaxed">
              {targetSentenceForAi}
            </p>
          )}

          {aiError && (
            <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-4 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p>{aiError}</p>
                <button
                  type="button"
                  onClick={() => void handleRequestGrammar(targetSentenceForAi, true)}
                  className="font-medium underline underline-offset-2"
                >
                  重试分析
                </button>
              </div>
            </div>
          )}

          {aiLoading && !activeGrammar && (
            <div className="space-y-4 animate-pulse">
              <div className="h-4 w-24 rounded bg-[var(--tw-elevated)]" />
              <div className="h-14 w-full rounded bg-[var(--tw-elevated)]" />
              <div className="h-4 w-28 rounded bg-[var(--tw-elevated)]" />
              <div className="h-24 w-full rounded bg-[var(--tw-elevated)]" />
            </div>
          )}

          {!aiLoading && !activeGrammar && !aiError && (
            <div className="py-6 border-t border-[var(--tw-border-subtle)] text-sm text-[var(--tw-text-secondary)] space-y-2 leading-relaxed">
              <p>
                点击上方「解析当前句」、任意句右侧的「语法精讲」，或按 <kbd className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--tw-elevated)] border border-[var(--tw-border)] text-[var(--tw-text)]">Alt + A</kbd>，即可拆解句子主干结构与关键语法。
              </p>
            </div>
          )}

          {activeGrammar && (
            <div className="divide-y divide-[var(--tw-border-subtle)] text-sm">
              <section className="pb-4 space-y-1.5">
                <h3 className="text-xs font-semibold text-[var(--tw-text-muted)]">自然意译</h3>
                <p className="text-[var(--tw-text)] leading-relaxed">{activeGrammar.translation}</p>
              </section>

              <section className="py-4 space-y-1.5">
                <h3 className="text-xs font-semibold text-[var(--tw-text-muted)]">句法主干拆解</h3>
                <p className="text-[var(--tw-text-secondary)] leading-relaxed">{activeGrammar.structure}</p>
              </section>

              {activeGrammar.grammarPoints.length > 0 && (
                <section className="py-4 space-y-3">
                  <h3 className="text-xs font-semibold text-[var(--tw-text-muted)]">核心语法点</h3>
                  <ul className="space-y-3 text-xs">
                    {activeGrammar.grammarPoints.map((gp, idx) => (
                      <li key={idx} className="space-y-1">
                        <p className="font-semibold text-[var(--tw-text)]">{gp.title}</p>
                        <p className="text-[var(--tw-text-secondary)] leading-relaxed">{gp.explanation}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {activeGrammar.keyVocabulary.length > 0 && (
                <section className="pt-4 space-y-2">
                  <h3 className="text-xs font-semibold text-[var(--tw-text-muted)]">关键表达</h3>
                  <ul className="space-y-2 text-xs">
                    {activeGrammar.keyVocabulary.map((kv, idx) => (
                      <li key={idx} className="flex items-baseline justify-between gap-2">
                        <span className="font-mono font-semibold text-[var(--tw-text)]">{kv.term}</span>
                        <span className="text-[var(--tw-text-muted)] text-right">{kv.meaning}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
