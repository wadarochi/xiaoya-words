import { Check, CheckCircle2, Download, RotateCcw, Upload, Volume2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { BACKGROUND_SCENES, DARK_THEMES, resolveBackgroundScene } from '../data/themes';
import { playKeystrokeSound, speakEnglish } from '../lib/audio';
import { buildBackupPayload, clearLearningProgress, getTodayDateKey, restoreBackupPayload } from '../lib/storage';
import type { AppSettings, BackgroundSceneId, BackupPayload, DailyStudyStat, FsrsWordRecord, KeySoundPreset } from '../types';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  fsrsRecords: Record<string, FsrsWordRecord>;
  dailyStats: Record<string, DailyStudyStat>;
  onAfterImportOrReset: () => Promise<void>;
}

const KEY_SOUND_OPTIONS: Array<{ id: KeySoundPreset; label: string }> = [
  { id: 'mech', label: '青轴机械键盘' },
  { id: 'vintage', label: '复古机械键盘' },
  { id: 'laptop', label: '轻薄笔记本键盘' },
  { id: 'off', label: '静音关闭' },
];

export function SettingsView({
  settings,
  onUpdateSettings,
  fsrsRecords,
  dailyStats,
  onAfterImportOrReset,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const todayKey = getTodayDateKey();
  const todayStat = dailyStats[todayKey];
  const totalTrackedWords = Object.keys(fsrsRecords).length;
  const dueCount = Object.values(fsrsRecords).filter((r) => new Date(r.card.due).getTime() <= Date.now()).length;
  const totalWordsAllTime = Object.values(dailyStats).reduce((acc, s) => acc + s.wordsPracticed, 0);
  const totalCorrect = Object.values(dailyStats).reduce((acc, s) => acc + s.correctKeys, 0);
  const totalKeys = Object.values(dailyStats).reduce((acc, s) => acc + s.totalKeys, 0);
  const overallAccuracy = totalKeys > 0 ? Math.round((totalCorrect / totalKeys) * 100) : 100;

  const handleExportBackup = async () => {
    try {
      const payload = await buildBackupPayload(settings);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `xiaoya-words-backup-${todayKey}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice({ tone: 'ok', text: '本地备份已导出为 JSON 文件。' });
    } catch {
      setNotice({ tone: 'err', text: '导出备份失败，请重试。' });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || typeof parsed !== 'object' || !('version' in parsed)) {
        throw new Error('无效的备份文件结构');
      }
      await restoreBackupPayload(parsed);
      await onAfterImportOrReset();
      setNotice({ tone: 'ok', text: '备份恢复成功，词库与 FSRS 记忆进度已同步更新。' });
    } catch {
      setNotice({ tone: 'err', text: '导入失败：请确认文件是小芽单词导出的有效 JSON 备份。' });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleResetProgress = async () => {
    await clearLearningProgress();
    await onAfterImportOrReset();
    setConfirmReset(false);
    setNotice({ tone: 'ok', text: '已清空 FSRS 复习记录与练习统计（自定义词库已保留）。' });
  };

  return (
    <div className="mx-auto max-w-[960px] px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="border-b border-[var(--tw-border)] pb-6 space-y-1.5">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--tw-text)]">
          偏好设置与本地数据
        </h1>
        <p className="text-sm text-[var(--tw-text-muted)]">
          所有配置与 FSRS 记忆曲线均存储在当前浏览器本地（IndexedDB + LocalStorage），支持离线使用与 JSON 导出迁移。
        </p>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex items-center gap-2 ${
            notice.tone === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
              : 'border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* Compact local stats overview */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: '今日已练单词', value: `${todayStat?.wordsPracticed ?? 0}` },
          { label: 'FSRS 已建档词汇', value: `${totalTrackedWords}` },
          { label: '当前到期复习', value: `${dueCount}` },
          { label: '累计按键正确率', value: `${overallAccuracy}%` },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-xl border border-[var(--tw-border)] tw-glass-card p-4"
          >
            <div className="text-xs text-[var(--tw-text-muted)]">{metric.label}</div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-[var(--tw-text)] mt-1">
              {metric.value}
            </div>
          </div>
        ))}
      </section>

      {/* Storybook Background Scenes & Palette Selector */}
      <section className="rounded-2xl border border-[var(--tw-border)] tw-glass-card p-6 sm:p-8 space-y-6">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--tw-text)]">
                绘本背景场景
              </h2>
              <p className="text-xs text-[var(--tw-text-muted)] mt-1">
                水彩手绘背景搭配柔光半透卡片，让小朋友背单词更有温暖陪伴感
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  backgroundScene: settings.backgroundScene === 'pure' ? 'auto' : 'pure',
                })
              }
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                settings.backgroundScene === 'pure'
                  ? 'bg-[var(--tw-accent)] text-[var(--tw-accent-fg)]'
                  : 'border border-[var(--tw-border)] bg-[var(--tw-elevated)] text-[var(--tw-text-secondary)] hover:text-[var(--tw-text)]'
              }`}
            >
              {settings.backgroundScene === 'pure' ? '当前：纯色简约画布' : '切换纯色简约'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {BACKGROUND_SCENES.map((scene) => {
              const resolved = resolveBackgroundScene(
                settings.backgroundScene,
                settings.theme,
                settings.darkTheme || 'obsidian',
              );
              const isSelected =
                settings.backgroundScene === scene.id ||
                ((!settings.backgroundScene || settings.backgroundScene === 'auto') &&
                  resolved?.id === scene.id);

              const handlePickScene = (sceneId: BackgroundSceneId) => {
                if (scene.tone === 'light') {
                  onUpdateSettings({ backgroundScene: sceneId, theme: 'light' });
                } else {
                  onUpdateSettings({
                    backgroundScene: sceneId,
                    theme: 'dark',
                    darkTheme:
                      settings.theme === 'dark'
                        ? settings.darkTheme || scene.recommendedDarkTheme || 'nordic'
                        : scene.recommendedDarkTheme || 'nordic',
                  });
                }
              };

              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => handlePickScene(scene.id)}
                  className={`group overflow-hidden rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tw-accent)] ${
                    isSelected
                      ? 'border-[var(--tw-accent)] ring-1 ring-[var(--tw-accent)] bg-[var(--tw-accent-soft)]'
                      : 'border-[var(--tw-border)] bg-[var(--tw-surface)] hover:border-[var(--tw-text-muted)]'
                  }`}
                >
                  <div
                    className="relative h-24 w-full overflow-hidden"
                    style={{ background: scene.fallbackGradient }}
                  >
                    <img
                      src={scene.imageUrl}
                      alt={scene.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    {isSelected && (
                      <span className="absolute top-2 right-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--tw-accent)] text-[var(--tw-accent-fg)] shadow-sm">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div className="p-3">
                    <div className="text-sm font-semibold text-[var(--tw-text)]">{scene.name}</div>
                    <div className="text-[11px] text-[var(--tw-text-muted)] mt-0.5 leading-relaxed">
                      {scene.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-[var(--tw-border-subtle)] pt-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--tw-text)]">
                深浅配色方案
              </h2>
              <p className="text-xs text-[var(--tw-text-muted)] mt-1">
                点击任意卡片即可实时切换并预览整站卡片配色
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'light' })}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                settings.theme === 'light'
                  ? 'bg-[var(--tw-accent)] text-[var(--tw-accent-fg)]'
                  : 'border border-[var(--tw-border)] bg-[var(--tw-elevated)] text-[var(--tw-text-secondary)] hover:text-[var(--tw-text)]'
              }`}
            >
              使用纸感浅色
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {DARK_THEMES.map((preset) => {
              const isSelected = settings.theme === 'dark' && (settings.darkTheme || 'obsidian') === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdateSettings({ theme: 'dark', darkTheme: preset.id })}
                  className={`rounded-xl border p-4 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tw-accent)] ${
                    isSelected
                      ? 'border-[var(--tw-accent)] bg-[var(--tw-accent-soft)]'
                      : 'border-[var(--tw-border)] bg-[var(--tw-elevated)] hover:border-[var(--tw-text-muted)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div
                      className="flex items-center gap-1.5 rounded-lg p-1.5 border border-white/10"
                      style={{ backgroundColor: preset.swatches[0] }}
                    >
                      <span className="h-4 w-5 rounded-xs" style={{ backgroundColor: preset.swatches[1] }} />
                      <span className="h-4 w-5 rounded-xs" style={{ backgroundColor: preset.swatches[2] }} />
                    </div>
                    {isSelected && <Check className="h-4 w-4 text-[var(--tw-accent-text)] shrink-0" />}
                  </div>
                  <div className="text-sm font-semibold text-[var(--tw-text)]">{preset.name}</div>
                  <div className="text-xs text-[var(--tw-text-muted)] mt-1 leading-relaxed">{preset.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pronunciation & Sound */}
      <section className="rounded-2xl border border-[var(--tw-border)] tw-glass-card p-6 sm:p-8 divide-y divide-[var(--tw-border-subtle)]">
        <div className="pb-5">
          <h2 className="font-display text-lg font-semibold text-[var(--tw-text)]">
            发音与按键音效
          </h2>
        </div>

        <div className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[var(--tw-text)]">朗读口音</p>
            <p className="text-xs text-[var(--tw-text-muted)]">切换单词与文章默认使用的英语语音</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-[var(--tw-elevated)] border border-[var(--tw-border)] p-1">
              {(['US', 'UK'] as const).map((accent) => (
                <button
                  key={accent}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ accent });
                    speakEnglish('focus and clarity', accent, settings.speechRate);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    settings.accent === accent
                      ? 'bg-[var(--tw-surface)] text-[var(--tw-text)] shadow-xs'
                      : 'text-[var(--tw-text-muted)] hover:text-[var(--tw-text)]'
                  }`}
                >
                  {accent === 'US' ? '美式 US' : '英式 UK'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <label htmlFor="speech-rate" className="text-sm font-medium text-[var(--tw-text)]">
              语音朗读语速：<span className="font-mono tabular-nums text-[var(--tw-accent-text)]">{settings.speechRate.toFixed(1)}x</span>
            </label>
            <p className="text-xs text-[var(--tw-text-muted)]">调节范围 0.7x — 1.4x</p>
          </div>
          <input
            id="speech-rate"
            type="range"
            min={0.7}
            max={1.4}
            step={0.1}
            value={settings.speechRate}
            onChange={(e) => onUpdateSettings({ speechRate: Number(e.target.value) })}
            className="w-full sm:w-52 accent-[var(--tw-accent)]"
          />
        </div>

        <div className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[var(--tw-text)]">按键音效</p>
            <p className="text-xs text-[var(--tw-text-muted)]">模拟柔和清脆的键盘敲击反馈</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="选择按键音效"
              value={settings.keySound}
              onChange={(e) => {
                const next = e.target.value as KeySoundPreset;
                onUpdateSettings({ keySound: next });
                playKeystrokeSound(next);
              }}
              className="rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3 py-1.5 text-sm text-[var(--tw-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tw-accent)]"
            >
              {KEY_SOUND_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => playKeystrokeSound(settings.keySound)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--tw-text-secondary)] hover:text-[var(--tw-text)] transition-colors"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>试听</span>
            </button>
          </div>
        </div>

        <div className="pt-5 flex flex-col gap-4">
          {[
            {
              key: 'autoPronounce' as const,
              title: '切换单词或句子时自动朗读',
              desc: '在听写默写模式下尤为实用',
            },
            {
              key: 'feedbackSound' as const,
              title: '完成与拼写错误提示音',
              desc: '敲错字符或完成单词时播放轻提示音',
            },
          ].map((item) => (
            <label key={item.key} className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-[var(--tw-text)]">{item.title}</p>
                <p className="text-xs text-[var(--tw-text-muted)]">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={settings[item.key]}
                onChange={(e) => onUpdateSettings({ [item.key]: e.target.checked })}
                className="h-4 w-4 rounded accent-[var(--tw-accent)]"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Typing & FSRS Algorithm */}
      <section className="rounded-2xl border border-[var(--tw-border)] tw-glass-card p-6 sm:p-8 divide-y divide-[var(--tw-border-subtle)]">
        <div className="pb-5">
          <h2 className="font-display text-lg font-semibold text-[var(--tw-text)]">
            打字手感与 FSRS 记忆调度
          </h2>
        </div>

        <div className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <label htmlFor="fsrs-retention" className="text-sm font-medium text-[var(--tw-text)]">
              FSRS 目标记忆保留率：
              <span className="font-mono tabular-nums text-[var(--tw-accent-text)]">
                {Math.round(settings.fsrsRetention * 100)}%
              </span>
            </label>
            <p className="text-xs text-[var(--tw-text-muted)]">
              数值越高复习频率越密（建议 88% — 92%）
            </p>
          </div>
          <input
            id="fsrs-retention"
            type="range"
            min={0.8}
            max={0.97}
            step={0.01}
            value={settings.fsrsRetention}
            onChange={(e) => onUpdateSettings({ fsrsRetention: Number(e.target.value) })}
            className="w-full sm:w-52 accent-[var(--tw-accent)]"
          />
        </div>

        <div className="py-5 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[var(--tw-text)]">每日计划方式</p>
              <p className="text-xs text-[var(--tw-text-muted)]">
                教材类词库推荐按单个或多个单元动态规划，不再受限于固定的每日 20 词上限
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-[var(--tw-elevated)] border border-[var(--tw-border)] p-1 self-start sm:self-auto">
              {(
                [
                  { id: 'unit', label: '按单元范围（不限量）' },
                  { id: 'words', label: '固定每日词数' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onUpdateSettings({ dailyGoalMode: mode.id })}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    settings.dailyGoalMode === mode.id
                      ? 'bg-[var(--tw-surface)] text-[var(--tw-text)] shadow-xs'
                      : 'text-[var(--tw-text-muted)] hover:text-[var(--tw-text)]'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {settings.dailyGoalMode === 'words' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              <div>
                <label htmlFor="daily-goal" className="text-sm font-medium text-[var(--tw-text)]">
                  每日固定词数目标：
                  <span className="font-mono tabular-nums text-[var(--tw-accent-text)]">{settings.dailyGoal} 词</span>
                </label>
                <p className="text-xs text-[var(--tw-text-muted)]">历史累计已完成 {totalWordsAllTime} 词次</p>
              </div>
              <input
                id="daily-goal"
                type="range"
                min={10}
                max={200}
                step={5}
                value={settings.dailyGoal}
                onChange={(e) => onUpdateSettings({ dailyGoal: Number(e.target.value) })}
                className="w-full sm:w-52 accent-[var(--tw-accent)]"
              />
            </div>
          )}
        </div>

        <div className="py-5 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <label htmlFor="exam-date-setting" className="text-sm font-medium text-[var(--tw-text)]">
                考前冲刺目标考试日期
              </label>
              <p className="text-xs text-[var(--tw-text-muted)]">
                在「考前冲刺」模式下，系统会按距离该日期的剩余天数压缩记忆间隔并优先冲刺高遗忘风险词
              </p>
            </div>
            <input
              id="exam-date-setting"
              type="date"
              value={settings.examDate}
              onChange={(e) => {
                if (e.target.value) {
                  onUpdateSettings({ examDate: e.target.value });
                }
              }}
              className="rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-3 py-1.5 text-sm font-mono text-[var(--tw-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tw-accent)] self-start sm:self-auto"
            />
          </div>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[var(--tw-text)]">多单元考前复习自动启用「跨单元交错出题」</p>
              <p className="text-xs text-[var(--tw-text-muted)]">
                同时勾选多个单元时打散单元顺序、按遗忘风险分层交错提取，避免依靠单元位置记忆
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.examInterleave}
              onChange={(e) => onUpdateSettings({ examInterleave: e.target.checked })}
              className="h-4 w-4 rounded accent-[var(--tw-accent)]"
            />
          </label>
        </div>

        <div className="pt-5 flex flex-col gap-4">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[var(--tw-text)]">拼写错误时清空当前单词重打</p>
              <p className="text-xs text-[var(--tw-text-muted)]">关闭时仅原地提示错误字母，不重置已输入前缀</p>
            </div>
            <input
              type="checkbox"
              checked={settings.clearOnMistake}
              onChange={(e) => onUpdateSettings({ clearOnMistake: e.target.checked })}
              className="h-4 w-4 rounded accent-[var(--tw-accent)]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[var(--tw-text)]">文章跟打自动跳过标点符号</p>
              <p className="text-xs text-[var(--tw-text-muted)]">开启后遇到逗号、句号、引号等将自动推进</p>
            </div>
            <input
              type="checkbox"
              checked={settings.skipPunctuation}
              onChange={(e) => onUpdateSettings({ skipPunctuation: e.target.checked })}
              className="h-4 w-4 rounded accent-[var(--tw-accent)]"
            />
          </label>
        </div>
      </section>

      {/* Local Backup & Reset */}
      <section className="rounded-2xl border border-[var(--tw-border)] tw-glass-card p-6 sm:p-8 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-[var(--tw-text)]">
            本地备份与重置
          </h2>
          <p className="text-xs text-[var(--tw-text-muted)] mt-1">
            导出包含自定义词书、自定义文章、FSRS 复习记录与全部偏好的完整 JSON 备份。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleExportBackup()}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--tw-accent)] hover:bg-[var(--tw-accent-hover)] px-4 py-2 text-xs font-semibold text-[var(--tw-accent-fg)] transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>导出 JSON 备份</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--tw-border)] bg-[var(--tw-elevated)] px-4 py-2 text-xs font-medium text-[var(--tw-text-secondary)] hover:text-[var(--tw-text)] transition-colors whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>导入备份恢复</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-red-300 dark:border-red-900/60 px-4 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>清空学习进度</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => void handleResetProgress()}
                className="rounded-lg bg-red-600 hover:bg-red-700 px-3.5 py-2 font-medium text-white"
              >
                确认清空进度
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-[var(--tw-border)] px-3 py-2 text-[var(--tw-text-secondary)]"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
