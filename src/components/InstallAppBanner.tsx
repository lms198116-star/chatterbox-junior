'use client';

import { useEffect, useState } from 'react';
import { Download, ExternalLink, PlusSquare, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'chatter_j_install_banner_dismissed_v1';

export function InstallAppBanner() {
  const [visible, setVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [platform, setPlatform] = useState<'android' | 'ios' | 'inapp-android' | 'inapp-ios' | 'other'>('other');
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Register service worker for Android Chrome PWA installability
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    // Already installed & running as standalone app -> do not show banner
    const nav = navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
    if (isStandalone) return;

    try {
      if (localStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {}

    const ua = navigator.userAgent || '';
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isAndroid = /Android/i.test(ua);
    const isInApp = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(ua);

    if (isInApp && isAndroid) {
      setPlatform('inapp-android');
      setVisible(true);
    } else if (isInApp && isIos) {
      setPlatform('inapp-ios');
      setVisible(true);
    } else if (isIos) {
      setPlatform('ios');
      setVisible(true);
    } else if (isAndroid) {
      setPlatform('android');
      setVisible(true);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setPlatform('android');
      setVisible(true);
    };

    const handleInstalled = () => {
      setVisible(false);
      setGuideOpen(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (!visible) return null;

  const handleDismiss = () => {
    setVisible(false);
    setGuideOpen(false);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {}
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setVisible(false);
      }
      setDeferredPrompt(null);
      return;
    }
    setGuideOpen(true);
  };

  const openInExternalAndroidBrowser = () => {
    const url = window.location.href;
    if (/KAKAOTALK/i.test(navigator.userAgent)) {
      window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
      return;
    }
    const stripped = url.replace(/^https?:\/\//, '');
    window.location.href = `intent://${stripped}#Intent;scheme=https;package=com.android.chrome;end`;
  };

  return (
    <>
      {/* Floating Bottom Install Bar */}
      <div className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-2xl border border-[#18c2bd]/50 bg-white/95 p-3 shadow-xl backdrop-blur-md">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt="채터박스 주니어"
              className="h-10 w-10 rounded-xl border border-slate-100 object-contain bg-white shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                채터박스 주니어 앱 설치
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                바탕화면에 추가해 한 번에 접속하세요
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1 rounded-full bg-[#18c2bd] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#0f9f9a]"
            >
              <Download className="h-3.5 w-3.5" />
              설치하기
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="닫기"
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Step-by-Step Guide Modal (iOS / In-App Browser / Fallback Android) */}
      {guideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  바탕화면에 앱 설치하기
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  아래 순서대로 따라 하시면 5초 만에 설치됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {platform === 'inapp-android' ? (
              <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                  <p className="font-bold text-slate-900">
                    현재 카카오톡 등 앱 내 브라우저로 열려 있습니다.
                  </p>
                  <p>
                    아래 버튼을 눌러 <strong>Chrome(기본 브라우저)</strong>으로 열면 바로 바탕화면에 설치할 수 있어요!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openInExternalAndroidBrowser}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#18c2bd] py-3 text-xs font-bold text-white hover:bg-[#0f9f9a]"
                >
                  <ExternalLink className="h-4 w-4" />
                  기본 브라우저(Chrome)로 열기
                </button>
              </div>
            ) : platform === 'inapp-ios' ? (
              <div className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                  <p>
                    <strong>1단계:</strong> 우측 하단 <strong>···</strong> (또는 공유 버튼) →{' '}
                    <strong>Safari로 열기</strong> 선택
                  </p>
                  <p className="flex items-center gap-1.5">
                    <strong>2단계:</strong> Safari 하단의 <Share className="h-3.5 w-3.5 text-[#0f9f9a] inline" />{' '}
                    <strong>공유 버튼</strong> 누르기
                  </p>
                  <p className="flex items-center gap-1.5">
                    <strong>3단계:</strong> <PlusSquare className="h-3.5 w-3.5 text-[#0f9f9a] inline" />{' '}
                    <strong>홈 화면에 추가</strong> → <strong>추가</strong> 누르기
                  </p>
                </div>
              </div>
            ) : platform === 'ios' ? (
              <div className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                  <p className="flex items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#18c2bd] text-[11px] font-bold text-white">
                      1
                    </span>
                    <span>
                      화면 하단의 <Share className="h-3.5 w-3.5 text-[#0f9f9a] inline mx-0.5" />
                      <strong>공유 버튼</strong>을 눌러주세요.
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#18c2bd] text-[11px] font-bold text-white">
                      2
                    </span>
                    <span>
                      아래로 내려 <PlusSquare className="h-3.5 w-3.5 text-[#0f9f9a] inline mx-0.5" />
                      <strong>홈 화면에 추가</strong>를 누른 뒤 우측 상단 <strong>추가</strong>를 눌러주세요.
                    </span>
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                  <p>
                    <strong>1단계:</strong> 브라우저 우측 상단 <strong>메뉴(⋮)</strong> 버튼을 눌러주세요.
                  </p>
                  <p>
                    <strong>2단계:</strong> <strong>홈 화면에 추가</strong> 또는{' '}
                    <strong>앱 설치</strong>를 눌러주세요.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="w-full rounded-full border border-slate-200 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              확인했어요
            </button>
          </div>
        </div>
      )}
    </>
  );
}
