'use client';

import { useState } from 'react';
import { X, Check, Award, Ticket, ChevronLeft, ChevronRight } from 'lucide-react';
import type { RewardCoupon } from '@/lib/types';

interface MissionCalendarModalProps {
  open: boolean;
  onClose: () => void;
  missionDays: string[];
  coupons: RewardCoupon[];
  initialMonthKey: string; // YYYY-MM
}

const REWARDS = [
  { tier: 10, discount: '5% 할인', title: '10일 완성 보상' },
  { tier: 20, discount: '10% 할인', title: '20일 완성 보상' },
  { tier: 30, discount: '20% 할인', title: '30일 완성 보상' },
];

export function MissionCalendarModal({
  open,
  onClose,
  missionDays,
  coupons,
  initialMonthKey,
}: MissionCalendarModalProps) {
  const [tab, setTab] = useState<'calendar' | 'coupons'>('calendar');
  const [monthKey, setMonthKey] = useState(initialMonthKey);

  if (!open) return null;

  const [yearStr, monthStr] = monthKey.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10); // 1-12

  const firstDayOfWeek = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();

  const completedInMonth = new Set(
    missionDays.filter((d) => d.startsWith(monthKey)),
  );
  const completedCount = completedInMonth.size;

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    const nextY = d.getFullYear();
    const nextM = String(d.getMonth() + 1).padStart(2, '0');
    setMonthKey(`${nextY}-${nextM}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-lg rounded-3xl border border-neutral-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-100 px-6 py-4">
          <div>
            <h2 className="font-serif-editorial text-lg font-bold text-neutral-900">
              나의 미션 수행 달력
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              매달 10일·20일·30일 완성 시 수강료 할인권이 자동 지급됩니다.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-900"
            aria-label="닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-neutral-100 px-6 pt-3 gap-2">
          <button
            onClick={() => setTab('calendar')}
            className={`pb-2.5 px-3 text-sm font-semibold border-b-2 transition ${
              tab === 'calendar'
                ? 'border-neutral-900 text-neutral-900'
                : 'border-transparent text-neutral-400 hover:text-neutral-700'
            }`}
          >
            미션 달력 &amp; 보상
          </button>
          <button
            onClick={() => setTab('coupons')}
            className={`pb-2.5 px-3 text-sm font-semibold border-b-2 transition ${
              tab === 'coupons'
                ? 'border-neutral-900 text-neutral-900'
                : 'border-transparent text-neutral-400 hover:text-neutral-700'
            }`}
          >
            나의 쿠폰함 ({coupons.length})
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[70vh] overflow-y-auto p-6">
          {tab === 'calendar' ? (
            <div className="space-y-6">
              {/* Month navigation */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => shiftMonth(-1)}
                    className="rounded-full border border-neutral-200 p-1.5 text-neutral-600 hover:bg-neutral-50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-bold text-neutral-900">
                    {year}년 {month}월
                  </span>
                  <button
                    onClick={() => shiftMonth(1)}
                    className="rounded-full border border-neutral-200 p-1.5 text-neutral-600 hover:bg-neutral-50"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-800">
                  {completedCount}일 / {daysInMonth}일 완수
                </span>
              </div>

              {/* Calendar Grid */}
              <div>
                <div className="grid grid-cols-7 text-center text-[11px] font-medium text-neutral-400 mb-2">
                  {['일', '월', '화', '수', '목', '금', '토'].map((w) => (
                    <div key={w}>{w}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                    <div key={`empty-${idx}`} className="h-9" />
                  ))}
                  {Array.from({ length: daysInMonth }).map((_, idx) => {
                    const dayNum = idx + 1;
                    const dateStr = `${monthKey}-${String(dayNum).padStart(2, '0')}`;
                    const done = completedInMonth.has(dateStr);
                    return (
                      <div
                        key={dateStr}
                        className={`flex h-9 items-center justify-center rounded-xl text-xs font-medium transition ${
                          done
                            ? 'bg-neutral-900 text-white font-bold'
                            : 'border border-neutral-100 bg-neutral-50/70 text-neutral-600'
                        }`}
                      >
                        {done ? (
                          <span className="flex items-center gap-0.5">
                            {dayNum}
                            <Check className="h-3 w-3" />
                          </span>
                        ) : (
                          dayNum
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 10 / 20 / 30 Day Rewards */}
              <div className="space-y-2.5 pt-2 border-t border-neutral-100">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700">
                  <Award className="h-4 w-4" />
                  이번 달 누적 완성 할인 보상
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {REWARDS.map((r) => {
                    const unlocked = completedCount >= r.tier;
                    return (
                      <div
                        key={r.tier}
                        className={`rounded-2xl border p-3 text-center transition ${
                          unlocked
                            ? 'border-neutral-900 bg-neutral-900 text-white'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600'
                        }`}
                      >
                        <div className="text-[11px] font-medium opacity-80">{r.title}</div>
                        <div className="mt-1 text-sm font-bold">{r.discount}</div>
                        <div className="mt-1.5 text-[10px] font-medium">
                          {unlocked ? '달성 완료' : `${r.tier - completedCount}일 남음`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {coupons.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-neutral-200 py-10 text-center text-sm text-neutral-400">
                  아직 발급된 할인 쿠폰이 없습니다.
                  <br />
                  10일·20일·30일 미션을 완성하면 자동으로 지급됩니다!
                </div>
              ) : (
                coupons.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-900">
                        <Ticket className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-neutral-900">{c.title}</div>
                        <div className="text-xs text-neutral-500 mt-0.5">
                          코드: <span className="font-mono font-semibold">{c.code}</span> · {c.monthKey}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        c.used
                          ? 'bg-neutral-100 text-neutral-400'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {c.used ? '사용 완료' : '사용 가능'}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
