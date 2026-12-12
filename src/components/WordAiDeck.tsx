import { AlertCircle, BookOpen, RefreshCw, Sparkles, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { getCardStateLabel, makeWordKey, type WordRiskInfo } from '../lib/fsrsEngine';
import { speakEnglish } from '../lib/audio';
import type { AiWordAssist, FsrsWordRecord, WordItem } from '../types';

interface WordAiDeckProps {
  word: WordItem | null;
  bookId: string;
  bookName: string;
  fsrsRecord?: FsrsWordRecord;
  aiAssist?: AiWordAssist;
  aiLoading: boolean;
  aiError: string | null;
  onGenerateAi: (forceRefresh?: boolean) => void;
  upcomingWords: WordItem[];
  onJumpToWord: (word: WordItem) => void;
  accent: 'US' | 'UK';
  speechRate: number;
  examMode?: boolean;
  wordRiskMap?: Record<string, WordRiskInfo>;
}

type DeckTab = 'ai' | 'dictionary' | 'queue';

export function WordAiDeck({
  word,
  bookId,
  bookName,
  fsrsRecord,
  aiAssist,
  aiLoading,
  aiError,
  onGenerateAi,
  upcomingWords,
  onJumpToWord,
  accent,
  speechRate,
  examMode = false,
  wordRiskMap,
}: WordAiDeckProps) {
  const [deckTab, setDeckTab] = useState<DeckTab>('ai');
  const currentRisk = word ? wordRiskMap?.[makeWordKey(bookId, word.word)] : undefined;

  return (
    <aside className="rounded-2xl border border-[var(--tw-border)] tw-glass-card p-6 flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-[var(--tw-elevated)] border border-[var(--tw-border)] p-1 w-full">
          {(
            [
              { id: 'ai', label: 'AI 助学' },
              { id: 'dictionary', label: '词典与记忆' },
              { id: 'queue', label: '待练队列' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDeckTab(tab.id)}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                deckTab === tab.id
                  ? 'bg-[var(--tw-surface)] text-[var(--tw-text)] shadow-xs'
                  : 'text-[var(--tw-text-muted)] hover:text-[var(--tw-text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {!word ? (
        <div className="py-12 text-center text-sm text-[var(--tw-text-muted)]">
          当前词书暂无单词，请先切换词书或添加词汇。
        </div>
      ) : deckTab === 'ai' ? (
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--tw-text)]">
                {word.word}
              </h2>
              <p className="text-xs text-[var(--tw-text-muted)] mt-0.5">{bookName}</p>
            </div>
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => onGenerateAi(Boolean(aiAssist))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tw-accent)] hover:bg-[var(--tw-accent-hover)] disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-[var(--tw-accent-fg)] transition-colors whitespace-nowrap shrink-0"
            >
              {aiAssist ? <RefreshCw className={`h-3.5 w-3.5 ${aiLoading ? 'animate-spin' : ''}`} /> : <Sparkles className="h-3.5 w-3.5" />}
              <span>{aiLoading ? '解析中...' : aiAssist ? '重新生成' : '生成解析'}</span>
            </button>
          </div>

          {aiError && (
            <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-4 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <p>{aiError}</p>
                <button
                  type="button"
                  onClick={() => onGenerateAi(true)}
                  className="font-medium underline underline-offset-2 hover:text-red-900 dark:hover:text-red-100"
                >
                  重试请求
                </button>
              </div>
            </div>
          )}

          {aiLoading && !aiAssist && (
            <div className="space-y-4 animate-pulse" aria-label="正在加载 AI 解析">
              <div className="h-4 w-24 rounded bg-[var(--tw-elevated)]" />
              <div className="h-14 w-full rounded bg-[var(--tw-elevated)]" />
              <div className="h-4 w-28 rounded bg-[var(--tw-elevated)]" />
              <div className="h-20 w-full rounded bg-[var(--tw-elevated)]" />
            </div>
          )}

          {!aiLoading && !aiAssist && !aiError && (
            <div className="py-6 space-y-3 border-t border-[var(--tw-border-subtle)]">
              <p className="text-sm text-[var(--tw-text-secondary)] leading-relaxed">
                点击「生成解析」或按快捷键 <kbd className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--tw-elevated)] border border-[var(--tw-border)] text-[var(--tw-text)]">Alt + A</kbd>，按需获取该词的联想助记、词根拆分、地道语境例句与近义词辨析。
              </p>
              <p className="text-xs text-[var(--tw-text-muted)]">
                结果会自动缓存至本地 IndexedDB，下次复习该词时秒开。
              </p>
            </div>
          )}

          {aiAssist && (
            <div className="divide-y divide-[var(--tw-border-subtle)] text-sm">
              <section className="pb-4 space-y-1.5">
                <h3 className="text-xs font-semibold text-[var(--tw-text-muted)]">联想助记</h3>
                <p className="text-[var(--tw-text)] leading-relaxed">{aiAssist.mnemonic}</p>
              </section>

              <section className="py-4 space-y-1.5">
                <h3 className="text-xs font-semibold text-[var(--tw-text-muted)]">词根与构词</h3>
                <p className="text-[var(--tw-text-secondary)] leading-relaxed">{aiAssist.rootAnalysis}</p>
              </section>

              {aiAssist.examples.length > 0 && (
                <section className="py-4 space-y-3">
                  <h3 className="text-xs font-semibold text-[var(--tw-text-muted)]">语境例句</h3>
                  <ul className="space-y-3">
                    {aiAssist.examples.map((ex, idx) => (
                      <li key={idx} className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[var(--tw-text)] leading-snug">{ex.en}</p>
                          <button
                            type="button"
                            onClick={() => speakEnglish(ex.en, accent, speechRate)}
                            aria-label="朗读例句"
                            className="p-1 text-[var(--tw-text-muted)] hover:text-[var(--tw-accent-text)] transition-colors shrink-0"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="text-xs text-[var(--tw-text-muted)]">
                          {ex.scene} · {ex.zh}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {aiAssist.synonyms.length > 0 && (
                <section className="py-4 space-y-2.5">
                  <h3 className="text-xs font-semibold text-[var(--tw-text-muted)]">近义词辨析</h3>
                  <ul className="space-y-2">
                    {aiAssist.synonyms.map((syn, idx) => (
                      <li key={idx} className="text-xs leading-relaxed">
                        <span className="font-mono font-semibold text-[var(--tw-text)]">{syn.word}</span>
                        <span className="text-[var(--tw-text-muted)] mx-1.5">—</span>
                        <span className="text-[var(--tw-text-secondary)]">{syn.nuance}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="pt-4 space-y-1.5">
                <h3 className="text-xs font-semibold text-[var(--tw-text-muted)]">用法提醒</h3>
                <p className="text-xs text-[var(--tw-text-secondary)] leading-relaxed">{aiAssist.usageTip}</p>
              </section>
            </div>
          )}
        </div>
      ) : deckTab === 'dictionary' ? (
        <div className="divide-y divide-[var(--tw-border-subtle)] text-sm">
          <section className="pb-4 space-y-2.5">
            <h3 className="text-xs font-semibold text-[var(--tw-text-muted)]">FSRS 记忆状态</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[var(--tw-text-muted)]">当前阶段</div>
                <div className="font-medium text-[var(--tw-text)] mt-0.5">
                  {getCardStateLabel(fsrsRecord?.card.state)}
                </div>
              </div>
              <div>
                <div className="text-[var(--tw-text-muted)]">复习 / 拼错</div>
                <div className="font-mono tabular-nums font-medium text-[var(--tw-text)] mt-0.5">
                  {fsrsRecord?.totalReviews ?? 0} 次 / {fsrsRecord?.mistakeCount ?? 0} 次
                </div>
              </div>
              <div>
                <div className="text-[var(--tw-text-muted)]">记忆稳定性</div>
                <div className="font-mono tabular-nums font-medium text-[var(--tw-text)] mt-0.5">
                  {fsrsRecord ? `${fsrsRecord.card.stability.toFixed(1)} 天` : '尚未记录'}
                </div>
              </div>
              <div>
                <div className="text-[var(--tw-text-muted)]">下次到期</div>
                <div className="font-mono tabular-nums font-medium text-[var(--tw-text)] mt-0.5">
                  {fsrsRecord
                    ? new Date(fsrsRecord.card.due).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                    : '首次学习'}
                </div>
              </div>
              {examMode && currentRisk && (
                <div className="col-span-2 pt-1">
                  <div className="text-[var(--tw-text-muted)]">预计考试当日回忆率</div>
                  <div className="font-mono tabular-nums font-semibold text-[var(--tw-accent-text)] mt-0.5">
                    {currentRisk.isNew ? '未学习 (0%)' : `${Math.round(currentRisk.examR * 100)}%`}
                  </div>
                </div>
              )}
            </div>
          </section>

          {word.phrases && word.phrases.length > 0 && (
            <section className="py-4 space-y-2">
              <h3 className="text-xs font-semibold text-[var(--tw-text-muted)]">常用短语</h3>
              <ul className="space-y-1.5 text-xs">
                {word.phrases.slice(0, 5).map((p, idx) => (
                  <li key={idx} className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[var(--tw-text)]">{p.c}</span>
                    <span className="text-[var(--tw-text-muted)] text-right">{p.cn}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {word.sentences && word.sentences.length > 0 && (
            <section className="py-4 space-y-2.5">
              <h3 className="text-xs font-semibold text-[var(--tw-text-muted)]">内置例句</h3>
              <ul className="space-y-2.5 text-xs">
                {word.sentences.slice(0, 3).map((s, idx) => (
                  <li key={idx} className="space-y-1">
                    <p className="text-[var(--tw-text-secondary)] leading-relaxed">{s.c}</p>
                    <p className="text-[var(--tw-text-muted)]">{s.cn}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {word.etymology && word.etymology.length > 0 && (
            <section className="pt-4 space-y-2">
              <h3 className="text-xs font-semibold text-[var(--tw-text-muted)] flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" />
                <span>原版词源笔记</span>
              </h3>
              <p className="text-xs text-[var(--tw-text-secondary)] leading-relaxed whitespace-pre-line">
                {word.etymology[0].d.slice(0, 260)}
                {word.etymology[0].d.length > 260 ? '…' : ''}
              </p>
            </section>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--tw-text-muted)] mb-3">
            <span>点击任意词汇可立即跳转练习</span>
            {upcomingWords.some((item) => item.word.trim().includes(' ')) && (
              <span className="inline-flex items-center gap-2 shrink-0">
                <span className="text-[var(--tw-text)]">单词</span>
                <span aria-hidden="true">/</span>
                <span className="text-[var(--tw-phrase)] font-medium">短语</span>
              </span>
            )}
          </div>
          <ul className="divide-y divide-[var(--tw-border-subtle)] max-h-[420px] overflow-y-auto pr-1">
            {upcomingWords.map((item) => {
              const active = item.word === word.word;
              const isPhrase = item.word.trim().includes(' ');
              const risk = wordRiskMap?.[makeWordKey(bookId, item.word)];
              return (
                <li key={`${item.id}-${item.word}`}>
                  <button
                    type="button"
                    onClick={() => onJumpToWord(item)}
                    className={`w-full text-left py-2.5 px-2 rounded-lg transition-colors flex items-baseline justify-between gap-3 cursor-pointer ${
                      active
                        ? 'bg-[var(--tw-accent-soft)]'
                        : 'hover:bg-[var(--tw-hover)]'
                    }`}
                  >
                    <div className="min-w-0 flex items-baseline gap-2">
                      <span
                        className={`font-mono text-sm font-medium truncate ${
                          isPhrase
                            ? 'text-[var(--tw-phrase)]'
                            : active
                              ? 'text-[var(--tw-accent-text)]'
                              : 'text-[var(--tw-text)]'
                        }`}
                      >
                        {item.word}
                      </span>
                      {examMode && risk && (
                        <span className="font-mono text-[11px] text-[var(--tw-text-muted)] shrink-0">
                          {risk.isNew ? '未学' : `${Math.round(risk.examR * 100)}%`}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[var(--tw-text-muted)] truncate max-w-[50%]">
                      {item.trans?.[0]?.cn || ''}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </aside>
  );
}
