'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Award,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  MessageSquareText,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { MissionCalendarModal } from '@/components/MissionCalendarModal';
import { ShadowingScheduleModal } from '@/components/ShadowingScheduleModal';
import { ScheduleNotificationBanner } from '@/components/ScheduleNotificationBanner';
import { ClassNotesViewer } from '@/components/ClassNotesViewer';
import { MissionComprehensiveReport } from '@/components/MissionReportVisuals';
import type { Assignment, FreeTalkReport, RewardCoupon, SessionUser } from '@/lib/types';

interface ParentReportsResponse {
  parent: SessionUser;
  student: { id: string; name: string; grade: string };
  today: string;
  todayAssignment: {
    id: string;
    date: string;
    title: string;
    status: string;
    completedRounds: number;
    targetRounds: number;
    startedAt?: string;
    completedAt?: string;
    parentFeedbackSent: boolean;
  } | null;
  sentReports: Assignment[];
  freeTalkReports?: FreeTalkReport[];
  missionDays?: string[];
  monthDaysCount: number;
  coupons: RewardCoupon[];
}

function formatKstTime(iso?: string): string {
  if (!iso) return '기록 없음';
  try {
    return new Date(iso).toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Seoul',
    });
  } catch {
    return iso;
  }
}

export default function ParentPage() {
  const router = useRouter();
  const [data, setData] = useState<ParentReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [shadowDatePickerOpen, setShadowDatePickerOpen] = useState(false);
  const [ftFilterDate, setFtFilterDate] = useState<string | null>(null);
  const [ftDatePickerOpen, setFtDatePickerOpen] = useState(false);
  const [showShadowingReport, setShowShadowingReport] = useState(false);
  const [showFreeTalkReport, setShowFreeTalkReport] = useState(false);

  useEffect(() => {
    fetch('/api/parent/reports')
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          router.push('/login');
          return;
        }
        const json = (await res.json()) as ParentReportsResponse;
        setData(json);
        if (json.sentReports && json.sentReports.length > 0) {
          setSelectedReportId(json.sentReports[0].id);
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Navbar user={null} />
        <div className="flex-1 flex items-center justify-center text-sm text-neutral-400">
          학부모 리포트를 불러오는 중...
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { parent, student, today, todayAssignment, sentReports, monthDaysCount, coupons } =
    data;
  const activeReport =
    sentReports.find((r) => r.id === selectedReportId) || sentReports[0] || null;

  const todayDone = todayAssignment?.status === 'completed';

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar user={parent} />

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 space-y-6">
        <ScheduleNotificationBanner role="parent" />

        {/* Header */}
        <section className="rounded-3xl border border-neutral-200 bg-white p-6 sm:p-7">
          <div className="text-[11px] font-semibold tracking-[0.14em] text-neutral-400 uppercase">
            PARENT REPORT
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div>
                <h1 className="font-serif-editorial text-2xl font-bold text-neutral-900">
                  {student.name} 학생 일일 학습 리포트
                </h1>
                <p className="text-xs text-neutral-500 mt-1">
                  {student.grade} · 기준일 {today}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScheduleModalOpen(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#18c2bd]/60 bg-[#e6faf9] px-3.5 py-1.5 text-xs font-semibold text-[#0b7a76] transition hover:bg-[#18c2bd] hover:text-white"
              >
                <Settings className="h-3.5 w-3.5" />
                과제설정
              </button>
            </div>
            <button
              type="button"
              onClick={() => setCalendarOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 text-xs font-semibold text-neutral-800 transition hover:border-[#18c2bd] hover:bg-[#e6faf9] hover:text-[#0b7a76]"
            >
              <CalendarCheck className="h-4 w-4 text-[#0f9f9a]" />
              이번 달 누적 {monthDaysCount}일 완수
            </button>
          </div>

          {/* Today Status Card */}
          <div className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                    todayDone
                      ? 'bg-emerald-600 text-white'
                      : 'border border-neutral-300 bg-white text-neutral-700'
                  }`}
                >
                  {todayDone && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {todayAssignment
                    ? todayDone
                      ? '오늘 과제 완료'
                      : todayAssignment.status === 'in_progress'
                        ? '오늘 과제 진행 중'
                        : '오늘 과제 미완료'
                    : '오늘 배정된 과제 없음'}
                </span>
                {todayAssignment && (
                  <span className="text-xs text-neutral-600">
                    ({todayAssignment.completedRounds}/{todayAssignment.targetRounds}회)
                  </span>
                )}
              </div>

              {todayAssignment && (
                <div className="flex items-center gap-3 text-xs text-neutral-600">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-neutral-400" />
                    과제 시작: <strong>{formatKstTime(todayAssignment.startedAt)}</strong>
                  </span>
                  {todayAssignment.completedAt && (
                    <span>
                      완료: <strong>{formatKstTime(todayAssignment.completedAt)}</strong>
                    </span>
                  )}
                </div>
              )}
            </div>

            {todayDone && !todayAssignment?.parentFeedbackSent && (
              <p className="mt-2.5 text-xs text-neutral-500">
                학생이 오늘 과제를 완료했습니다. 담당 강사님이 코멘트를 작성해 분석지를 발송하면 아래에서 바로 확인할 수 있습니다.
              </p>
            )}
          </div>

          {/* Discount Coupon Milestone */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
            <span>
              달성 혜택: 10일(5%) · 20일(10%) · 30일(20%) 수강료 할인
            </span>
            {coupons.length > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-neutral-900">
                <Award className="h-3.5 w-3.5" />
                보유 쿠폰 {coupons.filter((c) => !c.used).length}장
              </span>
            )}
          </div>
        </section>

        {/* Sent Analysis Reports */}
        <section className="space-y-4">
          <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="font-serif-editorial text-base sm:text-lg font-bold text-neutral-900">
                발송된 과제 분석 리포트
              </h2>
              <p className="text-xs text-neutral-500">
                {sentReports.length > 0
                  ? `최근 리포트: ${activeReport?.date || sentReports[0].date} (총 ${sentReports.length}건)`
                  : '아직 발송된 과제 분석지가 없습니다.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {showShadowingReport && sentReports.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShadowDatePickerOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#18c2bd]/50 bg-[#e6faf9] px-3.5 py-1.5 text-xs font-semibold text-[#0b7a76] transition hover:bg-[#18c2bd] hover:text-white"
                  >
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    {activeReport?.date || today} · 날짜별로 보기
                  </button>

                  {shadowDatePickerOpen && (
                    <div className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-xs -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl space-y-2 sm:absolute sm:left-auto sm:right-0 sm:top-10 sm:z-20 sm:w-72 sm:translate-x-0 sm:translate-y-0">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                        <span>날짜 선택</span>
                        <button
                          type="button"
                          onClick={() => setShadowDatePickerOpen(false)}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        type="date"
                        value={activeReport?.date || today}
                        onChange={(e) => {
                          const found = sentReports.find((r) => r.date === e.target.value);
                          if (found) setSelectedReportId(found.id);
                          setShadowDatePickerOpen(false);
                        }}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#18c2bd]"
                      />
                      <div className="pt-1">
                        <div className="text-[10px] font-semibold text-slate-400 mb-1.5">
                          발송된 분석지 날짜
                        </div>
                        <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                          {sentReports.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                setSelectedReportId(r.id);
                                setShadowDatePickerOpen(false);
                              }}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                                activeReport?.id === r.id
                                  ? 'bg-[#18c2bd] text-white'
                                  : 'bg-slate-100 text-slate-700 hover:bg-[#e6faf9]'
                              }`}
                            >
                              {r.date}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {sentReports.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowShadowingReport((v) => !v);
                    setShadowDatePickerOpen(false);
                  }}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    showShadowingReport
                      ? 'border border-neutral-200 bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                      : 'bg-[#18c2bd] text-white hover:bg-[#0f9f9a]'
                  }`}
                >
                  {showShadowingReport ? (
                    <>
                      접기
                      <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      보기
                      <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {showShadowingReport && activeReport && (
            <div className="rounded-3xl border border-neutral-200 bg-white p-6 sm:p-7 space-y-6">
              {/* Report Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-100 pb-5">
                <div>
                  <div className="text-xs font-semibold text-neutral-400">
                    {activeReport.date} 분석 리포트
                  </div>
                  <h3 className="font-serif-editorial text-xl font-bold text-neutral-900 mt-1">
                    {activeReport.title}
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-4 text-xs text-neutral-600">
                    <span>
                      과제 시작 시간:{' '}
                      <strong className="text-neutral-900">
                        {formatKstTime(activeReport.startedAt)}
                      </strong>
                    </span>
                    <span>
                      과제 완료 시간:{' '}
                      <strong className="text-neutral-900">
                        {formatKstTime(activeReport.completedAt)}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full sm:w-auto">
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-center">
                    <div className="text-[11px] text-neutral-500">엑센트</div>
                    <div className="text-lg font-bold text-neutral-900 tabular-nums">
                      {activeReport.overallAccent ?? activeReport.overallAccuracy ?? '-'}%
                    </div>
                  </div>
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-center">
                    <div className="text-[11px] text-neutral-500">발음</div>
                    <div className="text-lg font-bold text-neutral-900 tabular-nums">
                      {activeReport.overallAccuracy ?? '-'}%
                    </div>
                  </div>
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-center">
                    <div className="text-[11px] text-neutral-500">유창성</div>
                    <div className="text-lg font-bold text-neutral-900 tabular-nums">
                      {activeReport.overallFluency ?? '-'}%
                    </div>
                  </div>
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-center">
                    <div className="text-[11px] text-neutral-500">자신감</div>
                    <div className="text-lg font-bold text-neutral-900 tabular-nums">
                      {activeReport.overallConfidence ?? activeReport.overallFluency ?? '-'}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Summary 4-Area Analysis & Top 2 Highlights */}
              {activeReport.sentenceAnalyses && activeReport.sentenceAnalyses.length > 0 && (() => {
                const list = activeReport.sentenceAnalyses;
                const count = list.length;
                const avg = (vals: number[]) =>
                  Math.round(vals.reduce((a, b) => a + b, 0) / count);
                const avgAcc = activeReport.overallAccuracy ?? avg(list.map((s) => s.accuracy));
                const avgFlu = activeReport.overallFluency ?? avg(list.map((s) => s.fluency));
                const avgAccent =
                  activeReport.overallAccent ??
                  avg(list.map((s) => s.accent ?? Math.round((s.accuracy + s.fluency) / 2)));
                const avgConf =
                  activeReport.overallConfidence ??
                  avg(list.map((s) => s.confidence ?? Math.min(98, s.fluency + 2)));

                const scored = list.map((sa, idx) => ({
                  ...sa,
                  num: idx + 1,
                  score: Math.round((sa.accuracy + sa.fluency) / 2),
                }));
                const topBest = [...scored].sort((a, b) => b.score - a.score).slice(0, 2);
                const topBestIds = new Set(topBest.map((s) => s.sentenceId));
                const topNeeds = [...scored]
                  .sort((a, b) => a.score - b.score)
                  .filter((s) => !topBestIds.has(s.sentenceId))
                  .slice(0, 2);

                return (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-neutral-700 uppercase tracking-wider">
                        전체 4대 영역 평균 요약 (엑센트 · 발음 · 유창성 · 자신감)
                      </h4>
                      <span className="text-[11px] font-semibold text-neutral-400">
                        총 {count}문장
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-2xl border border-neutral-200 bg-neutral-50/50 p-4">
                      {[
                        { label: '엑센트', val: avgAccent },
                        { label: '발음', val: avgAcc },
                        { label: '유창성', val: avgFlu },
                        { label: '자신감', val: avgConf },
                      ].map((item) => (
                        <div key={item.label}>
                          <div className="flex justify-between text-[11px] text-neutral-600 mb-1">
                            <span>{item.label}</span>
                            <span className="font-bold text-neutral-900">{item.val}%</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-neutral-200">
                            <div
                              className="h-full rounded-full bg-[#18c2bd]"
                              style={{ width: `${item.val}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/70 p-3.5 space-y-1.5">
                        <div className="text-[11px] font-bold text-emerald-800">
                          잘한 문장 TOP 2
                        </div>
                        {topBest.map((sa) => (
                          <div
                            key={sa.sentenceId}
                            className="flex items-center justify-between gap-2 text-emerald-950"
                          >
                            <span className="truncate">
                              {sa.num}. {sa.english}
                            </span>
                            <span className="shrink-0 font-bold text-emerald-700 tabular-nums">
                              {sa.score}%
                            </span>
                          </div>
                        ))}
                      </div>

                      {topNeeds.length > 0 && (
                        <div className="rounded-2xl border border-amber-200/70 bg-amber-50/70 p-3.5 space-y-1.5">
                          <div className="text-[11px] font-bold text-amber-800">
                            집중 연습 문장 TOP 2
                          </div>
                          {topNeeds.map((sa) => (
                            <div
                              key={sa.sentenceId}
                              className="flex items-center justify-between gap-2 text-amber-950"
                            >
                              <span className="truncate">
                                {sa.num}. {sa.english}
                              </span>
                              <span className="shrink-0 font-bold text-amber-700 tabular-nums">
                                {sa.score}%
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* 3단계 일일미션 종합 성적표 & 6각형 레이더 차트 */}
              <MissionComprehensiveReport assignment={activeReport} />

              {/* 정밀분석코멘트 & (수업일 전송 시에만) 담당 강사 피드백 */}
              <div className="space-y-3 pt-2">
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50/60 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-900 mb-2">
                    <Sparkles className="h-4 w-4 text-[#0f9f9a]" />
                    정밀분석코멘트
                  </div>
                  <p className="text-xs leading-relaxed text-neutral-700 whitespace-pre-line">
                    {activeReport.aiComment || '정밀분석코멘트가 없습니다.'}
                  </p>
                </div>

                {activeReport.teacherComment?.trim() && (
                  <div className="rounded-2xl border border-[#18c2bd] bg-[#18c2bd] px-4 py-3.5 text-white">
                    <div className="flex items-center gap-1.5 text-xs font-bold mb-1.5">
                      <MessageSquareText className="h-4 w-4" />
                      담당 강사 수업 피드백
                    </div>
                    <p className="text-xs leading-relaxed text-white/95 whitespace-pre-line">
                      {activeReport.teacherComment.trim()}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
        {/* Sent Free Talking Reports */}
        {data.freeTalkReports && data.freeTalkReports.length > 0 && (() => {
          const activeFtDate = ftFilterDate || data.freeTalkReports[0].date;
          const visibleFt = data.freeTalkReports.filter((ft) => ft.date === activeFtDate);
          return (
            <section className="space-y-4">
              <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="font-serif-editorial text-base sm:text-lg font-bold text-neutral-900">
                    원어민 프리토킹 분석 리포트
                  </h2>
                  <p className="text-xs text-neutral-500">
                    최근 리포트: {data.freeTalkReports[0].date} · 종합 {data.freeTalkReports[0].overallScore}점 (총 {data.freeTalkReports.length}건)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {showFreeTalkReport && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setFtDatePickerOpen((v) => !v)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#18c2bd]/50 bg-[#e6faf9] px-3.5 py-1.5 text-xs font-semibold text-[#0b7a76] transition hover:bg-[#18c2bd] hover:text-white"
                      >
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        {activeFtDate} · 날짜별로 보기
                      </button>

                      {ftDatePickerOpen && (
                        <div className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-xs -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl space-y-2 sm:absolute sm:left-auto sm:right-0 sm:top-10 sm:z-20 sm:w-72 sm:translate-x-0 sm:translate-y-0">
                          <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                            <span>날짜 선택</span>
                            <button
                              type="button"
                              onClick={() => setFtDatePickerOpen(false)}
                              className="text-slate-400 hover:text-slate-700"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <input
                            type="date"
                            value={activeFtDate}
                            onChange={(e) => {
                              setFtFilterDate(e.target.value || activeFtDate);
                              setFtDatePickerOpen(false);
                            }}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#18c2bd]"
                          />
                          <div className="pt-1">
                            <div className="text-[10px] font-semibold text-slate-400 mb-1.5">
                              발송된 프리토킹 날짜
                            </div>
                            <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                              {Array.from(new Set(data.freeTalkReports.map((r) => r.date))).map((d) => (
                                <button
                                  key={d}
                                  type="button"
                                  onClick={() => {
                                    setFtFilterDate(d);
                                    setFtDatePickerOpen(false);
                                  }}
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                                    activeFtDate === d
                                      ? 'bg-[#18c2bd] text-white'
                                      : 'bg-slate-100 text-slate-700 hover:bg-[#e6faf9]'
                                  }`}
                                >
                                  {d}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowFreeTalkReport((v) => !v);
                      setFtDatePickerOpen(false);
                    }}
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold transition ${
                      showFreeTalkReport
                        ? 'border border-neutral-200 bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                        : 'bg-[#18c2bd] text-white hover:bg-[#0f9f9a]'
                    }`}
                  >
                    {showFreeTalkReport ? (
                      <>
                        접기
                        <ChevronUp className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        보기
                        <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>

              {showFreeTalkReport && (visibleFt.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-neutral-200 py-10 text-center text-sm text-neutral-400">
                  {activeFtDate}에 발송된 프리토킹 분석 리포트가 없습니다.
                </div>
              ) : (
                visibleFt.map((ft) => {
                  const diff =
                    ft.previousOverallScore !== undefined
                      ? ft.overallScore - ft.previousOverallScore
                      : null;
                  return (
                    <div
                      key={ft.id}
                      className="rounded-3xl border border-neutral-200 bg-white p-6 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-neutral-500">{ft.date}</span>
                          <span className="rounded-full bg-[#e6faf9] px-2.5 py-0.5 text-[11px] font-bold text-[#0b7a76]">
                            {ft.difficulty.toUpperCase()} · {ft.turnCount}턴 대화
                          </span>
                          {diff !== null && (
                            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                              이전 대비 {diff >= 0 ? `+${diff}점 향상` : `${diff}점`}
                            </span>
                          )}
                        </div>
                        <span className="text-base font-bold text-neutral-900">
                          종합 {ft.overallScore}점
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        {[
                          { label: '대답 속도', val: ft.scores.responseSpeed },
                          { label: '발음', val: ft.scores.pronunciation },
                          { label: '응용력', val: ft.scores.application },
                          { label: '단어 선택', val: ft.scores.vocabulary },
                          { label: '엑센트', val: ft.scores.accent },
                        ].map((bar) => (
                          <div
                            key={bar.label}
                            className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-2.5"
                          >
                            <div className="flex justify-between text-[11px] text-neutral-600 mb-1">
                              <span>{bar.label}</span>
                              <span className="font-bold text-neutral-900">{bar.val}</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
                              <div
                                className="h-full rounded-full bg-[#18c2bd]"
                                style={{ width: `${bar.val}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      <p className="rounded-2xl border border-neutral-200 bg-neutral-50/60 p-4 text-xs text-neutral-700 leading-relaxed">
                        {ft.summaryComment}
                      </p>
                    </div>
                  );
                })
              ))}
            </section>
          );
        })()}
        <ClassNotesViewer studentName={student.name} />
      </main>

      <MissionCalendarModal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        missionDays={data.missionDays || []}
        coupons={coupons}
        initialMonthKey={today.slice(0, 7)}
      />

      <ShadowingScheduleModal
        open={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        studentName={student.name}
      />
    </div>
  );
}
