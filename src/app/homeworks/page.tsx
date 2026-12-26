'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2, Headphones, Puzzle } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import type { Assignment, SessionUser } from '@/lib/types';

export default function HomeworksPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [today, setToday] = useState<string>('');
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [filter, setFilter] = useState<'todo' | 'done' | 'all'>('todo');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/student/dashboard')
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          router.push('/login');
          return;
        }
        const data = await res.json();
        setUser(data.user);
        setToday(data.today || '');
        setAssignments(data.assignments || []);
      })
      .finally(() => setLoading(false));
  }, [router]);

  // Only allow doing today's homework on that day; hide missed past incomplete assignments
  const validAssignments = assignments.filter(
    (a) => a.status === 'completed' || (today && a.date === today),
  );
  const todoList = validAssignments.filter((a) => a.status !== 'completed' && a.date === today);
  const doneList = validAssignments.filter((a) => a.status === 'completed');
  const visible =
    filter === 'todo' ? todoList : filter === 'done' ? doneList : validAssignments;

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar user={user} />

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 mb-6"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          홈으로 이동
        </Link>

        <h1 className="font-serif-editorial text-2xl font-bold text-neutral-900">
          나의 쉐도잉 과제
        </h1>

        {/* Filter Tabs */}
        <div className="mt-5 flex flex-wrap gap-2 border-b border-neutral-100 pb-4">
          <button
            onClick={() => setFilter('todo')}
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === 'todo'
                ? 'bg-neutral-900 text-white'
                : 'border border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400'
            }`}
          >
            오늘 할 과제 ({todoList.length})
          </button>
          <button
            onClick={() => setFilter('done')}
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === 'done'
                ? 'bg-neutral-900 text-white'
                : 'border border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400'
            }`}
          >
            완료한 과제 ({doneList.length})
          </button>
          <button
            onClick={() => setFilter('all')}
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === 'all'
                ? 'bg-neutral-900 text-white'
                : 'border border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400'
            }`}
          >
            전체 보기 ({validAssignments.length})
          </button>
        </div>

        {/* List */}
        <div className="mt-6 space-y-4">
          {loading ? (
            <div className="py-12 text-center text-sm text-neutral-400">불러오는 중...</div>
          ) : visible.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-neutral-200 py-12 text-center text-sm text-neutral-400">
              표시할 과제가 없습니다.
            </div>
          ) : (
            visible.map((hw) => {
              const isDone = hw.status === 'completed';
              return (
                <div
                  key={hw.id}
                  className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs"
                >
                  <div className="space-y-2 text-xs">
                    <div className="font-semibold text-neutral-500">{hw.date}</div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-semibold text-neutral-700">
                        <Puzzle className="h-3 w-3 shrink-0" />
                        2단계 퍼즐 ({hw.puzzleCompletedRounds ?? 0}/{hw.targetRounds}회)
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 font-semibold ${
                          isDone
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border border-neutral-200 bg-neutral-50 text-neutral-700'
                        }`}
                      >
                        {isDone && <CheckCircle2 className="h-3 w-3 shrink-0" />}
                        쉐도잉 ({hw.completedRounds}/{hw.targetRounds}회)
                      </span>
                    </div>
                  </div>

                  <p className="mt-2.5 text-xs text-neutral-500">
                    문장 {hw.sentences.length}개 · &ldquo;{hw.sentences[0]?.english}&rdquo;
                  </p>

                  {isDone && hw.overallAccuracy !== undefined && (
                    <div className="mt-3 flex gap-3 text-xs text-neutral-600">
                      <span>정확도 {hw.overallAccuracy}%</span>
                      <span>·</span>
                      <span>유창성 {hw.overallFluency}%</span>
                    </div>
                  )}

                  <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Link
                      href={`/study/${hw.id}`}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-[#18c2bd] py-3 text-sm font-semibold text-white transition hover:bg-[#0f9f9a]"
                    >
                      <Headphones className="h-4 w-4" />
                      {isDone
                        ? '복습 쉐도잉 하기'
                        : `${hw.completedRounds + 1}회차 쉐도잉 시작하기`}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href={`/puzzle/${hw.id}`}
                      className="flex w-full items-center justify-center gap-2 rounded-full border border-neutral-200 bg-white py-3 text-sm font-semibold text-neutral-800 transition hover:border-neutral-900 hover:bg-neutral-50"
                    >
                      <Puzzle className="h-4 w-4" />
                      단어 퍼즐 게임
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
}
