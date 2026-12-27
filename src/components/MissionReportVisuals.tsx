'use client';

import { useState } from 'react';
import { Award, CheckCircle2, ChevronDown, ChevronUp, Headphones, Mic, Puzzle } from 'lucide-react';
import { computeMissionGrade } from '@/lib/quiz-eval';
import type { Assignment, QuizHexagonScores } from '@/lib/types';

const AXES: { key: keyof QuizHexagonScores; label: string }[] = [
  { key: 'vocabulary', label: '단어' },
  { key: 'wordOrder', label: '어순' },
  { key: 'accent', label: '엑센트' },
  { key: 'speed', label: '속도' },
  { key: 'pronunciation', label: '발음' },
  { key: 'accuracy', label: '정확도' },
];

export function HexagonRadarChart({
  scores,
  size = 240,
}: {
  scores: QuizHexagonScores;
  size?: number;
}) {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.34;
  const labelRadius = size * 0.45;

  const getPoint = (idx: number, ratio: number, r = radius) => {
    const angle = (-90 + idx * 60) * (Math.PI / 180);
    return {
      x: cx + r * ratio * Math.cos(angle),
      y: cy + r * ratio * Math.sin(angle),
    };
  };

  const rings = [0.25, 0.5, 0.75, 1];
  const dataPoints = AXES.map((a, idx) =>
    getPoint(idx, Math.max(0.1, Math.min(1, (scores[a.key] ?? 0) / 100))),
  );
  const polygonPath = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="mx-auto w-full max-w-[260px] select-none"
      role="img"
      aria-label="6각형 영어 스피킹 능력 평가 그래프"
    >
      {/* Concentric hexagon grid */}
      {rings.map((ring) => {
        const pts = AXES.map((_, idx) => getPoint(idx, ring))
          .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
          .join(' ');
        return (
          <polygon
            key={ring}
            points={pts}
            fill={ring === 1 ? '#f8fafc' : 'none'}
            stroke="#e2e8f0"
            strokeWidth={ring === 1 ? 1.2 : 0.8}
          />
        );
      })}

      {/* Axis spokes */}
      {AXES.map((a, idx) => {
        const end = getPoint(idx, 1);
        return (
          <line
            key={a.key}
            x1={cx}
            y1={cy}
            x2={end.x}
            y2={end.y}
            stroke="#e2e8f0"
            strokeWidth={0.9}
          />
        );
      })}

      {/* Student score polygon */}
      <polygon
        points={polygonPath}
        fill="rgba(24, 194, 189, 0.25)"
        stroke="#0f9f9a"
        strokeWidth={2.2}
        strokeLinejoin="round"
      />

      {/* Vertex dots */}
      {dataPoints.map((p, idx) => (
        <circle
          key={AXES[idx].key}
          cx={p.x}
          cy={p.y}
          r={3.5}
          fill="#0f9f9a"
          stroke="#ffffff"
          strokeWidth={1.5}
        />
      ))}

      {/* Labels + scores */}
      {AXES.map((a, idx) => {
        const lp = getPoint(idx, 1, labelRadius);
        const val = scores[a.key] ?? 0;
        return (
          <g key={a.key}>
            <text
              x={lp.x}
              y={lp.y - 4}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="11"
              fontWeight="700"
              fill="#334155"
            >
              {a.label}
            </text>
            <text
              x={lp.x}
              y={lp.y + 10}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="10.5"
              fontWeight="800"
              fill="#0b7a76"
            >
              {val}점
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function MissionComprehensiveReport({
  assignment,
  compact = false,
}: {
  assignment: Assignment;
  compact?: boolean;
}) {
  const [showQuizDetails, setShowQuizDetails] = useState(false);

  const quiz = assignment.speakingQuiz;
  const hasShadowing =
    (assignment.sentenceAnalyses && assignment.sentenceAnalyses.length > 0) ||
    assignment.overallAccuracy !== undefined;
  const hasPuzzle =
    (assignment.puzzleCompletedRounds ?? 0) > 0 || assignment.puzzleAccuracy !== undefined;

  if (!quiz && !hasPuzzle) {
    return null;
  }

  const shadowAvg =
    assignment.overallAccuracy !== undefined && assignment.overallFluency !== undefined
      ? Math.round((assignment.overallAccuracy + assignment.overallFluency) / 2)
      : assignment.overallAccuracy ?? null;

  const gradeInfo = computeMissionGrade(assignment);

  return (
    <div className="space-y-4">
      {/* 1. 종합 등급 + 3단계 일일미션 한눈에 보는 표 */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#e6faf9]/70 px-4 py-3 border-b border-[#18c2bd]/20">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-[#0b7a76]" />
            <span className="text-xs font-bold text-slate-900">
              오늘의 3단계 일일미션 종합 성적표
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              종합 {gradeInfo.totalScore}점
            </span>
            <span className="rounded-full bg-[#18c2bd] px-2.5 py-0.5 text-xs font-extrabold text-white">
              {gradeInfo.grade} · {gradeInfo.label}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500">
                <th className="px-3.5 py-2.5 whitespace-nowrap">학습 단계</th>
                <th className="px-2.5 py-2.5 whitespace-nowrap text-center">상태</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap text-right">핵심 결과</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-3.5 py-2.5 font-semibold text-slate-800 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Headphones className="h-3.5 w-3.5 text-[#0f9f9a] shrink-0" />
                    1단계 · 쉐도잉
                  </span>
                </td>
                <td className="px-2.5 py-2.5 text-center whitespace-nowrap">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      hasShadowing
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {hasShadowing && <CheckCircle2 className="h-3 w-3 shrink-0" />}
                    {hasShadowing ? '완료' : '대기'}
                  </span>
                </td>
                <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                  {shadowAvg !== null ? `평균 ${shadowAvg}점` : '-'}
                </td>
              </tr>

              <tr>
                <td className="px-3.5 py-2.5 font-semibold text-slate-800 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Puzzle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    2단계 · 단어 퍼즐
                  </span>
                </td>
                <td className="px-2.5 py-2.5 text-center whitespace-nowrap">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      hasPuzzle
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {hasPuzzle && <CheckCircle2 className="h-3 w-3 shrink-0" />}
                    {hasPuzzle ? '완료' : '대기'}
                  </span>
                </td>
                <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                  {assignment.puzzleAccuracy !== undefined
                    ? `정답률 ${assignment.puzzleAccuracy}%`
                    : hasPuzzle
                      ? '완수'
                      : '-'}
                </td>
              </tr>

              <tr>
                <td className="px-3.5 py-2.5 font-semibold text-slate-800 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Mic className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                    3단계 · 10문제 테스트
                  </span>
                </td>
                <td className="px-2.5 py-2.5 text-center whitespace-nowrap">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      quiz
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {quiz && <CheckCircle2 className="h-3 w-3 shrink-0" />}
                    {quiz ? '완료' : '대기'}
                  </span>
                </td>
                <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                  {quiz
                    ? `${quiz.passedCount}/${quiz.totalQuestions}통과 · ${quiz.overallScore}점`
                    : '-'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. 6각형 레이더 차트 + 6대 영역 상세 바 */}
      {quiz && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-800">
              3단계 10문제 스피킹 테스트 · 6각형 능력 분석
            </h4>
            <span className="text-[11px] font-semibold text-[#0b7a76]">
              통과 {quiz.passedCount}/{quiz.totalQuestions}문항 · 평균 {quiz.overallScore}점
            </span>
          </div>

          <div
            className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2' : 'sm:grid-cols-2'} gap-4 items-center`}
          >
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3">
              <HexagonRadarChart scores={quiz.hexagon} size={240} />
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-2.5">
              {AXES.map((a) => {
                const val = quiz.hexagon[a.key];
                return (
                  <div key={a.key}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-700">{a.label}</span>
                      <span className="font-bold text-slate-900 tabular-nums">{val}점</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#18c2bd] transition-all"
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 10문제 상세 내역 접기/펼치기 */}
          {quiz.items && quiz.items.length > 0 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowQuizDetails((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-900"
              >
                {showQuizDetails ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                10문제 문항별 답변 내역 {showQuizDetails ? '접기' : '자세히 보기'}
              </button>

              {showQuizDetails && (
                <div className="mt-2.5 overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 font-bold">
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">한국어 문제 / 정답</th>
                        <th className="px-3 py-2">학생 대답</th>
                        <th className="px-3 py-2 text-right">점수</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {quiz.items.map((item, idx) => (
                        <tr key={`${item.sentenceId}-${idx}`}>
                          <td className="px-3 py-2 font-bold text-slate-400">{idx + 1}</td>
                          <td className="px-3 py-2">
                            <div className="font-semibold text-slate-800">{item.korean}</div>
                            <div className="text-[#0b7a76] font-medium">{item.targetEnglish}</div>
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {item.spokenEnglish || '(건너뜀)'}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 font-bold tabular-nums ${
                                item.passed
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {item.score}점
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
