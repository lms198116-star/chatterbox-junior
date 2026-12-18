'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, FileText } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import type { ProgressNote, SessionUser } from '@/lib/types';

export default function StudentNotesPage() {
  const params = useParams<{ studentId: string }>();
  const router = useRouter();
  const studentId = params.studentId;

  const [user, setUser] = useState<SessionUser | null>(null);
  const [studentName, setStudentName] = useState('');
  const [studentGrade, setStudentGrade] = useState('');
  const [notes, setNotes] = useState<ProgressNote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (!d.user || (d.user.role !== 'academy' && d.user.role !== 'admin')) {
          router.push('/login');
          return;
        }
        setUser(d.user);
        return fetch(`/api/admin/students/${studentId}`);
      })
      .then((res) => (res && res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setStudentName(data.student?.name || '');
          setStudentGrade(data.student?.grade || '');
          setNotes(data.progressNotes || []);
        }
      })
      .finally(() => setLoading(false));
  }, [router, studentId]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} />

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 space-y-5">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          학생 통합 관리로 돌아가기
        </Link>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6faf9] text-[#0f9f9a]">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900">
                  {studentName ? `${studentName} 학생 수업 진도 메모 전체` : '수업 진도 메모 전체'}
                </h1>
                {studentGrade && (
                  <p className="text-xs text-slate-500">{studentGrade} · 총 {notes.length}개</p>
                )}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400">불러오는 중...</div>
          ) : notes.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              등록된 수업 진도 메모가 없습니다.
            </div>
          ) : (
            <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1">
              {notes.map((n) => (
                <div
                  key={n.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3.5 text-xs"
                >
                  <div className="flex justify-between text-slate-400 mb-1.5">
                    <span className="font-semibold text-slate-700">{n.authorName}</span>
                    <span>{n.createdAt.slice(0, 10)}</span>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">{n.content}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
