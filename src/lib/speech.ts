'use client';

let cachedVoices: SpeechSynthesisVoice[] = [];

function loadVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const list = window.speechSynthesis.getVoices();
  if (list.length > 0) {
    cachedVoices = list;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    loadVoices();
  };
}

function pickBestVoice(lang: 'ko-KR' | 'en-US'): SpeechSynthesisVoice | null {
  const voices = loadVoices();
  if (voices.length === 0) return null;

  const prefix = lang.slice(0, 2).toLowerCase();
  const candidates = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (candidates.length === 0) return null;

  const preferredPatterns =
    lang === 'ko-KR'
      ? [
          /sunhi.*online|sunhi.*natural/i,
          /injoon.*online|injoon.*natural/i,
          /google\s*한국/i,
          /natural|neural|online/i,
          /yuna|sora|sujin/i,
          /heami/i,
        ]
      : [
          /aria.*online|aria.*natural/i,
          /jenny.*online|jenny.*natural/i,
          /google us english/i,
          /natural|neural|online/i,
          /samantha|ava|allison|karen|moira/i,
          /zira/i,
        ];

  for (const pattern of preferredPatterns) {
    const match = candidates.find((v) => pattern.test(v.name));
    if (match) return match;
  }

  return candidates.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) || candidates[0];
}

export function speakNatural(
  text: string,
  lang: 'ko-KR' | 'en-US',
  options?: {
    rate?: number;
    pitch?: number;
    onEnd?: () => void;
  },
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang;

  const bestVoice = pickBestVoice(lang);
  if (bestVoice) {
    utter.voice = bestVoice;
  }

  utter.rate = options?.rate ?? (lang === 'ko-KR' ? 0.96 : 0.92);
  utter.pitch = options?.pitch ?? (lang === 'ko-KR' ? 1.03 : 1.0);

  if (options?.onEnd) {
    let called = false;
    const done = () => {
      if (called) return;
      called = true;
      options.onEnd?.();
    };
    utter.onend = done;
    utter.onerror = done;
  }

  window.speechSynthesis.speak(utter);
}
