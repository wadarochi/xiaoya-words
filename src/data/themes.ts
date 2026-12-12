import bgFireflyForest from '../assets/images/bg_firefly_forest_1797093398202.jpg';
import bgMorningMeadow from '../assets/images/bg_morning_meadow_1797093395249.jpg';
import bgStarryCamping from '../assets/images/bg_starry_camping_1797093397214.jpg';
import bgSunnyBookhouse from '../assets/images/bg_sunny_bookhouse_1797093395471.jpg';
import type { BackgroundSceneId, DarkThemePreset } from '../types';

export interface DarkThemeOption {
  id: DarkThemePreset;
  name: string;
  subtitle: string;
  swatches: [string, string, string]; // [canvas, surface, accent]
}

export const DARK_THEMES: DarkThemeOption[] = [
  {
    id: 'obsidian',
    name: '黑曜石墨',
    subtitle: '零蓝偏中性炭黑，极简通透、高对比度',
    swatches: ['#0B0C0E', '#14161A', '#38BDF8'],
  },
  {
    id: 'espresso',
    name: '暖咖纸墨',
    subtitle: '温润深褐底色配琥珀金，适合夜间久读',
    swatches: ['#141210', '#1E1B18', '#E5A93C'],
  },
  {
    id: 'forest',
    name: '森林苔墨',
    subtitle: '低饱和深松绿调，柔和护眼、专注沉浸',
    swatches: ['#0C1412', '#13201D', '#34D399'],
  },
  {
    id: 'nordic',
    name: '北欧极夜',
    subtitle: '柔和低眩光灰蓝，经典 Nord 书房质感',
    swatches: ['#1E222A', '#262B35', '#88C0D0'],
  },
  {
    id: 'indigo',
    name: '午夜靛墨',
    subtitle: '深邃静谧靛炭底色配柔和鸢尾蓝强调',
    swatches: ['#0F1019', '#171926', '#818CF8'],
  },
];

export interface BackgroundSceneOption {
  id: Exclude<BackgroundSceneId, 'auto' | 'pure'>;
  name: string;
  subtitle: string;
  tone: 'light' | 'dark';
  recommendedDarkTheme?: DarkThemePreset;
  imageUrl: string;
  fallbackGradient: string;
}

export const BACKGROUND_SCENES: BackgroundSceneOption[] = [
  {
    id: 'morning-meadow',
    name: '晨光草地',
    subtitle: '清新水彩微风草坡，白天背词更轻松',
    tone: 'light',
    imageUrl: bgMorningMeadow,
    fallbackGradient: 'linear-gradient(180deg, #E8F4FA 0%, #F7F5EC 58%, #D7E6C4 100%)',
  },
  {
    id: 'sunny-bookhouse',
    name: '暖阳书屋',
    subtitle: '午后木窗与绘本花园，温暖静谧的书房感',
    tone: 'light',
    imageUrl: bgSunnyBookhouse,
    fallbackGradient: 'linear-gradient(180deg, #FCF5E7 0%, #F5E6CE 60%, #E2C5A1 100%)',
  },
  {
    id: 'starry-camping',
    name: '星夜露营',
    subtitle: '弯月星空与松林帐篷，温柔陪伴晚间复习',
    tone: 'dark',
    recommendedDarkTheme: 'nordic',
    imageUrl: bgStarryCamping,
    fallbackGradient: 'linear-gradient(180deg, #162235 0%, #24364F 62%, #172526 100%)',
  },
  {
    id: 'firefly-forest',
    name: '萤火森林',
    subtitle: '月光松林与点点萤火，绿意护眼不刺眼',
    tone: 'dark',
    recommendedDarkTheme: 'forest',
    imageUrl: bgFireflyForest,
    fallbackGradient: 'linear-gradient(180deg, #142B2B 0%, #23443C 62%, #12231B 100%)',
  },
];

export function resolveBackgroundScene(
  sceneId: BackgroundSceneId | undefined,
  theme: 'light' | 'dark',
  darkTheme: DarkThemePreset,
): BackgroundSceneOption | null {
  if (sceneId === 'pure') return null;

  if (!sceneId || sceneId === 'auto') {
    if (theme === 'light') {
      return BACKGROUND_SCENES.find((s) => s.id === 'morning-meadow') ?? BACKGROUND_SCENES[0];
    }
    if (darkTheme === 'forest') {
      return BACKGROUND_SCENES.find((s) => s.id === 'firefly-forest') ?? BACKGROUND_SCENES[3];
    }
    return BACKGROUND_SCENES.find((s) => s.id === 'starry-camping') ?? BACKGROUND_SCENES[2];
  }

  return BACKGROUND_SCENES.find((s) => s.id === sceneId) ?? null;
}
