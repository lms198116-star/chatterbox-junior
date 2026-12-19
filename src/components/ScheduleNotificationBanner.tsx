'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Check, ArrowRight } from 'lucide-react';
import type { ScheduleNotification } from '@/lib/types';

interface ScheduleNotificationBannerProps {
  role: 'student' | 'parent';
  studyHref?: string;
}

export function ScheduleNotificationBanner({
  role,
  studyHref = '/homeworks',
}: ScheduleNotificationBannerProps) {
  const [notifications, setNotifications] = useState<ScheduleNotification[]>([]);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications');
      if (!res.ok) return;
      const json = (await res.json()) as { notifications?: ScheduleNotification[] };
      const unread = (json.notifications || []).filter((n) => !n.read);
      setNotifications(unread);
    } catch {
      // ignore polling errors
    }
  }, []);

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

  if (notifications.length === 0) return null;

  return (
    <div className="space-y-2.5">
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
