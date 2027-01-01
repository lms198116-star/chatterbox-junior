'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Headphones,
  Lock,
  Mic,
  Puzzle,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import type { Assignment, SentenceItem } from '@/lib/types';

interface ChunkTile {
  id: string;
  text: string;
}

function splitSentenceIntoChunks(english: string): string[] {
  const cleaned = english
    .replace(/^\s*\d+[\.\)]\s*/, '')
    .replace(/\.+$/g, '')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length <= 5) return words;
  // Group into up to 5 natural chunks so junior learners can tap cleanly
  const targetChunks = 5;
  const chunkSize = Math.ceil(words.length / targetChunks);
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(' '));
  }
  return chunks;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildBankForSentence(
  sentence: SentenceItem,
): { targetChunks: string[]; bank: ChunkTile[] } {
  const targetChunks = splitSentenceIntoChunks(sentence.english);
  const bank = shuffleArray(targetChunks).map((text, idx) => ({
    id: `${sentence.id}-tile-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    text,
  }));

  return { targetChunks, bank };
}

export default function PuzzleGamePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const assignmentId = params.id;

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [loading, setLoading] = useState(true);

  const [stage, setStage] = useState<'round1' | 'retry_intro' | 'round2' | 'done'>('round1');
  const [queue, setQueue] = useState<SentenceItem[]>([]);
  const [queueIdx, setQueueIdx] = useState(0);
  const [missedQueue, setMissedQueue] = useState<SentenceItem[]>([]);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);

  const [placed, setPlaced] = useState<ChunkTile[]>([]);
  const [timeLeft, setTimeLeft] = useState(20);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | 'timeout' | null>(null);
  const [newlyIssuedCoupons, setNewlyIssuedCoupons] = useState<
    { id: string; title: string; code: string }[]
  >([]);

  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
          let restored = false;
          try {
            const saved = localStorage.getItem(`chatter_j_puzzle_${assignmentId}`);
            if (saved) {
              const parsed = JSON.parse(saved) as {
                stage?: 'round1' | 'retry_intro' | 'round2';
                queue?: SentenceItem[];
                queueIdx?: number;
                missedQueue?: SentenceItem[];
                firstTryCorrect?: number;
              };
              if (parsed.stage && parsed.queue && parsed.queue.length > 0) {
                setStage(parsed.stage);
                setQueue(parsed.queue);
                setQueueIdx(Math.min(parsed.queueIdx ?? 0, parsed.queue.length - 1));
                setMissedQueue(parsed.missedQueue ?? []);
                setFirstTryCorrect(parsed.firstTryCorrect ?? 0);
                restored = true;
              }
            }
          } catch {}
          if (!restored) {
            const reviewList = (data.reviewSentences as SentenceItem[] | undefined) || [];
            const pickedReviews = shuffleArray(reviewList).slice(0, 4);
            const mainSlots = Math.max(1, 20 - pickedReviews.length);
            const mainPicked = shuffleArray(hw.sentences).slice(0, mainSlots);
            setQueue(shuffleArray([...mainPicked, ...pickedReviews]));
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [assignmentId, router]);

  useEffect(() => {
    if (!assignment || stage === 'done' || queue.length === 0) return;
    try {
      localStorage.setItem(
        `chatter_j_puzzle_${assignmentId}`,
        JSON.stringify({ stage, queue, queueIdx, missedQueue, firstTryCorrect }),
      );
    } catch {}
  }, [assignment, assignmentId, stage, queue, queueIdx, missedQueue, firstTryCorrect]);

  const currentSentence = queue[queueIdx] || null;

  const { targetChunks, bank } = useMemo(() => {
    if (!currentSentence || !assignment) {
      return { targetChunks: [], bank: [] };
    }
    return buildBankForSentence(currentSentence);
  }, [currentSentence, assignment]);

  const finishGame = useCallback(
    async (finalFirstTryCorrect?: number) => {
      setStage('done');
      try {
        localStorage.removeItem(`chatter_j_puzzle_${assignmentId}`);
      } catch {}
      const totalItems = Math.max(1, Math.min(20, assignment?.sentences.length ?? queue.length ?? 1));
      const correctCount = finalFirstTryCorrect ?? firstTryCorrect;
      const puzzleAccuracy = Math.min(100, Math.round((correctCount / totalItems) * 100));
      try {
        const res = await fetch(`/api/assignments/${assignmentId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'complete_puzzle', puzzleAccuracy }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.assignment) setAssignment(data.assignment);
          if (data.newlyIssuedCoupons) setNewlyIssuedCoupons(data.newlyIssuedCoupons);
        }
      } catch {}
    },
    [assignment?.sentences.length, assignmentId, firstTryCorrect, queue.length],
  );

  const advanceToNext = useCallback(
    (updatedMissed: SentenceItem[]) => {
      setFeedback(null);
      setPlaced([]);
      setTimeLeft(20);

      if (queueIdx + 1 < queue.length) {
        setQueueIdx((i) => i + 1);
      } else if (updatedMissed.length > 0) {
        setStage('retry_intro');
      } else {
        finishGame();
      }
    },
    [finishGame, queue.length, queueIdx],
  );

  // 20s countdown timer
  useEffect(() => {
    if ((stage !== 'round1' && stage !== 'round2') || feedback !== null || !currentSentence) {
      return;
    }

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setFeedback('timeout');
          const nextMissed = missedQueue.some((m) => m.id === currentSentence.id)
            ? missedQueue
            : [...missedQueue, currentSentence];
          setMissedQueue(nextMissed);
          advanceTimerRef.current = setTimeout(() => {
            advanceToNext(nextMissed);
          }, 1200);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [stage, feedback, currentSentence, missedQueue, advanceToNext]);

  const handleSelectTile = (tile: ChunkTile) => {
    if (feedback !== null || !currentSentence) return;
    if (placed.some((p) => p.id === tile.id)) return;

    const nextPlaced = [...placed, tile];
    setPlaced(nextPlaced);

    // Auto-submit when all required chunks are placed
    if (nextPlaced.length === targetChunks.length) {
      const isCorrect = nextPlaced.every((t, idx) => t.text === targetChunks[idx]);
      if (isCorrect) {
        setFeedback('correct');
        if (stage === 'round1') {
          setFirstTryCorrect((c) => c + 1);
        }
        advanceTimerRef.current = setTimeout(() => {
          advanceToNext(missedQueue);
        }, 1200);
      } else {
        setFeedback('wrong');
        const nextMissed = missedQueue.some((m) => m.id === currentSentence.id)
          ? missedQueue
          : [...missedQueue, currentSentence];
        setMissedQueue(nextMissed);
        advanceTimerRef.current = setTimeout(() => {
          advanceToNext(nextMissed);
        }, 1200);
      }
    }
  };

  const handleRemovePlaced = (tileId: string) => {
    if (feedback !== null) return;
    setPlaced((prev) => prev.filter((t) => t.id !== tileId));
  };

  const handleStartRetry = () => {
    const retryItems = shuffleArray(missedQueue);
    setMissedQueue([]);
    setQueue(retryItems);
    setQueueIdx(0);
    setPlaced([]);
    setTimeLeft(20);
    setFeedback(null);
    setStage('round2');
  };

  const handleReplay = () => {
    if (!assignment) return;
    setQueue(shuffleArray(assignment.sentences).slice(0, 20));
    setQueueIdx(0);
    setMissedQueue([]);
    setFirstTryCorrect(0);
    setPlaced([]);
    setTimeLeft(20);
    setFeedback(null);
    setStage('round1');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-sm text-neutral-400">
        퍼즐 게임을 불러오는 중...
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-4 px-5">
        <p className="text-sm text-neutral-500">과제를 찾을 수 없습니다.</p>
        <Link
          href="/homeworks"
          className="rounded-full bg-neutral-900 px-5 py-2.5 text-xs font-semibold text-white"
        >
          과제 목록으로
        </Link>
      </div>
    );
  }

  const shadowingDone =
    Boolean(assignment.shadowingDone) ||
    (assignment.sentenceAnalyses && assignment.sentenceAnalyses.length > 0) ||
    assignment.completedRounds > 0;

  if (!shadowingDone) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-sm w-full rounded-3xl border border-slate-200 bg-white p-7 space-y-4 shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            1단계 쉐도잉을 먼저 완료해 주세요!
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            일일미션은 <strong>1단계 쉐도잉 → 2단계 단어 퍼즐 → 3단계 10문제 테스트</strong> 순서로
            진행됩니다.
          </p>
          <Link
            href={`/study/${assignment.id}`}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#18c2bd] py-3 text-sm font-bold text-white hover:bg-[#0f9f9a]"
          >
            1단계 쉐도잉 시작하기
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-5">
          <Link
            href="/homeworks"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-900"
          >
            <ArrowLeft className="h-4 w-4" />
            과제 목록
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-semibold text-neutral-800">
            <Puzzle className="h-3.5 w-3.5" />
            단어 순서 맞추기 게임
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8 space-y-5">
        {/* Stage 1 & 2 Gameplay */}
        {(stage === 'round1' || stage === 'round2') && currentSentence && (
          <>
            {/* Status Bar */}
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="rounded-full bg-neutral-900 px-3 py-1 font-semibold text-white">
                  {stage === 'round1' ? '1라운드' : '2라운드 (재도전)'}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-neutral-800 tabular-nums">
                  <Clock className="h-3.5 w-3.5" />
                  남은 시간: {timeLeft}초
                </span>
                <span className="font-semibold text-neutral-600 tabular-nums">
                  문장 {queueIdx + 1} / {queue.length}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    timeLeft <= 5 ? 'bg-red-500' : 'bg-neutral-900'
                  }`}
                  style={{ width: `${(timeLeft / 20) * 100}%` }}
                />
              </div>
            </div>

            {/* Korean Prompt Card */}
            <section
              className={`rounded-3xl border p-6 transition ${
                feedback === 'correct'
                  ? 'border-emerald-300 bg-emerald-50/70'
                  : feedback === 'wrong' || feedback === 'timeout'
                    ? 'border-red-300 bg-red-50/70'
                    : 'border-neutral-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[11px] font-bold text-neutral-700">
                  한국어 문제 (뜻)
                </span>
                {feedback === 'correct' && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    정답입니다!
                  </span>
                )}
                {(feedback === 'wrong' || feedback === 'timeout') && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                    <XCircle className="h-4 w-4" />
                    {feedback === 'timeout'
                      ? '시간 초과! (재도전 대기)'
                      : '틀렸습니다! (다음 문장 이동)'}
                  </span>
                )}
              </div>

              <p className="mt-4 text-center font-serif-editorial text-xl sm:text-2xl font-bold text-neutral-900">
                &ldquo;{currentSentence.korean}&rdquo;
              </p>
            </section>

            {/* Combination Area */}
            <section className="rounded-3xl border border-dashed border-neutral-300 bg-neutral-50/40 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-500">
                  조합 영역 (터치하면 취소) · {placed.length}/{targetChunks.length}
                </span>
                {placed.length > 0 && feedback === null && (
                  <button
                    onClick={() => setPlaced([])}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-600 hover:text-neutral-900"
                  >
                    <RotateCcw className="h-3 w-3" />
                    전체 초기화
                  </button>
                )}
              </div>

              <div className="min-h-[56px] flex flex-wrap items-center gap-2">
                {placed.length === 0 ? (
                  <span className="text-xs text-neutral-400">
                    아래 단어 카드를 순서대로 터치하세요.
                  </span>
                ) : (
                  placed.map((tile) => (
                    <button
                      key={tile.id}
                      onClick={() => handleRemovePlaced(tile.id)}
                      disabled={feedback !== null}
                      className="inline-flex items-center gap-1.5 rounded-2xl border border-neutral-900 bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-70"
                    >
                      {tile.text}
                      {feedback === null && <X className="h-3.5 w-3.5 opacity-70" />}
                    </button>
                  ))
                )}
              </div>
            </section>

            {/* Word Bank */}
            <section className="rounded-3xl border border-neutral-200 bg-white p-5 space-y-3">
              <div className="text-xs font-semibold text-neutral-500">
                터치하여 문장에 표현 추가
              </div>
              <div className="flex flex-wrap gap-2.5">
                {bank.map((tile) => {
                  const used = placed.some((p) => p.id === tile.id);
                  return (
                    <button
                      key={tile.id}
                      onClick={() => handleSelectTile(tile)}
                      disabled={used || feedback !== null}
                      className={`rounded-2xl border px-4 py-2.5 text-sm font-semibold transition ${
                        used
                          ? 'border-neutral-100 bg-neutral-100 text-neutral-300'
                          : 'border-neutral-200 bg-white text-neutral-900 hover:border-neutral-900 hover:bg-neutral-50'
                      }`}
                    >
                      {tile.text}
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* Stage 2 Retry Intro */}
        {stage === 'retry_intro' && (
          <section className="rounded-3xl border border-neutral-200 bg-white p-8 text-center space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-neutral-200 bg-neutral-50">
              <RotateCcw className="h-6 w-6 text-neutral-900" />
            </div>
            <div>
              <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-semibold text-neutral-700">
                1라운드 완료
              </span>
              <h1 className="mt-3 font-serif-editorial text-2xl font-bold text-neutral-900">
                오답 &amp; 시간초과 문장 재도전!
              </h1>
              <p className="mt-1 text-sm text-neutral-500">
                놓친 {missedQueue.length}개 문장을 한 번 더 맞추면 퍼즐이 완성됩니다.
              </p>
            </div>

            <div className="space-y-2 text-left">
              {missedQueue.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs text-neutral-700"
                >
                  {m.korean}
                </div>
              ))}
            </div>

            <button
              onClick={handleStartRetry}
              className="w-full rounded-full bg-neutral-900 py-3.5 text-sm font-semibold text-white transition hover:bg-neutral-800"
            >
              2라운드 재도전 시작하기 ({missedQueue.length}개)
            </button>
          </section>
        )}

        {/* Completed Screen */}
        {stage === 'done' && (
          <section className="rounded-3xl border border-neutral-200 bg-white p-8 text-center space-y-6">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#18c2bd] text-white">
              <Award className="h-8 w-8" />
            </div>

            <div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                2단계 단어 퍼즐 완료!
              </span>
              <h1 className="mt-3 font-serif-editorial text-2xl font-bold text-neutral-900">
                단어 퍼즐을 모두 완료했어요!
              </h1>
              <p className="mt-1 text-sm text-neutral-500">
                이제 마지막 <strong>3단계 · 10문제 묻고 답하기 테스트</strong>를 완료하면 6각형
                평가와 함께 학부모님께 자동 전송됩니다!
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

            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4">
              <div>
                <div className="text-xs text-neutral-500">학습한 전체 문장</div>
                <div className="mt-1 text-lg font-bold text-neutral-900">
                  {Math.min(20, assignment.sentences.length)}문장
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">첫 시도 완벽 정답</div>
                <div className="mt-1 text-lg font-bold text-emerald-700">
                  {firstTryCorrect} / {Math.min(20, assignment.sentences.length)}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <Link
                href={`/quiz/${assignment.id}`}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#18c2bd] py-3.5 text-sm font-bold text-white transition hover:bg-[#0f9f9a]"
              >
                <Mic className="h-4 w-4" />
                3단계 · 10문제 묻고 답하기 테스트 시작하기
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={`/study/${assignment.id}`}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-neutral-200 bg-white py-3 text-sm font-semibold text-neutral-700 hover:border-neutral-400"
              >
                <Headphones className="h-4 w-4" />
                1단계 쉐도잉 다시 하기
              </Link>
              <Link
                href="/homeworks"
                className="flex w-full items-center justify-center rounded-full border border-neutral-200 bg-white py-3 text-sm font-semibold text-neutral-700 hover:border-neutral-400"
              >
                과제 목록으로 이동하기
              </Link>
              <button
                onClick={handleReplay}
                className="inline-flex items-center gap-1.5 pt-2 text-xs font-medium text-neutral-500 hover:text-neutral-900"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                퍼즐 게임 다시 플레이하기
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
