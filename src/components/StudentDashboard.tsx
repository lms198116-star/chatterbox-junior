'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  MessageCircle,
  MessageSquare,
  X,
} from 'lucide-react';
import { Navbar } from './Navbar';
import { MissionCalendarModal } from './MissionCalendarModal';
import { ScheduleNotificationBanner } from './ScheduleNotificationBanner';
import { ClassNotesViewer } from './ClassNotesViewer';
import type {
  Assignment,
  DailyMissionProgress,
  ProgressNote,
  RandomBoxRecord,
  RewardCoupon,
  SessionUser,
} from '@/lib/types';

interface StudentDashboardProps {
  user: SessionUser | null;
  today: string;
  todayAssignment: Assignment | null;
  missionDays: string[];
  coupons: RewardCoupon[];
  notes: ProgressNote[];
  freePassCount?: number;
  freePassUsedDays?: string[];
  openedRandomBoxes?: RandomBoxRecord[];
  dailyProgress?: Record<string, DailyMissionProgress>;
}

export function StudentDashboard({
  user,
  today,
  todayAssignment,
  missionDays: initialMissionDays,
  coupons: initialCoupons,
  notes,
  freePassCount: initialFreePassCount = 0,
  freePassUsedDays: initialFreePassUsedDays = [],
  openedRandomBoxes: initialOpenedRandomBoxes = [],
  dailyProgress = {},
}: StudentDashboardProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [talkOpen, setTalkOpen] = useState(false);
  const [missionDays, setMissionDays] = useState<string[]>(initialMissionDays);
  const [coupons, setCoupons] = useState<RewardCoupon[]>(initialCoupons);
  const [freePassCount, setFreePassCount] = useState<number>(initialFreePassCount);
  const [freePassUsedDays, setFreePassUsedDays] = useState<string[]>(initialFreePassUsedDays);
  const [openedRandomBoxes, setOpenedRandomBoxes] = useState<RandomBoxRecord[]>(initialOpenedRandomBoxes);

  const monthKey = today.slice(0, 7);
  const monthDaysCount = new Set(missionDays.filter((d) => d.startsWith(monthKey))).size;

  const isCompletedToday = todayAssignment?.status === 'completed';
  const completedRounds = todayAssignment?.completedRounds ?? 0;
  const targetRounds = todayAssignment?.targetRounds ?? 2;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} />

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8 space-y-5">
        {user && (
          <ScheduleNotificationBanner
            role="student"
            studyHref={todayAssignment ? `/study/${todayAssignment.id}` : '/homeworks'}
          />
        )}

        {/* Hero Card */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-xs">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold tracking-[0.14em] text-[#0f9f9a] uppercase">
                CHATTERBOX JUNIOR
              </div>
              {user ? (
                <div className="mt-2 flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-2xl font-bold text-slate-900">
                    {user.name} 학생
                  </h1>
                  <button
                    onClick={() => setTalkOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#18c2bd]/40 bg-[#e6faf9] px-3 py-1 text-xs font-semibold text-[#0b7a76] transition hover:bg-[#18c2bd] hover:text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    톡톡
                  </button>
                </div>
              ) : (
                <h1 className="text-2xl font-bold text-slate-900 mt-2">
                  오늘의 영어 쉐도잉 미션
                </h1>
              )}
            </div>
          </div>

          {/* Mission Calendar Bar */}
          <div className="mt-6 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 whitespace-nowrap">
                <Calendar className="h-4 w-4 shrink-0 text-[#0f9f9a]" />
                <span>나의 미션 수행 달력</span>
              </div>
              <button
                onClick={() => setCalendarOpen(true)}
                className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#0f9f9a] hover:text-[#0b7a76] transition"
              >
                달력 &amp; 선물함 열기
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#18c2bd] transition-all"
                  style={{ width: `${Math.min(100, Math.round((monthDaysCount / 30) * 100))}%` }}
                />
              </div>
              <span className="text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap">
                {monthDaysCount} / 30일
              </span>
            </div>
          </div>
        </section>

        {/* Daily Mission Card */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-xs">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#e6faf9] text-[#0f9f9a]">
              {isCompletedToday ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              ) : (
                <ClipboardList className="h-6 w-6" />
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-slate-900">
                  일일미션 및 과제보기
                </h2>
                {user && todayAssignment && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isCompletedToday
                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    {isCompletedToday ? '오늘 완료' : '진행 전'}
                  </span>
                )}
              </div>

              {user ? (
                todayAssignment ? (
                  <p className="mt-1 text-sm text-slate-600">
                    오늘 목표: 쉐도잉 {targetRounds}회 ({completedRounds}/{targetRounds}회 완료)
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-slate-500">
                    오늘 배정된 새로운 과제가 없습니다. 과제 목록에서 지난 과제를 복습할 수 있어요.
                  </p>
                )
              ) : (
                <p className="mt-1 text-sm text-slate-500">
                  로그인하고 오늘의 영어 쉐도잉 미션을 시작해 보세요.
                </p>
              )}
            </div>
          </div>

          <div className="mt-5">
            {user ? (
              <Link
                href="/homeworks"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#18c2bd] py-3.5 text-sm font-semibold text-white transition hover:bg-[#0f9f9a]"
              >
                {isCompletedToday ? '과제 다시 보기' : '과제 시작하기'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <Link
                href="/login"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#18c2bd] py-3.5 text-sm font-semibold text-white transition hover:bg-[#0f9f9a]"
              >
                로그인하고 과제 시작하기
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </section>

        {/* Native Free Talking Card */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-xs">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#e6faf9] text-[#0f9f9a]">
              <MessageSquare className="h-6 w-6" />
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-bold text-slate-900 break-keep">원어민 프리토킹</h2>
              <p className="mt-1 text-sm text-slate-600 break-keep">
                쉐도잉으로 배운 문장을 바탕으로 AI 원어민 선생님과 자유롭게 영어로 대화해 보세요.
              </p>
            </div>
          </div>

          <div className="mt-5">
            <Link
              href={user ? '/freetalking' : '/login'}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-[#18c2bd] bg-[#e6faf9] py-3.5 text-sm font-semibold text-[#0b7a76] transition hover:bg-[#18c2bd] hover:text-white"
            >
              원어민 프리토킹 시작하기
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {user && <ClassNotesViewer studentName={user.name} />}
      </main>

      <MissionCalendarModal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        missionDays={missionDays}
        coupons={coupons}
        initialMonthKey={monthKey}
        today={today}
        freePassCount={freePassCount}
        freePassUsedDays={freePassUsedDays}
        openedRandomBoxes={openedRandomBoxes}
        dailyProgress={dailyProgress}
        interactive={Boolean(user)}
        onRewardsUpdated={(payload) => {
          if (payload.missionDays) setMissionDays(payload.missionDays);
          if (payload.coupons) setCoupons(payload.coupons);
          if (typeof payload.freePassCount === 'number') setFreePassCount(payload.freePassCount);
          if (payload.freePassUsedDays) setFreePassUsedDays(payload.freePassUsedDays);
          if (payload.openedRandomBoxes) setOpenedRandomBoxes(payload.openedRandomBoxes);
        }}
      />

      {/* 톡톡 Modal */}
      {talkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <h3 className="font-serif-editorial text-lg font-bold text-neutral-900">
                선생님 톡톡 메모
              </h3>
              <button
                onClick={() => setTalkOpen(false)}
                className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 max-h-72 overflow-y-auto">
              {notes.length === 0 ? (
                <p className="text-sm text-neutral-400 py-6 text-center">
                  아직 선생님이 남긴 메모가 없습니다.
                </p>
              ) : (
                notes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5"
                  >
                    <div className="flex items-center justify-between text-[11px] text-neutral-400 mb-1">
                      <span className="font-semibold text-neutral-700">{n.authorName}</span>
                      <span>{n.createdAt.slice(0, 10)}</span>
                    </div>
                    <p className="text-sm text-neutral-800 leading-relaxed">{n.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
