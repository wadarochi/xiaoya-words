import { ArrowRight, BookOpen, FileText, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { loadArticleBookItems, loadWordBookItems } from '../data/builtinCatalog';
import type { ArticleBook, ArticleItem, WordBook, WordItem } from '../types';

interface LibraryManagerViewProps {
  wordBooks: WordBook[];
  articleBooks: ArticleBook[];
  activeWordBookId: string;
  activeArticleBookId: string;
  onStartWordBook: (bookId: string) => void;
  onStartArticleBook: (bookId: string) => void;
  onSaveCustomWordBook: (book: WordBook) => void;
  onDeleteCustomWordBook: (bookId: string) => void;
  onSaveCustomArticleBook: (book: ArticleBook) => void;
  onDeleteCustomArticleBook: (bookId: string) => void;
}

function parseBatchWordsInput(raw: string): WordItem[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as Array<Partial<WordItem> & { name?: string; meaning?: string }>;
    return parsed
      .map((item, idx): WordItem | null => {
        const w = (item.word || item.name || '').trim();
        if (!w) return null;
        const trans =
          Array.isArray(item.trans) && item.trans.length > 0
            ? item.trans
            : [{ pos: '', cn: String(item.meaning || '自定义词汇').trim() }];
        return {
          id: item.id ?? `custom-${Date.now()}-${idx}`,
          word: w,
          unit: item.unit || undefined,
          phonetic0: item.phonetic0 || '',
          phonetic1: item.phonetic1 || '',
          trans,
          sentences: Array.isArray(item.sentences) ? item.sentences : [],
        };
      })
      .filter((x): x is WordItem => Boolean(x));
  }

  return trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx): WordItem | null => {
      if (line.includes('|')) {
        const [wordPart, posOrMeaning, meaningPart, examplePart, unitPart] = line.split('|').map((s) => s.trim());
        if (!wordPart) return null;
        const hasPos = Boolean(meaningPart);
        return {
          id: `custom-${Date.now()}-${idx}`,
          word: wordPart,
          unit: unitPart || undefined,
          trans: [{ pos: hasPos ? posOrMeaning : '', cn: hasPos ? meaningPart : posOrMeaning || '自定义释义' }],
          sentences: examplePart ? [{ c: examplePart, cn: '' }] : [],
        };
      }

      const match = line.match(/^([a-zA-Z][a-zA-Z\s'-]*?)\s+(.+)$/);
      if (match) {
        return {
          id: `custom-${Date.now()}-${idx}`,
          word: match[1].trim(),
          trans: [{ pos: '', cn: match[2].trim() }],
        };
      }

      return {
        id: `custom-${Date.now()}-${idx}`,
        word: line,
        trans: [{ pos: '', cn: '待补充释义' }],
      };
    })
    .filter((x): x is WordItem => Boolean(x));
}

function splitIntoSentences(text: string): string[] {
  const byLines = text
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (byLines.length > 1) return byLines;
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function LibraryManagerView({
  wordBooks,
  articleBooks,
  activeWordBookId,
  activeArticleBookId,
  onStartWordBook,
  onStartArticleBook,
  onSaveCustomWordBook,
  onDeleteCustomWordBook,
  onSaveCustomArticleBook,
  onDeleteCustomArticleBook,
}: LibraryManagerViewProps) {
  const [section, setSection] = useState<'words' | 'articles'>('words');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('全部');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Word Book editor drawer state
  const [showWordModal, setShowWordModal] = useState(false);
  const [editingWordBookId, setEditingWordBookId] = useState<string | null>(null);
  const [wbName, setWbName] = useState('');
  const [wbDesc, setWbDesc] = useState('');
  const [wbCategory, setWbCategory] = useState('自定义词书');
  const [wbBatchText, setWbBatchText] = useState('');
  const [wbFormError, setWbFormError] = useState<string | null>(null);

  // Article Book editor drawer state
  const [showArticleModal, setShowArticleModal] = useState(false);
  const [editingArticleBookId, setEditingArticleBookId] = useState<string | null>(null);
  const [abName, setAbName] = useState('');
  const [abDesc, setAbDesc] = useState('');
  const [abTitle, setAbTitle] = useState('');
  const [abTitleZh, setAbTitleZh] = useState('');
  const [abEnglishText, setAbEnglishText] = useState('');
  const [abChineseText, setAbChineseText] = useState('');
  const [abFormError, setAbFormError] = useState<string | null>(null);

  // Inspector state
  const [inspectingWordBook, setInspectingWordBook] = useState<{ book: WordBook; items: WordItem[] } | null>(null);
  const [inspectWordSearch, setInspectWordSearch] = useState('');
  const [inspectEntryType, setInspectEntryType] = useState<'all' | 'word' | 'phrase'>('all');
  const [inspectUnit, setInspectUnit] = useState<string>('ALL');
  const [inspectingArticleBook, setInspectingArticleBook] = useState<{ book: ArticleBook; items: ArticleItem[] } | null>(null);
  const [inspectorLoading, setInspectorLoading] = useState(false);

  const wordCategories = useMemo(() => {
    const cats = Array.from(new Set(wordBooks.map((b) => b.category)));
    return ['全部', ...cats];
  }, [wordBooks]);

  const filteredWordBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wordBooks.filter((b) => {
      if (selectedCategory !== '全部' && b.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
      );
    });
  }, [wordBooks, searchQuery, selectedCategory]);

  const filteredArticleBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return articleBooks;
    return articleBooks.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q),
    );
  }, [articleBooks, searchQuery]);

  const openCreateWordBook = () => {
    setEditingWordBookId(null);
    setWbName('');
    setWbDesc('');
    setWbCategory('自定义词书');
    setWbBatchText(
      'serendipity | n. | 意外发现珍奇事物的运气 | Finding that bookshop was pure serendipity.\nephemeral | adj. | 短暂的；转瞬即逝的 | Morning fog is ephemeral once the sun rises.',
    );
    setWbFormError(null);
    setShowWordModal(true);
  };

  const openEditWordBook = (book: WordBook) => {
    setEditingWordBookId(book.id);
    setWbName(book.name);
    setWbDesc(book.description);
    setWbCategory(book.category);
    const lines = (book.words || []).map((w) => {
      const t = w.trans?.[0];
      const ex = w.sentences?.[0]?.c || '';
      return [w.word, t?.pos || '', t?.cn || '', ex].filter((_, idx) => idx < 3 || ex).join(' | ');
    });
    setWbBatchText(lines.join('\n'));
    setWbFormError(null);
    setShowWordModal(true);
  };

  const handleSaveWordBookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wbName.trim()) {
      setWbFormError('请输入词书名称。');
      return;
    }
    try {
      const parsed = parseBatchWordsInput(wbBatchText);
      if (parsed.length === 0) {
        setWbFormError('请至少输入一个有效单词（每行格式：单词 | 词性 | 释义 或 单词 释义）。');
        return;
      }
      const book: WordBook = {
        id: editingWordBookId || `custom-wb-${Date.now()}`,
        name: wbName.trim(),
        description: wbDesc.trim() || `自定义词书，共 ${parsed.length} 词`,
        category: wbCategory.trim() || '自定义词书',
        source: 'custom',
        wordCount: parsed.length,
        words: parsed,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      onSaveCustomWordBook(book);
      setShowWordModal(false);
    } catch {
      setWbFormError('JSON 或文本格式解析失败，请检查语法后重试。');
    }
  };

  const openCreateArticleBook = () => {
    setEditingArticleBookId(null);
    setAbName('');
    setAbDesc('');
    setAbTitle('The Craft of Focused Reading');
    setAbTitleZh('专注阅读的艺术');
    setAbEnglishText(
      'Deep reading slows down our racing thoughts and invites genuine reflection.\nWhen we type each sentence carefully, we notice phrasing that skimming always misses.',
    );
    setAbChineseText(
      '深度阅读让飞驰的思绪慢下来，带来真正的思考。\n当我们认真敲下每一个句子时，会注意到略读总会错过的精妙措辞。',
    );
    setAbFormError(null);
    setShowArticleModal(true);
  };

  const openEditArticleBook = (book: ArticleBook) => {
    const first = book.articles?.[0];
    setEditingArticleBookId(book.id);
    setAbName(book.name);
    setAbDesc(book.description);
    setAbTitle(first?.title || book.name);
    setAbTitleZh(first?.titleTranslate || '');
    setAbEnglishText((first?.sentences || []).map((s) => s.en).join('\n'));
    setAbChineseText((first?.sentences || []).map((s) => s.zh).join('\n'));
    setAbFormError(null);
    setShowArticleModal(true);
  };

  const handleSaveArticleBookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!abName.trim() || !abTitle.trim()) {
      setAbFormError('请填写文章集名称和文章标题。');
      return;
    }
    const enSentences = splitIntoSentences(abEnglishText);
    if (enSentences.length === 0) {
      setAbFormError('请输入至少一句英文正文内容。');
      return;
    }
    const zhLines = abChineseText
      .split(/\r?\n+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const newArticle: ArticleItem = {
      id: `custom-art-${Date.now()}`,
      title: abTitle.trim(),
      titleTranslate: abTitleZh.trim(),
      difficulty: '自定义文章',
      sentences: enSentences.map((en, idx) => ({
        en,
        zh: zhLines[idx] || '',
      })),
    };

    const existing = editingArticleBookId
      ? articleBooks.find((b) => b.id === editingArticleBookId)
      : undefined;

    const book: ArticleBook = {
      id: editingArticleBookId || `custom-ab-${Date.now()}`,
      name: abName.trim(),
      description: abDesc.trim() || '个人导入的自定义英语精读文章',
      category: '自定义文章',
      source: 'custom',
      articleCount: existing && existing.articles && existing.articles.length > 1 ? existing.articles.length : 1,
      articles:
        existing && existing.articles && existing.articles.length > 1
          ? [newArticle, ...existing.articles.slice(1)]
          : [newArticle],
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onSaveCustomArticleBook(book);
    setShowArticleModal(false);
  };

  const handleInspectWordBook = async (book: WordBook) => {
    setInspectorLoading(true);
    setInspectWordSearch('');
    setInspectEntryType('all');
    setInspectUnit('ALL');
    try {
      const items = await loadWordBookItems(book);
      setInspectingWordBook({ book, items });
    } finally {
      setInspectorLoading(false);
    }
  };

  const handleInspectArticleBook = async (book: ArticleBook) => {
    setInspectorLoading(true);
    try {
      const items = await loadArticleBookItems(book);
      setInspectingArticleBook({ book, items });
    } finally {
      setInspectorLoading(false);
    }
  };

  const inspectUnits = useMemo(() => {
    if (!inspectingWordBook) return [];
    const set = new Set<string>();
    for (const w of inspectingWordBook.items) {
      if (w.unit) set.add(w.unit);
    }
    return Array.from(set);
  }, [inspectingWordBook]);

  const inspectedFilteredWords = useMemo(() => {
    if (!inspectingWordBook) return [];
    const q = inspectWordSearch.trim().toLowerCase();
    const list = inspectingWordBook.items.filter((w) => {
      if (inspectUnit !== 'ALL' && w.unit !== inspectUnit) return false;
      const isPhrase = w.word.includes(' ');
      if (inspectEntryType === 'word' && isPhrase) return false;
      if (inspectEntryType === 'phrase' && !isPhrase) return false;
      if (!q) return true;
      return (
        w.word.toLowerCase().includes(q) ||
        (w.unit || '').toLowerCase().includes(q) ||
        w.trans.some((t) => t.cn.toLowerCase().includes(q) || t.pos.toLowerCase().includes(q))
      );
    });
    return list.slice(0, 150);
  }, [inspectingWordBook, inspectWordSearch, inspectEntryType, inspectUnit]);

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end justify-between border-b border-[var(--tw-border)] pb-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--tw-text)]">
            词库与文章管理
          </h1>
          <p className="text-sm text-[var(--tw-text-muted)]">
            内置广州教科版同步词库与经典英语语料，支持创建、编辑和批量导入个人生词本与精读文章，离线保存在本地。
          </p>
        </div>

        <button
          type="button"
          onClick={section === 'words' ? openCreateWordBook : openCreateArticleBook}
          className="inline-flex items-center gap-2 rounded-lg bg-[var(--tw-accent)] hover:bg-[var(--tw-accent-hover)] px-4 py-2.5 text-sm font-semibold text-[var(--tw-accent-fg)] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>{section === 'words' ? '新建自定义词书' : '新建自定义文章'}</span>
        </button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-lg bg-[var(--tw-elevated)] border border-[var(--tw-border)] p-1 self-start">
          <button
            type="button"
            onClick={() => setSection('words')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              section === 'words'
                ? 'bg-[var(--tw-surface)] text-[var(--tw-text)] shadow-xs'
                : 'text-[var(--tw-text-muted)] hover:text-[var(--tw-text)]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>单词词库 ({wordBooks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('articles')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              section === 'articles'
                ? 'bg-[var(--tw-surface)] text-[var(--tw-text)] shadow-xs'
                : 'text-[var(--tw-text-muted)] hover:text-[var(--tw-text)]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>文章合集 ({articleBooks.length})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-[var(--tw-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={section === 'words' ? '搜索词书名称或分类...' : '搜索文章合集...'}
            className="w-full rounded-lg border border-[var(--tw-border)] bg-[var(--tw-surface)] pl-9 pr-3 py-2 text-sm text-[var(--tw-text)] placeholder:text-[var(--tw-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tw-accent)]"
          />
        </div>
      </div>

      {/* Category filter row for word books */}
      {section === 'words' && wordCategories.length > 2 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {wordCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[var(--tw-accent)] text-[var(--tw-accent-fg)] font-semibold'
                  : 'bg-[var(--tw-surface)] border border-[var(--tw-border)] text-[var(--tw-text-secondary)] hover:bg-[var(--tw-hover)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Grid of Word Books or Article Books */}
      {section === 'words' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredWordBooks.map((book) => {
            const isCurrent = book.id === activeWordBookId;
            return (
              <article
                key={book.id}
                className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 transition-colors tw-glass-card ${
                  isCurrent ? 'border-[var(--tw-accent)]' : 'border-[var(--tw-border)]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-lg font-semibold text-[var(--tw-text)]">
                      {book.name}
                    </h2>
                    {isCurrent && (
                      <span className="text-xs font-medium text-[var(--tw-accent-text)] whitespace-nowrap shrink-0">
                        当前练习中
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--tw-text-muted)] font-mono tabular-nums">
                    {book.category} · {book.wordCount} 词 · {book.source === 'builtin' ? '内置词库' : '自定义'}
                  </p>
                  <p className="text-sm text-[var(--tw-text-secondary)] leading-relaxed pt-1">
                    {book.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--tw-border-subtle)]">
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => void handleInspectWordBook(book)}
                      className="font-medium text-[var(--tw-text-secondary)] hover:text-[var(--tw-text)] transition-colors"
                    >
                      预览词表
                    </button>
                    {book.source === 'custom' && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditWordBook(book)}
                          className="inline-flex items-center gap-1 font-medium text-[var(--tw-text-secondary)] hover:text-[var(--tw-accent-text)] transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>编辑</span>
                        </button>
                        {confirmDeleteId === book.id ? (
                          <span className="inline-flex items-center gap-2 text-red-600 dark:text-red-400">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCustomWordBook(book.id);
                                setConfirmDeleteId(null);
                              }}
                              className="font-semibold underline"
                            >
                              确认删除
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[var(--tw-text-muted)]"
                            >
                              取消
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(book.id)}
                            className="inline-flex items-center gap-1 font-medium text-[var(--tw-text-muted)] hover:text-red-600 dark:hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>删除</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartWordBook(book.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tw-accent)] hover:bg-[var(--tw-accent-hover)] px-3.5 py-2 text-xs font-semibold text-[var(--tw-accent-fg)] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>开始练习</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredArticleBooks.map((book) => {
            const isCurrent = book.id === activeArticleBookId;
            return (
              <article
                key={book.id}
                className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 transition-colors tw-glass-card ${
                  isCurrent ? 'border-[var(--tw-accent)]' : 'border-[var(--tw-border)]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-lg font-semibold text-[var(--tw-text)]">
                      {book.name}
                    </h2>
                    {isCurrent && (
                      <span className="text-xs font-medium text-[var(--tw-accent-text)] whitespace-nowrap shrink-0">
                        当前练习中
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--tw-text-muted)] font-mono tabular-nums">
                    {book.category} · {book.articleCount} 篇 · {book.source === 'builtin' ? '内置文章' : '自定义'}
                  </p>
                  <p className="text-sm text-[var(--tw-text-secondary)] leading-relaxed pt-1">
                    {book.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--tw-border-subtle)]">
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => void handleInspectArticleBook(book)}
                      className="font-medium text-[var(--tw-text-secondary)] hover:text-[var(--tw-text)] transition-colors"
                    >
                      查看篇目
                    </button>
                    {book.source === 'custom' && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditArticleBook(book)}
                          className="inline-flex items-center gap-1 font-medium text-[var(--tw-text-secondary)] hover:text-[var(--tw-accent-text)] transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>编辑</span>
                        </button>
                        {confirmDeleteId === book.id ? (
                          <span className="inline-flex items-center gap-2 text-red-600 dark:text-red-400">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCustomArticleBook(book.id);
                                setConfirmDeleteId(null);
                              }}
                              className="font-semibold underline"
                            >
                              确认删除
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[var(--tw-text-muted)]"
                            >
                              取消
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(book.id)}
                            className="inline-flex items-center gap-1 font-medium text-[var(--tw-text-muted)] hover:text-red-600 dark:hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>删除</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartArticleBook(book.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tw-accent)] hover:bg-[var(--tw-accent-hover)] px-3.5 py-2 text-xs font-semibold text-[var(--tw-accent-fg)] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>开始跟打</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Word Book Create/Edit Modal */}
      {showWordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveWordBookSubmit}
            className="w-full max-w-2xl rounded-2xl border border-[var(--tw-border)] bg-[var(--tw-surface)] p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[var(--tw-text)]">
                {editingWordBookId ? '编辑自定义词书' : '新建自定义词书'}
              </h2>
              <button
                type="button"
                onClick={() => setShowWordModal(false)}
                aria-label="关闭弹窗"
                className="p-1.5 rounded-lg text-[var(--tw-text-muted)] hover:text-[var(--tw-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {wbFormError && (
              <p className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                {wbFormError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--tw-text-secondary)]">词书名称</label>
                <input
                  type="text"
                  required
                  value={wbName}
                  onChange={(e) => setWbName(e.target.value)}
                  placeholder="例如：我的外刊生词本"
                  className="w-full rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3 py-2 text-sm text-[var(--tw-text)] placeholder:text-[var(--tw-text-muted)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--tw-text-secondary)]">分类</label>
                <input
                  type="text"
                  value={wbCategory}
                  onChange={(e) => setWbCategory(e.target.value)}
                  placeholder="例如：阅读摘录"
                  className="w-full rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3 py-2 text-sm text-[var(--tw-text)] placeholder:text-[var(--tw-text-muted)]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--tw-text-secondary)]">简介</label>
              <input
                type="text"
                value={wbDesc}
                onChange={(e) => setWbDesc(e.target.value)}
                placeholder="简短说明词书来源或学习目标"
                className="w-full rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3 py-2 text-sm text-[var(--tw-text)] placeholder:text-[var(--tw-text-muted)]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-[var(--tw-text-secondary)]">词条内容（支持批量粘贴或 JSON）</label>
                <span className="text-[var(--tw-text-muted)]">格式：单词 | 词性 | 中文释义 | 例句（可选）</span>
              </div>
              <textarea
                rows={8}
                value={wbBatchText}
                onChange={(e) => setWbBatchText(e.target.value)}
                className="w-full rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] p-3 font-mono text-xs text-[var(--tw-text)] leading-relaxed"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowWordModal(false)}
                className="rounded-lg border border-[var(--tw-border)] px-4 py-2 text-sm font-medium text-[var(--tw-text-secondary)] hover:bg-[var(--tw-hover)]"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[var(--tw-accent)] hover:bg-[var(--tw-accent-hover)] px-5 py-2 text-sm font-semibold text-[var(--tw-accent-fg)]"
              >
                保存词书
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Article Book Create/Edit Modal */}
      {showArticleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveArticleBookSubmit}
            className="w-full max-w-2xl rounded-2xl border border-[var(--tw-border)] bg-[var(--tw-surface)] p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[var(--tw-text)]">
                {editingArticleBookId ? '编辑自定义文章' : '新建自定义文章'}
              </h2>
              <button
                type="button"
                onClick={() => setShowArticleModal(false)}
                aria-label="关闭弹窗"
                className="p-1.5 rounded-lg text-[var(--tw-text-muted)] hover:text-[var(--tw-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {abFormError && (
              <p className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                {abFormError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--tw-text-secondary)]">合集名称</label>
                <input
                  type="text"
                  required
                  value={abName}
                  onChange={(e) => setAbName(e.target.value)}
                  placeholder="例如：经济学人精读"
                  className="w-full rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3 py-2 text-sm text-[var(--tw-text)] placeholder:text-[var(--tw-text-muted)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--tw-text-secondary)]">简介</label>
                <input
                  type="text"
                  value={abDesc}
                  onChange={(e) => setAbDesc(e.target.value)}
                  placeholder="选填说明"
                  className="w-full rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3 py-2 text-sm text-[var(--tw-text)] placeholder:text-[var(--tw-text-muted)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--tw-text-secondary)]">文章英文标题</label>
                <input
                  type="text"
                  required
                  value={abTitle}
                  onChange={(e) => setAbTitle(e.target.value)}
                  className="w-full rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3 py-2 text-sm text-[var(--tw-text)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--tw-text-secondary)]">中文标题（选填）</label>
                <input
                  type="text"
                  value={abTitleZh}
                  onChange={(e) => setAbTitleZh(e.target.value)}
                  className="w-full rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3 py-2 text-sm text-[var(--tw-text)]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--tw-text-secondary)]">
                英文正文（每行一句，或粘贴段落自动分句）
              </label>
              <textarea
                rows={5}
                value={abEnglishText}
                onChange={(e) => setAbEnglishText(e.target.value)}
                className="w-full rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] p-3 font-mono text-xs text-[var(--tw-text)] leading-relaxed"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--tw-text-secondary)]">
                逐行中文译文（选填，按行对应上方英文）
              </label>
              <textarea
                rows={4}
                value={abChineseText}
                onChange={(e) => setAbChineseText(e.target.value)}
                className="w-full rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] p-3 text-xs text-[var(--tw-text)] leading-relaxed"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowArticleModal(false)}
                className="rounded-lg border border-[var(--tw-border)] px-4 py-2 text-sm font-medium text-[var(--tw-text-secondary)] hover:bg-[var(--tw-hover)]"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[var(--tw-accent)] hover:bg-[var(--tw-accent-hover)] px-5 py-2 text-sm font-semibold text-[var(--tw-accent-fg)]"
              >
                保存文章
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inspector Modal for Word Book */}
      {inspectingWordBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-3xl rounded-2xl border border-[var(--tw-border)] bg-[var(--tw-surface)] p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--tw-text)]">
                  {inspectingWordBook.book.name}
                </h2>
                <p className="text-xs text-[var(--tw-text-muted)] font-mono tabular-nums">
                  共 {inspectingWordBook.items.length} 个词条（当前展示前 {inspectedFilteredWords.length} 条）
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingWordBook(null)}
                aria-label="关闭预览"
                className="p-1.5 rounded-lg text-[var(--tw-text-muted)] hover:text-[var(--tw-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={inspectWordSearch}
                onChange={(e) => setInspectWordSearch(e.target.value)}
                placeholder="按英文单词、短语、单元或中文释义筛选..."
                className="flex-1 rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3.5 py-2 text-sm text-[var(--tw-text)] placeholder:text-[var(--tw-text-muted)]"
              />
              {inspectUnits.length > 0 && (
                <select
                  aria-label="按单元筛选词表"
                  value={inspectUnit}
                  onChange={(e) => setInspectUnit(e.target.value)}
                  className="rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3 py-2 text-xs text-[var(--tw-text)]"
                >
                  <option value="ALL">全部单元</option>
                  {inspectUnits.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              )}
              <div className="flex items-center gap-1 rounded-lg bg-[var(--tw-elevated)] border border-[var(--tw-border)] p-1 self-start">
                {(
                  [
                    { id: 'all', label: '全部' },
                    { id: 'word', label: '单词' },
                    { id: 'phrase', label: '短语' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setInspectEntryType(t.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      inspectEntryType === t.id
                        ? 'bg-[var(--tw-surface)] text-[var(--tw-text)] shadow-xs'
                        : 'text-[var(--tw-text-muted)] hover:text-[var(--tw-text)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-y-auto divide-y divide-[var(--tw-border-subtle)] flex-1 pr-1">
              {inspectorLoading ? (
                <p className="py-10 text-center text-sm text-[var(--tw-text-muted)]">正在加载...</p>
              ) : (
                inspectedFilteredWords.map((w) => (
                  <div key={`${w.id}-${w.word}`} className="py-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <span className="font-mono text-sm font-semibold text-[var(--tw-text)]">
                        {w.word}
                      </span>
                      {(w.phonetic1 || w.phonetic0) && (
                        <span className="font-mono text-xs text-[var(--tw-text-muted)]">
                          /{w.phonetic1 || w.phonetic0}/
                        </span>
                      )}
                      {w.unit && (
                        <span className="text-xs text-[var(--tw-accent-text)]">
                          {w.unit}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[var(--tw-text-secondary)]">
                      {w.trans?.map((t) => `${t.pos} ${t.cn}`.trim()).join('；')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inspector Modal for Article Book */}
      {inspectingArticleBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[var(--tw-border)] bg-[var(--tw-surface)] p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--tw-text)]">
                  {inspectingArticleBook.book.name}
                </h2>
                <p className="text-xs text-[var(--tw-text-muted)] font-mono tabular-nums">
                  共 {inspectingArticleBook.items.length} 篇文章
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingArticleBook(null)}
                aria-label="关闭预览"
                className="p-1.5 rounded-lg text-[var(--tw-text-muted)] hover:text-[var(--tw-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto divide-y divide-[var(--tw-border-subtle)] flex-1 pr-1">
              {inspectingArticleBook.items.map((art, idx) => (
                <div key={art.id} className="py-3.5 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-sm text-[var(--tw-text)]">
                      {idx + 1}. {art.title}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-[var(--tw-text-muted)]">
                      {art.sentences.length} 句
                    </span>
                  </div>
                  {art.titleTranslate && (
                    <p className="text-xs text-[var(--tw-text-muted)]">{art.titleTranslate}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
