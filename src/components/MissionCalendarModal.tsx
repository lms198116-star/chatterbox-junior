'use client';

import { useState, useEffect } from 'react';
import {
  X,
  Check,
  Gift,
  Ticket,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Zap,
  CheckCircle2,
} from 'lucide-react';
import type {
  DailyMissionProgress,
  RandomBoxRecord,
  RewardCoupon,
  RewardTier,
} from '@/lib/types';

export interface RewardsUpdatePayload {
  missionDays?: string[];
  freePassCount?: number;
  freePassUsedDays?: string[];
  coupons?: RewardCoupon[];
  openedRandomBoxes?: RandomBoxRecord[];
}

interface MissionCalendarModalProps {
  open: boolean;
  onClose: () => void;
  missionDays: string[];
  coupons: RewardCoupon[];
  initialMonthKey: string; // YYYY-MM
  today?: string; // YYYY-MM-DD
  freePassCount?: number;
  freePassUsedDays?: string[];
  openedRandomBoxes?: RandomBoxRecord[];
  dailyProgress?: Record<string, DailyMissionProgress>;
  /** true for student (can open random boxes & use free passes); false for parent/teacher */
  interactive?: boolean;
  onRewardsUpdated?: (payload: RewardsUpdatePayload) => void;
}

const RANDOM_BOX_TIERS: {
  tier: RewardTier;
  title: string;
  mysteryLabel: string;
  accent: string;
}[] = [
  {
    tier: 10,
    title: '10일 완성',
    mysteryLabel: '프리패스권 랜덤박스',
    accent: 'from-teal-500 to-emerald-500',
  },
  {
    tier: 20,
    title: '20일 완성',
    mysteryLabel: '프리패스권 랜덤박스',
    accent: 'from-amber-500 to-orange-500',
  },
  {
    tier: 30,
    title: '30일 완성',
    mysteryLabel: '수업료 할인 랜덤박스',
    accent: 'from-violet-500 to-fuchsia-500',
  },
];

export function MissionCalendarModal({
  open,
  onClose,
  missionDays: initialMissionDays,
  coupons: initialCoupons,
  initialMonthKey,
  today,
  freePassCount: initialFreePassCount = 0,
  freePassUsedDays: initialFreePassUsedDays = [],
  openedRandomBoxes: initialOpenedBoxes = [],
  dailyProgress = {},
  interactive = false,
  onRewardsUpdated,
}: MissionCalendarModalProps) {
  const [tab, setTab] = useState<'calendar' | 'coupons'>('calendar');
  const [monthKey, setMonthKey] = useState(initialMonthKey);

  // Local mirror state so opening boxes / using free passes updates immediately
  const [missionDays, setMissionDays] = useState<string[]>(initialMissionDays);
  const [coupons, setCoupons] = useState<RewardCoupon[]>(initialCoupons);
  const [freePassCount, setFreePassCount] = useState<number>(initialFreePassCount);
  const [freePassUsedDays, setFreePassUsedDays] = useState<string[]>(initialFreePassUsedDays);
  const [openedBoxes, setOpenedBoxes] = useState<RandomBoxRecord[]>(initialOpenedBoxes);

  const [openingTier, setOpeningTier] = useState<RewardTier | null>(null);
  const [justOpened, setJustOpened] = useState<RandomBoxRecord | null>(null);
  const [confirmPassDate, setConfirmPassDate] = useState<string | null>(null);
  const [usingPass, setUsingPass] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setMissionDays(initialMissionDays);
  }, [initialMissionDays]);

  useEffect(() => {
    setCoupons(initialCoupons);
  }, [initialCoupons]);

  useEffect(() => {
    setFreePassCount(initialFreePassCount);
  }, [initialFreePassCount]);

  useEffect(() => {
    setFreePassUsedDays(initialFreePassUsedDays);
  }, [initialFreePassUsedDays]);

  useEffect(() => {
    setOpenedBoxes(initialOpenedBoxes);
  }, [initialOpenedBoxes]);

  if (!open) return null;

  const [yearStr, monthStr] = monthKey.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10); // 1-12

  const firstDayOfWeek = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();

  const todayStr = today || new Date().toISOString().slice(0, 10);

  const completedInMonth = new Set(
    missionDays.filter((d) => d.startsWith(monthKey)),
  );
  const freePassSet = new Set(freePassUsedDays);
  const completedCount = completedInMonth.size;

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    const nextY = d.getFullYear();
    const nextM = String(d.getMonth() + 1).padStart(2, '0');
    setMonthKey(`${nextY}-${nextM}`);
    setConfirmPassDate(null);
    setJustOpened(null);
    setErrorMsg(null);
    setFeedbackMsg(null);
  };

  const handleOpenRandomBox = async (tier: RewardTier) => {
    if (!interactive || openingTier) return;
    setOpeningTier(tier);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/student/rewards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'open_box', tier, monthKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || '랜덤박스 오픈 중 오류가 발생했습니다.');
        return;
      }

      setJustOpened(data.record);
      setFreePassCount(data.freePassCount);
      setCoupons(data.coupons);
      setOpenedBoxes(data.openedBoxes);

      onRewardsUpdated?.({
        freePassCount: data.freePassCount,
        coupons: data.coupons,
        openedRandomBoxes: data.openedBoxes,
      });
    } catch {
      setErrorMsg('네트워크 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setOpeningTier(null);
    }
  };

  const handleConfirmUseFreePass = async () => {
    if (!interactive || !confirmPassDate || usingPass) return;
    setUsingPass(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/student/rewards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'use_free_pass', date: confirmPassDate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || '프리패스권 사용 중 오류가 발생했습니다.');
        return;
      }

      setFreePassCount(data.freePassCount);
      setMissionDays(data.missionDays);
      setFreePassUsedDays(data.freePassUsedDays);
      setFeedbackMsg(
        `${confirmPassDate} 날짜가 숙제 프리패스권으로 완료 처리되었어요! (남은 프리패스권: ${data.freePassCount}개)`,
      );
      setConfirmPassDate(null);

      onRewardsUpdated?.({
        freePassCount: data.freePassCount,
        missionDays: data.missionDays,
        freePassUsedDays: data.freePassUsedDays,
      });
    } catch {
      setErrorMsg('네트워크 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setUsingPass(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-lg rounded-3xl border border-neutral-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 sm:px-6 py-4">
          <div>
            <h2 className="font-serif-editorial text-lg font-bold text-neutral-900">
              나의 미션 수행 달력
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              10일·20일·30일 완성 시 랜덤박스를 열어 보상을 받아보세요!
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
        <div className="flex border-b border-neutral-100 px-5 sm:px-6 pt-3 gap-2">
          <button
            onClick={() => setTab('calendar')}
            className={`pb-2.5 px-3 text-sm font-semibold border-b-2 transition ${
              tab === 'calendar'
                ? 'border-[#0f9f9a] text-[#0b7a76]'
                : 'border-transparent text-neutral-400 hover:text-neutral-700'
            }`}
          >
            미션 달력 &amp; 랜덤박스
          </button>
          <button
            onClick={() => setTab('coupons')}
            className={`pb-2.5 px-3 text-sm font-semibold border-b-2 transition ${
              tab === 'coupons'
                ? 'border-[#0f9f9a] text-[#0b7a76]'
                : 'border-transparent text-neutral-400 hover:text-neutral-700'
            }`}
          >
            나의 선물함 ({coupons.length + (freePassCount > 0 ? 1 : 0)})
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[75vh] overflow-y-auto p-5 sm:p-6">
          {tab === 'calendar' ? (
            <div className="space-y-5">
              {/* Free Pass Status Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50 to-orange-50/70 px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400 text-white shadow-xs">
                    <Zap className="h-4 w-4 fill-white" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-amber-950">
                      보유 숙제 프리패스권{' '}
                      <span className="text-sm font-extrabold text-orange-600">
                        {freePassCount}개
                      </span>
                    </div>
                    <div className="text-[11px] text-amber-800/80">
                      {interactive
                        ? freePassCount > 0
                          ? '달력에서 미완료 날짜를 클릭하면 프리패스권 1개로 완료 처리할 수 있어요!'
                          : '10일·20일 랜덤박스에서 숙제 프리패스권을 획득할 수 있어요.'
                        : '학생이 프리패스권으로 미완료 날짜를 완료 처리할 수 있어요.'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Error / Feedback / Random Box Reveal Banner */}
              {errorMsg && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
                  {errorMsg}
                </div>
              )}

              {feedbackMsg && (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{feedbackMsg}</span>
                </div>
              )}

              {justOpened && (
                <div className="rounded-2xl border-2 border-violet-300 bg-gradient-to-r from-violet-50 via-fuchsia-50 to-amber-50 p-4 text-center shadow-sm">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-600 px-3 py-0.5 text-[11px] font-bold text-white">
                    <Sparkles className="h-3.5 w-3.5" />
                    {justOpened.tier}일 완성 랜덤박스 오픈!
                  </div>
                  <div className="mt-2 text-base font-extrabold text-neutral-900">
                    🎉 {justOpened.label} 당첨!
                  </div>
                  <p className="mt-1 text-xs text-neutral-600">
                    {justOpened.rewardType === 'free_pass'
                      ? '보유 숙제 프리패스권에 바로 추가되었어요. 미완료 날짜를 눌러 사용해 보세요!'
                      : '나의 선물함(쿠폰함)에 수업료 할인권이 발급되었어요!'}
                  </p>
                </div>
              )}

              {/* Inline Date Detail & Free Pass Usage Panel */}
              {confirmPassDate && interactive && (() => {
                const selectedProg = dailyProgress[confirmPassDate];
                return (
                  <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-amber-950">
                        📅 {confirmPassDate} 미완료 숙제
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-sky-700 border border-sky-200">
                        진행률 {selectedProg ? `${selectedProg.percent}%` : '0%'}
                      </span>
                    </div>

                    {selectedProg && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            selectedProg.shadowingDone
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-white text-neutral-500 border border-neutral-200'
                          }`}
                        >
                          1단계 쉐도잉 {selectedProg.shadowingDone ? '완료' : '미완료'}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            selectedProg.puzzleDone
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-white text-neutral-500 border border-neutral-200'
                          }`}
                        >
                          2단계 퍼즐 {selectedProg.puzzleDone ? '완료' : '미완료'}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            selectedProg.quizDone
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-white text-neutral-500 border border-neutral-200'
                          }`}
                        >
                          3단계 테스트 {selectedProg.quizDone ? '완료' : '미완료'}
                        </span>
                      </div>
                    )}

                    {freePassCount > 0 ? (
                      <>
                        <p className="text-[11px] text-amber-900">
                          숙제 프리패스권 1개를 사용하면 이 날짜를 숙제 완료로 바꿀 수 있어요. (남은 횟수:{' '}
                          <span className="font-bold">
                            {freePassCount}개 → {freePassCount - 1}개
                          </span>
                          )
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={usingPass}
                            onClick={handleConfirmUseFreePass}
                            className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-amber-600 disabled:opacity-50"
                          >
                            {usingPass ? '적용 중...' : '⚡ 프리패스권으로 완료로 바꾸기'}
                          </button>
                          <button
                            type="button"
                            disabled={usingPass}
                            onClick={() => setConfirmPassDate(null)}
                            className="rounded-xl border border-amber-200 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100/60"
                          >
                            취소
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] text-amber-900">
                          보유한 프리패스권이 없어요. 10일·20일 랜덤박스에서 프리패스권을 얻으면 클릭해서 완료로 바꿀 수 있어요!
                        </p>
                        <button
                          type="button"
                          onClick={() => setConfirmPassDate(null)}
                          className="shrink-0 rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/60"
                        >
                          닫기
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Month navigation */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => shiftMonth(-1)}
                    className="rounded-full border border-neutral-200 p-1.5 text-neutral-600 hover:bg-neutral-50"
                    aria-label="이전 달"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-bold text-neutral-900">
                    {year}년 {month}월
                  </span>
                  <button
                    onClick={() => shiftMonth(1)}
                    className="rounded-full border border-neutral-200 p-1.5 text-neutral-600 hover:bg-neutral-50"
                    aria-label="다음 달"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                <span className="rounded-full bg-[#e6faf9] border border-[#18c2bd]/30 px-3 py-1 text-xs font-bold text-[#0b7a76]">
                  {completedCount}일 / {daysInMonth}일 완수
                </span>
              </div>

              {/* Calendar Grid */}
              <div>
                <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-neutral-400 mb-2">
                  {['일', '월', '화', '수', '목', '금', '토'].map((w) => (
                    <div key={w}>{w}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                    <div key={`empty-${idx}`} className="h-11" />
                  ))}
                  {Array.from({ length: daysInMonth }).map((_, idx) => {
                    const dayNum = idx + 1;
                    const dateStr = `${monthKey}-${String(dayNum).padStart(2, '0')}`;
                    const done = completedInMonth.has(dateStr);
                    const isFreePassDay = done && freePassSet.has(dateStr);
                    const isToday = dateStr === todayStr;
                    const isFuture = dateStr > todayStr;
                    const prog = dailyProgress[dateStr];
                    const hasPartialProgress = !done && prog && prog.percent > 0;
                    const hasZeroAssignment = !done && prog && prog.percent === 0;
                    const canClickDate = interactive && !done && !isFuture;
                    const isSelectedForPass = confirmPassDate === dateStr;

                    if (done) {
                      return (
                        <div
                          key={dateStr}
                          title={isFreePassDay ? '프리패스권으로 완료' : '과제 제출 완료'}
                          className={`relative flex h-12 flex-col items-center justify-center rounded-xl transition ${
                            isFreePassDay
                              ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-200/80 ring-2 ring-amber-300/60'
                              : 'bg-gradient-to-br from-[#18c2bd] to-emerald-500 text-white shadow-md shadow-emerald-200/80 ring-2 ring-[#18c2bd]/40'
                          }`}
                        >
                          <span className="text-xs font-extrabold leading-none">{dayNum}</span>
                          <span className="mt-0.5 inline-flex items-center gap-0.5 text-[9px] font-bold leading-none opacity-95">
                            {isFreePassDay ? (
                              'PASS'
                            ) : (
                              <>
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                                완료
                              </>
                            )}
                          </span>
                        </div>
                      );
                    }

                    return (
                      <button
                        key={dateStr}
                        type="button"
                        disabled={!canClickDate}
                        onClick={() => {
                          if (canClickDate) {
                            setConfirmPassDate(dateStr);
                            setErrorMsg(null);
                          }
                        }}
                        className={`relative flex h-12 flex-col items-center justify-center rounded-xl text-xs font-medium transition ${
                          isSelectedForPass
                            ? 'border-2 border-amber-500 bg-amber-100 text-amber-900 font-bold'
                            : hasPartialProgress
                              ? 'border-2 border-sky-300 bg-sky-50 text-sky-900 font-bold hover:border-amber-400 hover:bg-amber-50'
                              : canClickDate && freePassCount > 0
                                ? 'border border-dashed border-amber-300 bg-amber-50/40 text-neutral-700 hover:border-amber-500 hover:bg-amber-100/70 hover:text-amber-900 cursor-pointer'
                                : isToday
                                  ? 'border-2 border-[#18c2bd] bg-[#e6faf9]/60 text-[#0b7a76] font-bold'
                                  : canClickDate
                                    ? 'border border-neutral-100 bg-neutral-50/70 text-neutral-500 hover:border-neutral-300 hover:bg-neutral-100 cursor-pointer'
                                    : 'border border-neutral-100 bg-neutral-50/70 text-neutral-300'
                        }`}
                      >
                        <span className="leading-none">{dayNum}</span>
                        {hasPartialProgress ? (
                          <span className="mt-0.5 text-[9px] font-extrabold text-sky-600 leading-none">
                            {prog.percent}%
                          </span>
                        ) : hasZeroAssignment ? (
                          <span className="mt-0.5 text-[9px] font-semibold text-neutral-400 leading-none">
                            0%
                          </span>
                        ) : isToday ? (
                          <span className="mt-0.5 text-[8px] font-bold text-[#0f9f9a] leading-none">
                            오늘
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="mt-3 flex flex-wrap items-center justify-end gap-3 text-[11px] text-neutral-500">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#18c2bd] to-emerald-500" />
                    과제 완료
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-amber-400 to-orange-500" />
                    프리패스 완료
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full border-2 border-sky-300 bg-sky-50" />
                    진행 중(%)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full border border-neutral-300 bg-neutral-100" />
                    미완료
                  </span>
                </div>
              </div>

              {/* 10 / 20 / 30 Day Random Box Rewards */}
              <div className="space-y-2.5 pt-3 border-t border-neutral-100">
                <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-800">
                  <Gift className="h-4 w-4 text-[#0f9f9a]" />
                  이번 달 누적 완성 랜덤박스 보상
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {RANDOM_BOX_TIERS.map((r) => {
                    const unlocked = completedCount >= r.tier;
                    const openedRecord = openedBoxes.find(
                      (b) => b.monthKey === monthKey && b.tier === r.tier,
                    );
                    const isOpening = openingTier === r.tier;

                    if (openedRecord) {
                      return (
                        <div
                          key={r.tier}
                          className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-center"
                        >
                          <div className="text-[11px] font-bold text-emerald-700">
                            {r.title} · 오픈 완료
                          </div>
                          <div className="mt-1.5 text-xs font-extrabold text-neutral-900">
                            🎁 {openedRecord.label}
                          </div>
                          <div className="mt-1 text-[10px] font-semibold text-emerald-600">
                            획득 완료
                          </div>
                        </div>
                      );
                    }

                    if (unlocked) {
                      return (
                        <div
                          key={r.tier}
                          className={`rounded-2xl bg-gradient-to-br ${r.accent} p-3 text-center text-white shadow-md`}
                        >
                          <div className="text-[11px] font-bold opacity-90">{r.title} 달성!</div>
                          <div className="mt-1 text-xs font-extrabold">{r.mysteryLabel}</div>
                          {interactive ? (
                            <button
                              type="button"
                              disabled={Boolean(openingTier)}
                              onClick={() => handleOpenRandomBox(r.tier)}
                              className="mt-2 w-full rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-neutral-900 shadow-xs transition hover:bg-neutral-50 active:scale-[0.98] disabled:opacity-60"
                            >
                              {isOpening ? '여는 중...' : '🎁 랜덤박스 열기'}
                            </button>
                          ) : (
                            <div className="mt-2 rounded-xl bg-white/20 px-2.5 py-1 text-[10px] font-bold">
                              학생 오픈 대기 중
                            </div>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div
                        key={r.tier}
                        className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-center text-neutral-600"
                      >
                        <div className="text-[11px] font-semibold text-neutral-500">{r.title}</div>
                        <div className="mt-1 text-xs font-bold text-neutral-800">
                          {r.mysteryLabel}
                        </div>
                        <div className="mt-1.5 inline-block rounded-full bg-neutral-200/70 px-2 py-0.5 text-[10px] font-semibold text-neutral-600">
                          {r.tier - completedCount}일 남음
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Free Pass Summary in Gift Box */}
              <div className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 text-white">
                    <Zap className="h-5 w-5 fill-white" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-neutral-900">숙제 프리패스권</div>
                    <div className="text-xs text-neutral-600 mt-0.5">
                      미션 달력에서 미완료 날짜를 클릭해 사용할 수 있어요.
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-extrabold text-white">
                  {freePassCount}개 보유
                </span>
              </div>

              {/* Tuition Discount Coupons */}
              {coupons.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-neutral-200 py-10 text-center text-sm text-neutral-400">
                  아직 발급된 수업료 할인권이 없습니다.
                  <br />
                  30일 미션을 완성하고 랜덤박스를 열어보세요!
                </div>
              ) : (
                coupons.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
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
