'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Lock,
  Mic,
  RotateCcw,
  Send,
  SkipForward,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  aggregateSpeakingQuiz,
  evaluateQuizAnswer,
  type EvaluatedQuizAnswer,
} from '@/lib/quiz-eval';
import { speakNatural } from '@/lib/speech';
import { HexagonRadarChart } from '@/components/MissionReportVisuals';
import type { Assignment, SentenceItem, SpeakingQuizResult } from '@/lib/types';

function pickQuizSentences(sentences: SentenceItem[], count = 10): SentenceItem[] {
  const seenEn = new Set<string>();
  const seenKo = new Set<string>();
  const unique: SentenceItem[] = [];

  for (const s of sentences) {
    const enKey = s.english.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ');
    const koKey = s.korean.trim().replace(/\s+/g, ' ');
    if (!enKey || seenEn.has(enKey)) continue;
    if (koKey && seenKo.has(koKey)) continue;
    seenEn.add(enKey);
    if (koKey) seenKo.add(koKey);
    unique.push(s);
  }

  // Fisher-Yates shuffle so every session gets varied, guaranteed-unique sentences
  const shuffled = [...unique];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

export default function SpeakingQuizPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const assignmentId = params.id;

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [reviewPool, setReviewPool] = useState<SentenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const PASS_SCORE = 70;

  const [phase, setPhase] = useState<'intro' | 'testing' | 'review' | 'submitted'>('intro');
  const [questions, setQuestions] = useState<SentenceItem[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [evaluated, setEvaluated] = useState<EvaluatedQuizAnswer[]>([]);
  const [quizSummary, setQuizSummary] = useState<SpeakingQuizResult | null>(null);

  const [listening, setListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [lastFeedback, setLastFeedback] = useState<EvaluatedQuizAnswer | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [newlyIssuedCoupons, setNewlyIssuedCoupons] = useState<
    { id: string; title: string; code: string }[]
  >([]);

  const questionStartRef = useRef<number>(Date.now());
  const speechRecRef = useRef<{ stop: () => void; abort?: () => void } | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const manualStopRef = useRef<(() => void) | null>(null);
  const nextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopAudioAndMic = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (nextTimerRef.current) {
      clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    manualStopRef.current = null;
    setListening(false);
    setLiveTranscript('');
    try {
      speechRecRef.current?.abort?.();
      speechRecRef.current?.stop();
    } catch {}
    speechRecRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/assignments/${assignmentId}`)
      .then(async (res) => {
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        if (active && data.assignment) {
          const hw = data.assignment as Assignment;
          setAssignment(hw);
          const reviewList = (data.reviewSentences as SentenceItem[] | undefined) || [];
          setReviewPool(reviewList);
          const pickedReviews = pickQuizSentences(reviewList, 3);
          const mainCount = Math.max(1, 10 - pickedReviews.length);
          const mainPicked = pickQuizSentences(hw.sentences, mainCount);
          setQuestions(pickQuizSentences([...mainPicked, ...pickedReviews], 10));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      stopAudioAndMic();
    };
  }, [assignmentId, router, stopAudioAndMic]);

  const speakKorean = useCallback((text: string, onEnd?: () => void) => {
    speakNatural(text, 'ko-KR', { rate: 0.96, pitch: 1.03, onEnd });
  }, []);

  const currentQuestion = questions[qIdx] || null;

  const recordAnswerAndAdvance = useCallback(
    (spokenText: string) => {
      if (!currentQuestion) return;
      const elapsedSec = (Date.now() - questionStartRef.current) / 1000;
      const ev = evaluateQuizAnswer(
        currentQuestion.id,
        currentQuestion.korean,
        currentQuestion.english,
        spokenText,
        elapsedSec,
      );
      setLastFeedback(ev);
      const nextEvaluated = [...evaluated, ev];
      setEvaluated(nextEvaluated);

      nextTimerRef.current = setTimeout(() => {
        setLastFeedback(null);
        if (qIdx + 1 < questions.length) {
          setQIdx((i) => i + 1);
        } else {
          const summary = aggregateSpeakingQuiz(nextEvaluated);
          setQuizSummary(summary);
          setPhase('review');
        }
      }, 1700);
    },
    [currentQuestion, evaluated, qIdx, questions.length],
  );

  const startListeningAnswer = useCallback(() => {
    interface SpeechRecResultItem {
      transcript: string;
    }
    interface SpeechRecResult extends ArrayLike<SpeechRecResultItem> {
      isFinal?: boolean;
    }
    interface SpeechRecInstance {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<SpeechRecResult> }) => void;
      onend: () => void;
      onerror: (e: { error?: string }) => void;
      start: () => void;
      stop: () => void;
      abort?: () => void;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      alert('이 브라우저에서는 음성 인식이 지원되지 않습니다. 크롬 브라우저를 이용해 주세요.');
      return;
    }

    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    try {
      speechRecRef.current?.abort?.();
      speechRecRef.current?.stop();
    } catch {}

    const SILENCE_MS = 2500;
    let accumulatedFinal = '';
    let latestInterim = '';
    let finalized = false;

    const getCombined = () =>
      [accumulatedFinal.trim(), latestInterim.trim()].filter(Boolean).join(' ').trim();

    const finish = () => {
      if (finalized) return;
      finalized = true;
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      manualStopRef.current = null;
      setListening(false);
      const spoken = getCombined();
      setLiveTranscript('');
      try {
        speechRecRef.current?.stop();
      } catch {}
      speechRecRef.current = null;
      if (spoken) {
        recordAnswerAndAdvance(spoken);
      }
    };

    const scheduleFinish = () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(finish, SILENCE_MS);
    };

    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event) => {
        if (finalized) return;
        let sFinal = '';
        let sInterim = '';
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const piece = (res?.[0]?.transcript || '').trim();
          if (!piece) continue;
          if (res.isFinal) sFinal = sFinal ? `${sFinal} ${piece}` : piece;
          else sInterim = sInterim ? `${sInterim} ${piece}` : piece;
        }
        if (sFinal) accumulatedFinal = sFinal;
        latestInterim = sInterim;
        const combined = getCombined();
        if (combined) {
          setLiveTranscript(combined);
          scheduleFinish();
        }
      };

      rec.onerror = (e) => {
        if (finalized) return;
        if (e?.error === 'no-speech' || e?.error === 'aborted') return;
        finish();
      };

      rec.onend = () => {
        if (finalized) return;
        const combined = getCombined();
        if (combined) {
          finish();
        } else {
          finalized = true;
          manualStopRef.current = null;
          setListening(false);
          setLiveTranscript('');
        }
      };

      rec.start();
      speechRecRef.current = rec;
      manualStopRef.current = finish;
      setListening(true);
      setLiveTranscript('');
    } catch {
      setListening(false);
    }
  }, [recordAnswerAndAdvance]);

  // Automatically read Korean prompt and open mic when moving to a new question
  useEffect(() => {
    if (phase !== 'testing' || !currentQuestion || lastFeedback) return;
    questionStartRef.current = Date.now();
    speakKorean(currentQuestion.korean, () => {
      questionStartRef.current = Date.now();
      startListeningAnswer();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, qIdx]);

  const handleStartTest = () => {
    setEvaluated([]);
    setQIdx(0);
    setLastFeedback(null);
    setQuizSummary(null);
    setSubmitError(null);
    setPhase('testing');
  };

  const handleRetryTest = () => {
    stopAudioAndMic();
    if (assignment) {
      const pickedReviews = pickQuizSentences(reviewPool, 3);
      const mainCount = Math.max(1, 10 - pickedReviews.length);
      const mainPicked = pickQuizSentences(assignment.sentences, mainCount);
      setQuestions(pickQuizSentences([...mainPicked, ...pickedReviews], 10));
    }
    setEvaluated([]);
    setQIdx(0);
    setLastFeedback(null);
    setQuizSummary(null);
    setSubmitError(null);
    setPhase('testing');
  };

  const handleSkipQuestion = () => {
    stopAudioAndMic();
    recordAnswerAndAdvance('');
  };

  const handleFinalSubmit = async () => {
    if (!quizSummary) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/assignments/${assignmentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'complete_quiz',
          speakingQuiz: quizSummary,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.assignment) setAssignment(data.assignment);
        if (data.newlyIssuedCoupons) setNewlyIssuedCoupons(data.newlyIssuedCoupons);
        setPhase('submitted');
      } else {
        const errData = await res.json().catch(() => null);
        setSubmitError(
          errData?.error || '숙제 제출 저장 중 오류가 발생했습니다. 아래 버튼을 다시 눌러 주세요.',
        );
      }
    } catch {
      setSubmitError('네트워크 연결이 잠시 불안정합니다. 숙제 제출 버튼을 다시 눌러 주세요.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">
        테스트를 준비하는 중...
      </div>
    );
  }

  if (!assignment || questions.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm text-slate-600">과제 문장을 찾을 수 없습니다.</p>
        <Link href="/homeworks" className="text-xs font-bold text-[#0f9f9a] underline">
          과제 목록으로 돌아가기
        </Link>
      </div>
    );
  }

  const puzzleDone =
    (assignment.puzzleCompletedRounds ?? 0) > 0 || assignment.puzzleAccuracy !== undefined;

  if (!puzzleDone) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-sm w-full rounded-3xl border border-slate-200 bg-white p-7 space-y-4 shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            2단계 단어 퍼즐을 먼저 완료해 주세요!
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            일일미션은 <strong>1단계 쉐도잉 → 2단계 단어 퍼즐 → 3단계 10문제 테스트</strong> 순서로
            진행됩니다.
          </p>
          <Link
            href={`/puzzle/${assignment.id}`}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#18c2bd] py-3 text-sm font-bold text-white hover:bg-[#0f9f9a]"
          >
            2단계 단어 퍼즐로 이동
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-5">
          <Link
            href="/homeworks"
            onClick={stopAudioAndMic}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            과제 목록
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6faf9] px-3 py-1 text-xs font-bold text-[#0b7a76]">
            <Mic className="h-3.5 w-3.5" />
            3단계 · 10문제 묻고 답하기 테스트
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8 space-y-6">
        {phase === 'intro' && (
          <section className="rounded-3xl border border-slate-200 bg-white p-7 text-center space-y-5 shadow-xs">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#e6faf9] text-[#0f9f9a]">
              <Sparkles className="h-8 w-8" />
            </div>
            <div className="space-y-2">
              <span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] font-bold text-white">
                일일미션 마지막 3단계
              </span>
              <h1 className="font-serif-editorial text-2xl font-bold text-slate-900">
                10문제 묻고 답하기 테스트
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                AI가 오늘 배운 문장을 <strong>한국어로 읽어주면</strong>, 영어로 대답해 보세요!
                <br />
                <strong>{PASS_SCORE}점 이상</strong>을 받아야 통과 및 숙제 제출이 가능하며,{' '}
                {PASS_SCORE}점 미만이면 통과할 때까지 재시험을 보게 됩니다.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs">
              <div>
                <div className="text-slate-400">문제 수</div>
                <div className="mt-0.5 font-bold text-slate-900">{questions.length}문항</div>
              </div>
              <div>
                <div className="text-slate-400">통과 기준</div>
                <div className="mt-0.5 font-bold text-[#0b7a76]">{PASS_SCORE}점 이상</div>
              </div>
              <div>
                <div className="text-slate-400">진행 방식</div>
                <div className="mt-0.5 font-bold text-slate-900">한글 듣기 → 영어 말하기</div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartTest}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#18c2bd] py-3.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#0f9f9a]"
            >
              <Mic className="h-4 w-4" />
              10문제 테스트 시작하기
              <ArrowRight className="h-4 w-4" />
            </button>
          </section>
        )}

        {phase === 'testing' && currentQuestion && (
          <div className="space-y-5">
            {/* Progress */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-[#0b7a76]">AI 한글 질문 → 영어로 대답하기</span>
                <span className="text-slate-700 tabular-nums">
                  문제 {qIdx + 1} / {questions.length}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#18c2bd] transition-all duration-300"
                  style={{ width: `${((qIdx + 1) / questions.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Korean Question Card */}
            <section
              className={`rounded-3xl border p-6 text-center space-y-4 transition ${
                lastFeedback
                  ? lastFeedback.result.passed
                    ? 'border-emerald-300 bg-emerald-50/60'
                    : 'border-amber-300 bg-amber-50/60'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
                  한국어로 듣고 영어로 말해보세요
                </span>
                <button
                  type="button"
                  disabled={Boolean(lastFeedback)}
                  onClick={() => speakKorean(currentQuestion.korean)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#18c2bd] hover:text-[#0b7a76] disabled:opacity-40"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  다시 듣기
                </button>
              </div>

              <p className="font-serif-editorial text-2xl sm:text-3xl font-bold text-slate-900 py-3 break-keep">
                &ldquo;{currentQuestion.korean}&rdquo;
              </p>

              {lastFeedback && (
                <div className="rounded-2xl bg-white border border-slate-200/80 p-4 text-left space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        lastFeedback.result.passed ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {lastFeedback.result.passed ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" /> 잘했어요!
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" /> 정답을 확인해 보세요!
                        </>
                      )}
                    </span>
                    <span className="rounded-full bg-[#e6faf9] px-2.5 py-0.5 font-extrabold text-[#0b7a76]">
                      {lastFeedback.result.score}점
                    </span>
                  </div>
                  <div className="text-slate-600">
                    내 대답:{' '}
                    <strong className="text-slate-900">
                      {lastFeedback.result.spokenEnglish || '(건너뜀)'}
                    </strong>
                  </div>
                  <div className="text-[#0b7a76]">
                    정답 영어: <strong>{lastFeedback.result.targetEnglish}</strong>
                  </div>
                </div>
              )}
            </section>

            {/* Mic Controls */}
            {!lastFeedback && (
              <section className="rounded-3xl border border-slate-200 bg-white p-5 flex flex-col items-center gap-3">
                {listening && liveTranscript && (
                  <div className="rounded-xl border border-[#18c2bd]/40 bg-[#e6faf9] px-4 py-2 text-sm font-bold text-[#0b7a76] text-center">
                    &ldquo;{liveTranscript}&rdquo;
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (listening && manualStopRef.current) {
                      manualStopRef.current();
                    } else {
                      startListeningAnswer();
                    }
                  }}
                  className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-xs sm:text-sm font-bold text-center transition ${
                    listening
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'bg-[#18c2bd] text-white hover:bg-[#0f9f9a]'
                  }`}
                >
                  <Mic className="h-4 w-4 shrink-0" />
                  <span>
                    {listening
                      ? '듣고 있어요! 말 끝나면 자동 제출 (누르면 바로 제출)'
                      : '마이크 누르고 영어로 대답하기'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleSkipQuestion}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-slate-700 pt-1"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  잘 모르겠어요 (다음 문제로 넘어가기)
                </button>
              </section>
            )}
          </div>
        )}

        {phase === 'review' && quizSummary && (() => {
          const isPassed = quizSummary.overallScore >= PASS_SCORE;
          return (
            <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 space-y-5 shadow-xs">
              <div className="text-center space-y-1.5">
                <span
                  className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                    isPassed
                      ? 'bg-[#e6faf9] text-[#0b7a76]'
                      : 'bg-rose-50 text-rose-600 border border-rose-200'
                  }`}
                >
                  {isPassed
                    ? `테스트 통과! (${PASS_SCORE}점 이상 달성)`
                    : `${PASS_SCORE}점 미만 · 재시험이 필요해요!`}
                </span>
                <h1 className="font-serif-editorial text-2xl font-bold text-slate-900">
                  6각형 스피킹 능력 분석 결과
                </h1>
                <p className="text-xs text-slate-500">
                  통과 {quizSummary.passedCount}/{quizSummary.totalQuestions}문항 · 종합{' '}
                  <strong className={isPassed ? 'text-[#0b7a76]' : 'text-rose-600'}>
                    {quizSummary.overallScore}점
                  </strong>{' '}
                  (통과 기준 {PASS_SCORE}점)
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4">
                <HexagonRadarChart scores={quizSummary.hexagon} size={250} />
              </div>

              {!isPassed && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-3.5 text-center space-y-1">
                  <div className="text-xs font-bold text-rose-700">
                    아쉬워요! {PASS_SCORE}점 이상을 받아야 숙제 제출이 가능해요.
                  </div>
                  <p className="text-[11px] text-rose-600">
                    이번 점수는 <strong>{quizSummary.overallScore}점</strong>입니다. 다시 집중해서 10문제 재시험에 도전해 보세요!
                  </p>
                </div>
              )}

              {submitError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                  {submitError}
                </div>
              )}

              {isPassed ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleFinalSubmit}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#18c2bd] py-4 text-sm font-bold text-white shadow-xs transition hover:bg-[#0f9f9a] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? '제출 중...' : '숙제 제출'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRetryTest}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-rose-500 py-4 text-sm font-bold text-white shadow-xs transition hover:bg-rose-600"
                >
                  <RotateCcw className="h-4 w-4" />
                  10문제 재시험 보기 ({PASS_SCORE}점 이상 도전!)
                </button>
              )}
            </section>
          );
        })()}

        {phase === 'submitted' && quizSummary && (
          <section className="rounded-3xl border border-emerald-200 bg-white p-7 text-center space-y-5 shadow-xs">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#18c2bd] text-white">
              <Award className="h-8 w-8" />
            </div>

            <div className="space-y-1.5">
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                오늘의 3단계 일일미션 완수!
              </span>
              <h1 className="font-serif-editorial text-2xl font-bold text-slate-900">
                숙제 제출 &amp; 학부모 리포트 전송 완료!
              </h1>
              <p className="text-sm text-slate-500">
                쉐도잉 녹음 + 단어 퍼즐 + 10문제 6각형 테스트 결과가 AI 종합 분석과 함께 학부모님께
                바로 전송되었습니다.
              </p>
            </div>

            {newlyIssuedCoupons.length > 0 && (
              <div className="space-y-2">
                {newlyIssuedCoupons.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-[#18c2bd] px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    <Award className="h-4 w-4 shrink-0" />
                    축하합니다! {c.title}이 발급되었습니다. ({c.code})
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
              <HexagonRadarChart scores={quizSummary.hexagon} size={230} />
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Link
                href="/homeworks"
                className="flex-1 rounded-full bg-slate-900 py-3 text-sm font-bold text-white hover:bg-slate-800"
              >
                과제 목록으로 이동
              </Link>
              <Link
                href="/"
                className="flex-1 rounded-full border border-slate-200 bg-white py-3 text-sm font-bold text-slate-700 hover:border-slate-400"
              >
                홈으로 이동
              </Link>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
