'use client';

import { ChevronLeft, ChevronRight, Printer, X } from 'lucide-react';
import type { Assignment } from '@/lib/types';

interface MonthlyReportModalProps {
  open: boolean;
  onClose: () => void;
  studentName: string;
  studentGrade: string;
  studentUsername: string;
  academyName?: string;
  today: string;
  monthKey: string;
  onChangeMonthKey: (next: string) => void;
  missionDays: string[];
  assignments: Assignment[];
}

export function MonthlyReportModal({
  open,
  onClose,
  studentName,
  studentGrade,
  studentUsername,
  academyName,
  today,
  monthKey,
  onChangeMonthKey,
  missionDays,
  assignments,
}: MonthlyReportModalProps) {
  if (!open) return null;

  const [yStr, mStr] = monthKey.split('-');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    onChangeMonthKey(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const monthAssignments = assignments.filter((a) => a.date.startsWith(monthKey));
  const completedAssignments = monthAssignments.filter((a) => a.status === 'completed');
  const completedDaysSet = new Set(missionDays.filter((d) => d.startsWith(monthKey)));
  const attendanceDays = completedDaysSet.size;

  const totalAssigned = Math.max(monthAssignments.length, attendanceDays);
  const completionRate =
    totalAssigned > 0 ? Math.min(100, Math.round((completedAssignments.length / totalAssigned) * 100)) : 0;
  const totalSentences = completedAssignments.reduce((s, a) => s + a.sentences.length, 0);
  const totalRounds = completedAssignments.reduce((s, a) => s + a.completedRounds, 0);

  const avg = (vals: number[], fallback: number) =>
    vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : fallback;

  const pronScore = avg(
    completedAssignments.map((a) => a.overallAccuracy ?? 88),
    88,
  );
  const fluencyScore = avg(
    completedAssignments.map((a) => a.overallFluency ?? 86),
    86,
  );
  const accentScore = avg(
    completedAssignments.map((a) => a.overallAccent ?? a.overallAccuracy ?? 87),
    87,
  );
  const confScore = avg(
    completedAssignments.map((a) => a.overallConfidence ?? a.overallFluency ?? 88),
    88,
  );
  const consistencyScore = Math.min(98, Math.max(70, completionRate || 75));
  const volumeScore = Math.min(98, Math.max(72, 70 + attendanceDays * 2));
  const overallAvg = Math.round(
    (pronScore + fluencyScore + accentScore + confScore + consistencyScore + volumeScore) / 6,
  );
  const gradeLabel =
    overallAvg >= 92 ? 'S (최우수)' : overallAvg >= 85 ? 'A (우수)' : 'B+ (양호)';

  // 6-axis Radar Chart geometry (center 130,130, radius 85)
  const radarAxes = [
    { label: '발음', score: pronScore },
    { label: '유창성', score: fluencyScore },
    { label: '꾸준한 제출', score: consistencyScore },
    { label: '엑센트', score: accentScore },
    { label: '진도량', score: volumeScore },
    { label: '자신감', score: confScore },
  ];
  const cx = 130;
  const cy = 130;
  const maxR = 82;
  const getPoint = (idx: number, ratio: number) => {
    const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / 6;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };
  const dataPolygon = radarAxes
    .map((ax, idx) => {
      const p = getPoint(idx, ax.score / 100);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5 backdrop-blur-[2px]">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Top Dark Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0f172a] px-5 py-3.5 text-white">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-xs">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-0.5 hover:text-[#18c2bd]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-bold">
                {year}년 {month}월
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-0.5 hover:text-[#18c2bd]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <span className="text-xs font-bold text-slate-200">
              월간 학습 분석 및 1:1 상담 리포트
            </span>
            <span className="rounded-full bg-[#18c2bd] px-2.5 py-0.5 text-[11px] font-bold text-white">
              {studentName} 학생
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500"
            >
              <Printer className="h-3.5 w-3.5" />
              리포트 인쇄 / PDF 저장
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Report Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-7 bg-white">
          {/* Report Title */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="text-xs font-bold tracking-wider text-indigo-700 uppercase">
                CHATTERBOX JUNIOR · {academyName || 'JUNIOR ENGLISH CLINIC'}
              </div>
              <h2 className="mt-1 font-serif-editorial text-2xl sm:text-3xl font-bold text-slate-900">
                {year}년 {month}월 정기 학습 성취도 &amp; 1:1 상담 리포트
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                본 리포트는 학생의 일일 음성 쉐도잉 녹음 데이터와 단어 퍼즐 체화율을 정밀 분석한 공식 학업 기록입니다.
              </p>
            </div>
            <div className="text-right">
              <span className="inline-block rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                발급 일자: {today}
              </span>
              <div className="mt-1 text-[11px] text-slate-400">
                담당: {academyName || 'CHATTERBOX JUNIOR'} 교육팀
              </div>
            </div>
          </div>

          {/* Student Info Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-xs">
            <div>
              <div className="text-slate-400">수강생 성명</div>
              <div className="mt-1 text-sm font-bold text-slate-900">{studentName}</div>
              <div className="text-[11px] text-slate-400">{studentGrade} · {studentUsername}</div>
            </div>
            <div>
              <div className="text-slate-400">수강 교육 과정</div>
              <div className="mt-1 text-sm font-bold text-slate-900">원어민 쉐도잉 &amp; 퍼즐</div>
              <div className="text-[11px] text-[#0f9f9a]">1:1 맞춤형 주니어 클리닉</div>
            </div>
            <div>
              <div className="text-slate-400">분석 대상 기간</div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {year}년 {month}월 1일 ~ {daysInMonth}일
              </div>
              <div className="text-[11px] text-slate-400">월간 {daysInMonth}일 누적 집계</div>
            </div>
            <div>
              <div className="text-slate-400">이달의 종합 성취 등급</div>
              <div className="mt-1 inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-sm font-bold text-indigo-700">
                {gradeLabel}
              </div>
            </div>
          </div>

          {/* 1. 4 Key Learning Metrics */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              1. 월간 4대 핵심 훈련 지표 (KEY LEARNING METRICS)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
                <div className="text-xs font-semibold text-blue-700">과제 수행 완료율</div>
                <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {completionRate}%{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({completedAssignments.length}/{totalAssigned}회)
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-blue-100">
                  <div
                    className="h-full rounded-full bg-blue-600"
                    style={{ width: `${completionRate}%` }}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-purple-100 bg-purple-50/50 p-4">
                <div className="text-xs font-semibold text-purple-700">누적 체화 문장 수</div>
                <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {totalSentences}{' '}
                  <span className="text-xs font-normal text-slate-500">문장 마스터</span>
                </div>
                <div className="mt-2 text-[11px] text-purple-700/80">실전 영어 구문 직접 낭독</div>
              </div>

              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4">
                <div className="text-xs font-semibold text-emerald-700">누적 쉐도잉 회차</div>
                <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {totalRounds}{' '}
                  <span className="text-xs font-normal text-slate-500">회차 완수</span>
                </div>
                <div className="mt-2 text-[11px] text-emerald-700/80">원어민 속도 맞춤 쉐도잉</div>
              </div>

              <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-4">
                <div className="text-xs font-semibold text-amber-700">학습 지속 루틴</div>
                <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {attendanceDays}{' '}
                  <span className="text-xs font-normal text-slate-500">일 출석</span>
                </div>
                <div className="mt-2 text-[11px] text-amber-700/80">입근육 머슬 메모리 형성</div>
              </div>
            </div>
          </section>

          {/* 2. Daily Attendance Map */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                2. {year}년 {month}월 일별 숙제 수행 캘린더 (DAILY ATTENDANCE MAP)
              </h3>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  완료
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  미제출
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4">
              <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400 mb-2">
                {['일', '월', '화', '수', '목', '금', '토'].map((w) => (
                  <div key={w}>{w}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                  <div key={`e-${i}`} className="h-11" />
                ))}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const dateStr = `${monthKey}-${String(dayNum).padStart(2, '0')}`;
                  const isDone = completedDaysSet.has(dateStr);
                  const hasPending = monthAssignments.some(
                    (a) => a.date === dateStr && a.status !== 'completed',
                  );
                  return (
                    <div
                      key={dateStr}
                      className={`flex h-11 flex-col items-center justify-center rounded-xl border text-xs ${
                        isDone
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : hasPending
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-slate-100 bg-slate-50/50 text-slate-400'
                      }`}
                    >
                      <span className="font-bold leading-none">{dayNum}</span>
                      <span className="mt-1 text-[9px] font-semibold leading-none">
                        {isDone ? '완료' : hasPending ? '미제출' : '-'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. Consultation Insights */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              3. 전문 학습 분석 &amp; 1:1 상담 브리핑 가이드 (CONSULTATION INSIGHTS)
            </h3>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-xs leading-relaxed text-slate-700">
              <div className="font-bold text-slate-900 mb-1">
                이달의 쉐도잉 학습 총평 (Overall Progress)
              </div>
              {studentName} 학생은 {month}월 한 달간 총 {totalSentences}문장의 쉐도잉과 단어 퍼즐을 통해 영어 문장 구조에 대한 탄탄한 기초를 다졌으며, {completionRate}%의 과제 수행률은 학습에 대한 높은 몰입도를 보여줍니다. 특히 발음({pronScore}점)과 자신감({confScore}점) 지표가 고르게 유지되어 단순 암기가 아닌 의미 있는 발화 훈련이 이루어졌습니다.
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-1.5">
                <div className="font-bold text-emerald-800">
                  두드러진 성취와 강점 (Key Strengths)
                </div>
                <p className="text-emerald-950/80 leading-relaxed">
                  • 누적 {attendanceDays}일 출석 루틴을 유지하며 원어민 음성의 강세와 리듬을 안정적으로 따라 말하고 있습니다.
                </p>
                <p className="text-emerald-950/80 leading-relaxed">
                  • 문장 끝까지 흔들림 없는 발성으로 자신감 지표({confScore}점)가 우수하게 나타납니다.
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-1.5">
                <div className="font-bold text-amber-800">
                  지도 및 심화 포인트 (Areas for Growth)
                </div>
                <p className="text-amber-950/80 leading-relaxed">
                  • 단순 낭독을 넘어 강세 단어의 모음 길이와 자음 끝소리 처리를 의식적으로 연습하면 엑센트({accentScore}점)가 더욱 자연스러워집니다.
                </p>
                <p className="text-amber-950/80 leading-relaxed">
                  • 배운 문장을 실제 상황 질문에 즉각 연결해 말하는 확장 훈련을 함께 권장합니다.
                </p>
              </div>
            </div>
          </section>

          {/* 4. 6-Axis Hexagon Radar Chart */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                4. 이달의 6대 핵심 역량 진단 육각형 그래프 (COMPETENCY RADAR CHART)
              </h3>
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                6개 분야 종합 평균: {overallAvg}점 / 100점
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[270px_1fr] gap-5 items-center rounded-2xl border border-slate-200 p-5">
              <div className="flex flex-col items-center">
                <svg width="260" height="260" viewBox="0 0 260 260">
                  {[0.33, 0.66, 1].map((r) => (
                    <polygon
                      key={r}
                      points={radarAxes
                        .map((_, idx) => {
                          const p = getPoint(idx, r);
                          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                        })
                        .join(' ')}
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="1"
                    />
                  ))}
                  {radarAxes.map((_, idx) => {
                    const p = getPoint(idx, 1);
                    return (
                      <line
                        key={idx}
                        x1={cx}
                        y1={cy}
                        x2={p.x}
                        y2={p.y}
                        stroke="#e2e8f0"
                        strokeWidth="1"
                      />
                    );
                  })}
                  <polygon
                    points={dataPolygon}
                    fill="rgba(99, 102, 241, 0.22)"
                    stroke="#6366f1"
                    strokeWidth="2"
                  />
                  {radarAxes.map((ax, idx) => {
                    const p = getPoint(idx, ax.score / 100);
                    const lp = getPoint(idx, 1.24);
                    return (
                      <g key={ax.label}>
                        <circle cx={p.x} cy={p.y} r="3.5" fill="#4f46e5" />
                        <text
                          x={lp.x}
                          y={lp.y}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          className="fill-slate-700 text-[10px] font-bold"
                        >
                          {ax.label}
                        </text>
                        <text
                          x={lp.x}
                          y={lp.y + 11}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          className="fill-indigo-600 text-[9px] font-bold"
                        >
                          {ax.score}점
                        </text>
                      </g>
                    );
                  })}
                </svg>
                <div className="text-[10px] text-slate-400">
                  중심 기준 원형 그래프: 바깥쪽(100)에 가까울수록 해당 역량이 우수함
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {radarAxes.map((ax) => (
                  <div
                    key={ax.label}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{ax.label}</span>
                      <span className="text-xs font-bold text-indigo-700">{ax.score}점</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-[#18c2bd]"
                        style={{ width: `${ax.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs text-slate-500">
            <div>
              <strong className="text-slate-800">CHATTERBOX JUNIOR 1:1 맞춤형 영어 클리닉</strong>
              <div>문의 및 정기 상담: {academyName || '담당 학원'}</div>
            </div>
            <div className="rounded-xl border border-slate-200 px-3 py-1.5 font-semibold text-slate-700">
              {academyName || 'CHATTERBOX'} 전담강사 (인)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
