import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArticlePracticeView } from './components/ArticlePracticeView';
import { LibraryManagerView } from './components/LibraryManagerView';
import { SettingsView } from './components/SettingsView';
import { TopNav } from './components/TopNav';
import { WordPracticeView } from './components/WordPracticeView';
import {
  BUILTIN_ARTICLE_BOOKS,
  BUILTIN_WORD_BOOKS,
  loadArticleBookItems,
  loadWordBookItems,
} from './data/builtinCatalog';
import { BACKGROUND_SCENES, resolveBackgroundScene } from './data/themes';
import {
  getTodayDateKey,
  loadAiGrammarCache,
  loadAiWordCache,
  loadBookProgress,
  loadCustomArticleBooks,
  loadCustomWordBooks,
  loadDailyStats,
  loadFsrsRecords,
  loadSettings,
  saveAiGrammarCache,
  saveAiWordCache,
  saveBookProgress,
  saveCustomArticleBooks,
  saveCustomWordBooks,
  saveDailyStats,
  saveFsrsRecords,
  saveSettings,
} from './lib/storage';
import type {
  ActiveTab,
  AiGrammarAssist,
  AiWordAssist,
  AppSettings,
  ArticleBook,
  ArticleItem,
  BackgroundSceneId,
  DailyStudyStat,
  FsrsWordRecord,
  WordBook,
  WordItem,
} from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('words');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  // Persistent IndexedDB state
  const [customWordBooks, setCustomWordBooks] = useState<WordBook[]>([]);
  const [customArticleBooks, setCustomArticleBooks] = useState<ArticleBook[]>([]);
  const [fsrsRecords, setFsrsRecords] = useState<Record<string, FsrsWordRecord>>({});
  const [aiWordCache, setAiWordCache] = useState<Record<string, AiWordAssist>>({});
  const [aiGrammarCache, setAiGrammarCache] = useState<Record<string, AiGrammarAssist>>({});
  const [dailyStats, setDailyStats] = useState<Record<string, DailyStudyStat>>({});
  const [bookProgress, setBookProgress] = useState<Record<string, number>>({});

  // Active book loaded contents
  const [activeWords, setActiveWords] = useState<WordItem[]>([]);
  const [loadingWordBook, setLoadingWordBook] = useState(true);
  const [wordBookError, setWordBookError] = useState<string | null>(null);

  const [activeArticles, setActiveArticles] = useState<ArticleItem[]>([]);
  const [loadingArticleBook, setLoadingArticleBook] = useState(true);
  const [articleBookError, setArticleBookError] = useState<string | null>(null);

  const hydrateIndexedDb = useCallback(async () => {
    const [cw, ca, fsrs, aiW, aiG, stats, progress] = await Promise.all([
      loadCustomWordBooks(),
      loadCustomArticleBooks(),
      loadFsrsRecords(),
      loadAiWordCache(),
      loadAiGrammarCache(),
      loadDailyStats(),
      loadBookProgress(),
    ]);
    setCustomWordBooks(cw);
    setCustomArticleBooks(ca);
    setFsrsRecords(fsrs);
    setAiWordCache(aiW);
    setAiGrammarCache(aiG);
    setDailyStats(stats);
    setBookProgress(progress);
    setSettings(loadSettings());
  }, []);

  useEffect(() => {
    void hydrateIndexedDb();
  }, [hydrateIndexedDb]);

  // Sync Tailwind v4 .dark class and active dark palette on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.dataset.darkTheme = settings.darkTheme || 'obsidian';
  }, [settings.theme, settings.darkTheme]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const allWordBooks = useMemo(
    () => [...BUILTIN_WORD_BOOKS, ...customWordBooks],
    [customWordBooks],
  );

  const allArticleBooks = useMemo(
    () => [...BUILTIN_ARTICLE_BOOKS, ...customArticleBooks],
    [customArticleBooks],
  );

  const activeWordBook = useMemo(
    () => allWordBooks.find((b) => b.id === settings.activeWordBookId) ?? allWordBooks[0],
    [allWordBooks, settings.activeWordBookId],
  );

  const activeArticleBook = useMemo(
    () => allArticleBooks.find((b) => b.id === settings.activeArticleBookId) ?? allArticleBooks[0],
    [allArticleBooks, settings.activeArticleBookId],
  );

  // Load active word book entries
  useEffect(() => {
    let cancelled = false;
    setLoadingWordBook(true);
    setWordBookError(null);
    loadWordBookItems(activeWordBook)
      .then((items) => {
        if (!cancelled) {
          setActiveWords(items);
          setLoadingWordBook(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setWordBookError(err instanceof Error ? err.message : '加载词书失败');
          setLoadingWordBook(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeWordBook]);

  // Load active article book entries
  useEffect(() => {
    let cancelled = false;
    setLoadingArticleBook(true);
    setArticleBookError(null);
    loadArticleBookItems(activeArticleBook)
      .then((items) => {
        if (!cancelled) {
          setActiveArticles(items);
          setLoadingArticleBook(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setArticleBookError(err instanceof Error ? err.message : '加载文章集失败');
          setLoadingArticleBook(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeArticleBook]);

  const handleSaveFsrsRecord = useCallback((record: FsrsWordRecord) => {
    setFsrsRecords((prev) => {
      const next = { ...prev, [record.wordKey]: record };
      void saveFsrsRecords(next);
      return next;
    });
  }, []);

  const handleUpdateBookCursor = useCallback((bookId: string, nextCursor: number) => {
    setBookProgress((prev) => {
      const next = { ...prev, [bookId]: nextCursor };
      void saveBookProgress(next);
      return next;
    });
  }, []);

  const handleRecordPracticeMetric = useCallback(
    (params: { wordDone?: boolean; correctKey?: boolean; totalKey?: boolean; elapsedSec?: number }) => {
      const date = getTodayDateKey();
      setDailyStats((prev) => {
        const cur: DailyStudyStat = prev[date] ?? {
          date,
          wordsPracticed: 0,
          articlesCompleted: 0,
          correctKeys: 0,
          totalKeys: 0,
          studySeconds: 0,
        };
        const updated: DailyStudyStat = {
          ...cur,
          wordsPracticed: cur.wordsPracticed + (params.wordDone ? 1 : 0),
          correctKeys: cur.correctKeys + (params.correctKey ? 1 : 0),
          totalKeys: cur.totalKeys + (params.totalKey ? 1 : 0),
          studySeconds: cur.studySeconds + (params.elapsedSec ?? 0),
        };
        const next = { ...prev, [date]: updated };
        void saveDailyStats(next);
        return next;
      });
    },
    [],
  );

  const handleArticleCompleted = useCallback(() => {
    const date = getTodayDateKey();
    setDailyStats((prev) => {
      const cur: DailyStudyStat = prev[date] ?? {
        date,
        wordsPracticed: 0,
        articlesCompleted: 0,
        correctKeys: 0,
        totalKeys: 0,
        studySeconds: 0,
      };
      const next = {
        ...prev,
        [date]: { ...cur, articlesCompleted: cur.articlesCompleted + 1 },
      };
      void saveDailyStats(next);
      return next;
    });
  }, []);

  const handleSaveAiWordCache = useCallback((wordKey: string, data: AiWordAssist) => {
    setAiWordCache((prev) => {
      const next = { ...prev, [wordKey]: data };
      void saveAiWordCache(next);
      return next;
    });
  }, []);

  const handleSaveAiGrammarCache = useCallback((key: string, data: AiGrammarAssist) => {
    setAiGrammarCache((prev) => {
      const next = { ...prev, [key]: data };
      void saveAiGrammarCache(next);
      return next;
    });
  }, []);

  const handleSaveCustomWordBook = useCallback((book: WordBook) => {
    setCustomWordBooks((prev) => {
      const exists = prev.some((b) => b.id === book.id);
      const next = exists ? prev.map((b) => (b.id === book.id ? book : b)) : [book, ...prev];
      void saveCustomWordBooks(next);
      return next;
    });
  }, []);

  const handleDeleteCustomWordBook = useCallback(
    (bookId: string) => {
      setCustomWordBooks((prev) => {
        const next = prev.filter((b) => b.id !== bookId);
        void saveCustomWordBooks(next);
        return next;
      });
      if (settings.activeWordBookId === bookId) {
        updateSettings({ activeWordBookId: BUILTIN_WORD_BOOKS[0].id });
      }
    },
    [settings.activeWordBookId, updateSettings],
  );

  const handleSaveCustomArticleBook = useCallback((book: ArticleBook) => {
    setCustomArticleBooks((prev) => {
      const exists = prev.some((b) => b.id === book.id);
      const next = exists ? prev.map((b) => (b.id === book.id ? book : b)) : [book, ...prev];
      void saveCustomArticleBooks(next);
      return next;
    });
  }, []);

  const handleDeleteCustomArticleBook = useCallback(
    (bookId: string) => {
      setCustomArticleBooks((prev) => {
        const next = prev.filter((b) => b.id !== bookId);
        void saveCustomArticleBooks(next);
        return next;
      });
      if (settings.activeArticleBookId === bookId) {
        updateSettings({ activeArticleBookId: BUILTIN_ARTICLE_BOOKS[0].id });
      }
    },
    [settings.activeArticleBookId, updateSettings],
  );

  const todayCount = dailyStats[getTodayDateKey()]?.wordsPracticed ?? 0;

  const activeScene = useMemo(
    () =>
      resolveBackgroundScene(
        settings.backgroundScene,
        settings.theme,
        settings.darkTheme || 'obsidian',
      ),
    [settings.backgroundScene, settings.theme, settings.darkTheme],
  );

  const handleSelectBackgroundScene = useCallback(
    (sceneId: BackgroundSceneId) => {
      if (sceneId === 'pure' || sceneId === 'auto') {
        updateSettings({ backgroundScene: sceneId });
        return;
      }
      const matched = BACKGROUND_SCENES.find((s) => s.id === sceneId);
      if (!matched) {
        updateSettings({ backgroundScene: sceneId });
        return;
      }
      if (matched.tone === 'light') {
        updateSettings({ backgroundScene: sceneId, theme: 'light' });
      } else {
        updateSettings({
          backgroundScene: sceneId,
          theme: 'dark',
          darkTheme:
            settings.theme === 'dark'
              ? settings.darkTheme || matched.recommendedDarkTheme || 'nordic'
              : matched.recommendedDarkTheme || 'nordic',
        });
      }
    },
    [settings.darkTheme, settings.theme, updateSettings],
  );

  return (
    <div className="relative min-h-screen flex flex-col text-[var(--tw-text)] transition-colors duration-200 isolate">
      {/* Full-viewport storybook illustration backdrop with fallback gradient & measured contrast scrim */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none overflow-hidden transition-colors duration-300"
        style={{
          background: activeScene ? activeScene.fallbackGradient : 'var(--tw-bg)',
        }}
      >
        {activeScene && (
          <>
            <img
              key={activeScene.id}
              src={activeScene.imageUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center select-none transition-opacity duration-500"
            />
            <div
              className="absolute inset-0 transition-opacity duration-300"
              style={{ background: 'var(--tw-scrim)' }}
            />
          </>
        )}
      </div>

      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        theme={settings.theme}
        darkTheme={settings.darkTheme || 'obsidian'}
        backgroundScene={settings.backgroundScene || 'auto'}
        activeSceneName={activeScene?.name ?? null}
        onSelectLight={() =>
          updateSettings({
            theme: 'light',
            ...(settings.backgroundScene !== 'pure' && settings.backgroundScene !== 'auto'
              ? { backgroundScene: 'auto' }
              : {}),
          })
        }
        onSelectDarkTheme={(darkTheme) =>
          updateSettings({
            theme: 'dark',
            darkTheme,
            ...(settings.backgroundScene === 'morning-meadow' ||
            settings.backgroundScene === 'sunny-bookhouse'
              ? { backgroundScene: 'auto' }
              : {}),
          })
        }
        onSelectBackgroundScene={handleSelectBackgroundScene}
      />

      <main className="flex-1">
        {activeTab === 'words' && (
          <WordPracticeView
            books={allWordBooks}
            activeBook={activeWordBook}
            words={activeWords}
            loadingBook={loadingWordBook}
            bookError={wordBookError}
            settings={settings}
            onUpdateSettings={updateSettings}
            fsrsRecords={fsrsRecords}
            onSaveFsrsRecord={handleSaveFsrsRecord}
            bookProgress={bookProgress}
            onUpdateBookCursor={handleUpdateBookCursor}
            todayCount={todayCount}
            onRecordPracticeMetric={handleRecordPracticeMetric}
            aiWordCache={aiWordCache}
            onSaveAiWordCache={handleSaveAiWordCache}
          />
        )}

        {activeTab === 'articles' && (
          <ArticlePracticeView
            books={allArticleBooks}
            activeBook={activeArticleBook}
            articles={activeArticles}
            loadingBook={loadingArticleBook}
            bookError={articleBookError}
            settings={settings}
            onUpdateSettings={updateSettings}
            aiGrammarCache={aiGrammarCache}
            onSaveAiGrammarCache={handleSaveAiGrammarCache}
            onArticleCompleted={handleArticleCompleted}
          />
        )}

        {activeTab === 'library' && (
          <LibraryManagerView
            wordBooks={allWordBooks}
            articleBooks={allArticleBooks}
            activeWordBookId={activeWordBook.id}
            activeArticleBookId={activeArticleBook.id}
            onStartWordBook={(bookId) => {
              updateSettings({ activeWordBookId: bookId });
              setActiveTab('words');
            }}
            onStartArticleBook={(bookId) => {
              updateSettings({ activeArticleBookId: bookId });
              setActiveTab('articles');
            }}
            onSaveCustomWordBook={handleSaveCustomWordBook}
            onDeleteCustomWordBook={handleDeleteCustomWordBook}
            onSaveCustomArticleBook={handleSaveCustomArticleBook}
            onDeleteCustomArticleBook={handleDeleteCustomArticleBook}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={updateSettings}
            fsrsRecords={fsrsRecords}
            dailyStats={dailyStats}
            onAfterImportOrReset={hydrateIndexedDb}
          />
        )}
      </main>
    </div>
  );
}
