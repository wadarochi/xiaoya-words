import type { KeySoundPreset } from '../types';

const MECH_SOUNDS = [
  '/sound/keys/mech-0.mp3',
  '/sound/keys/mech-1.mp3',
  '/sound/keys/mech-2.mp3',
  '/sound/keys/mech-3.mp3',
];

let mechIndex = 0;

function playAudioUrl(url: string, volume = 0.45): void {
  try {
    const audio = new Audio(url);
    audio.volume = volume;
    void audio.play().catch(() => {
      // Browser autoplay restriction before interaction; safely ignored
    });
  } catch {
    // Ignore audio initialization failures
  }
}

export function playKeystrokeSound(preset: KeySoundPreset): void {
  if (preset === 'off') return;
  if (preset === 'mech') {
    const src = MECH_SOUNDS[mechIndex % MECH_SOUNDS.length];
    mechIndex += 1;
    playAudioUrl(src, 0.35);
    return;
  }
  if (preset === 'laptop') {
    playAudioUrl('/sound/keys/laptop.mp3', 0.35);
    return;
  }
  if (preset === 'vintage') {
    playAudioUrl('/sound/keys/vintage.mp3', 0.32);
  }
}

export function playCorrectSound(enabled: boolean): void {
  if (!enabled) return;
  playAudioUrl('/sound/correct.wav', 0.35);
}

export function playErrorSound(enabled: boolean): void {
  if (!enabled) return;
  playAudioUrl('/sound/beep.wav', 0.28);
}

export function speakEnglish(text: string, accent: 'US' | 'UK' = 'US', rate = 1.0): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const cleanText = text.trim();
  if (!cleanText) return;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const targetLang = accent === 'UK' ? 'en-GB' : 'en-US';
    utterance.lang = targetLang;
    utterance.rate = Math.min(1.5, Math.max(0.6, rate));

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (preferred) {
      utterance.voice = preferred;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors in restricted environments
  }
}
