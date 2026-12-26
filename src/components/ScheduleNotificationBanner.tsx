'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, BellRing, Check, ArrowRight } from 'lucide-react';
import type { ScheduleNotification } from '@/lib/types';

interface ScheduleNotificationBannerProps {
  role: 'student' | 'parent';
  studyHref?: string;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function ScheduleNotificationBanner({
  role,
  studyHref = '/homeworks',
}: ScheduleNotificationBannerProps) {
  const [notifications, setNotifications] = useState<ScheduleNotification[]>([]);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushHint, setPushHint] = useState<string | null>(null);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const showOsNotification = useCallback(async (title: string, body: string, url: string) => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([250, 100, 250, 100, 250]);
      }
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;

      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body,
          icon: '/logo.png',
          badge: '/logo.png',
          vibrate: [250, 100, 250, 100, 250],
          data: { url },
        } as NotificationOptions);
      } else {
        new Notification(title, { body, icon: '/logo.png' });
      }
    } catch {
      // ignore if OS blocks notification
    }
  }, []);

  // Check existing push subscription status
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const supported = 'Notification' in window && 'serviceWorker' in navigator;
    setPushSupported(supported);
    if (!supported) return;

    if (Notification.permission === 'granted') {
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager?.getSubscription())
        .then((sub) => {
          if (sub) {
            setPushEnabled(true);
          }
        })
        .catch(() => {});
    }
  }, []);

  const handleEnablePush = async () => {
    setPushBusy(true);
    setPushHint(null);
    try {
      if (!('Notification' in window)) {
        setPushHint('이 브라우저는 상단 알림을 지원하지 않습니다. 홈 화면에 앱을 설치한 뒤 실행해 주세요.');
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushHint('알림 권한이 거부되었습니다. 휴대폰 설정에서 알림을 허용해 주세요.');
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

      if (reg.pushManager && vapidPublicKey) {
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
          });
        }
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription: sub.toJSON() }),
        });
      }

      setPushEnabled(true);
      await showOsNotification(
        '채터박스 주니어 알림 설정 완료!',
        '지정된 숙제 시간 및 10분 미완료 시 휴대폰 상단 알림과 진동으로 알려드립니다.',
        role === 'student' ? studyHref : '/parent',
      );
    } catch {
      setPushHint('아이폰은 홈 화면에 설치한 앱으로 열어야 상단 알림을 켤 수 있습니다.');
    } finally {
      setPushBusy(false);
    }
  };

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications');
      if (!res.ok) return;
      const json = (await res.json()) as { notifications?: ScheduleNotification[] };
      const unread = (json.notifications || []).filter((n) => !n.read);
      setNotifications(unread);

      // Fire OS top-bar notification + vibration at most 2 times per day (persisted in localStorage so reloads never repeat!)
      const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });
      const storageKey = `chatter_j_shown_os_notifs_${role}_${todayKey}`;
      let shownIds: string[] = [];
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) shownIds = JSON.parse(raw) as string[];
      } catch {}

      let storageChanged = false;
      for (const n of unread) {
        if (shownIds.length >= 2) break;
        if (!notifiedIdsRef.current.has(n.id) && !shownIds.includes(n.id)) {
          notifiedIdsRef.current.add(n.id);
          shownIds.push(n.id);
          storageChanged = true;
          showOsNotification(
            n.title,
            n.message,
            role === 'student' ? studyHref : '/parent',
          );
        }
      }
      if (storageChanged) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(shownIds));
        } catch {}
      }
    } catch {
      // ignore polling errors
    }
  }, [role, studyHref, showOsNotification]);

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 30000);
    return () => clearInterval(timer);
  }, [fetchNotifications]);

  const markRead = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  };

  const showPushOptIn = pushSupported && !pushEnabled;

  if (!showPushOptIn && notifications.length === 0) return null;

  return (
    <div className="space-y-2.5">
      {showPushOptIn && (
        <div className="rounded-2xl border border-[#18c2bd]/40 bg-[#e6faf9]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs text-[#0b7a76] min-w-0 flex-1">
            <BellRing className="h-4 w-4 shrink-0 text-[#0f9f9a]" />
            <div className="min-w-0">
              <div className="font-bold">휴대폰 상단 푸시 알림 &amp; 진동 켜기</div>
              <div className="text-[11px] opacity-85">
                숙제 시간 및 10분 미완료 시 휴대폰 상단 알림과 진동으로 바로 받아보세요.
              </div>
              {pushHint && (
                <div className="text-[11px] font-semibold text-rose-600 mt-0.5">{pushHint}</div>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={pushBusy}
            onClick={handleEnablePush}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#18c2bd] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#0f9f9a] disabled:opacity-50 shrink-0"
          >
            <Bell className="h-3.5 w-3.5" />
            {pushBusy ? '설정 중...' : '알림 켜기'}
          </button>
        </div>
      )}

      {notifications.map((n) => {
        const isUrgent = n.type === 'reminder_10m' || n.type === 'parent_incomplete';
        return (
          <div
            key={n.id}
            className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs ${
              isUrgent
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-[#18c2bd]/50 bg-[#e6faf9] text-[#0b7a76]'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <Bell
                className={`h-4 w-4 shrink-0 mt-0.5 ${
                  isUrgent ? 'text-rose-600 animate-bounce' : 'text-[#0f9f9a]'
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs font-bold">{n.title}</div>
                <div className="text-xs mt-0.5 opacity-90 break-words">{n.message}</div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {role === 'student' && (
                <Link
                  href={studyHref}
                  onClick={() => markRead(n.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#18c2bd] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0f9f9a]"
                >
                  쉐도잉 하러 가기
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => markRead(n.id)}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 bg-white/80 px-2.5 py-1.5 text-xs font-semibold hover:bg-white"
              >
                <Check className="h-3.5 w-3.5" />
                확인
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
