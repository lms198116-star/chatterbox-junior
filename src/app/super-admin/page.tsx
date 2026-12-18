'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Plus, Trash2, Users } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import type { SessionUser } from '@/lib/types';

interface AcademySummary {
  id: string;
  academyId: string;
  name: string;
  username: string;
  studentCount: number;
  createdAt: string;
}

export default function SuperAdminPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [academies, setAcademies] = useState<AcademySummary[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('1234');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchAcademies = useCallback(async () => {
    const res = await fetch('/api/super-admin/academies');
    if (res.status === 401 || res.status === 403) {
      router.push('/login');
      return;
    }
    const data = await res.json();
    setAcademies(data.academies || []);
    setTotalStudents(data.totalStudents || 0);
  }, [router]);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (!d.user || d.user.role !== 'admin') {
          router.push('/login');
          return;
        }
        setUser(d.user);
        fetchAcademies().finally(() => setLoading(false));
      });
  }, [fetchAcademies, router]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/super-admin/academies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || '학원 계정 생성에 실패했습니다.');
        return;
      }
      setName('');
      setUsername('');
      setPassword('1234');
      await fetchAcademies();
      showToast(`${data.academy.name} 학원 계정이 생성되었습니다.`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (acad: AcademySummary) => {
    if (
      !confirm(
        `${acad.name} 학원 계정과 소속 학생(${acad.studentCount}명)·학부모 계정을 모두 삭제할까요?`,
      )
    ) {
      return;
    }
    const res = await fetch(
      `/api/super-admin/academies?academyId=${encodeURIComponent(acad.academyId)}`,
      { method: 'DELETE' },
    );
    if (res.ok) {
      await fetchAcademies();
      showToast(`${acad.name} 학원 계정이 삭제되었습니다.`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 space-y-6">
        {/* Header + KPI */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              슈퍼 관리자 · 학원 계정 관리
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              학원별 고유 계정을 생성하면, 각 학원에서 자체적으로 학생·학부모 계정을 발급하고 관리할 수 있습니다.
            </p>
          </div>

          <div className="flex gap-3">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6faf9] text-[#0f9f9a]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">등록 학원</div>
                <div className="text-base font-bold text-slate-900 tabular-nums">
                  {academies.length}곳
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6faf9] text-[#0f9f9a]">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">전체 학생</div>
                <div className="text-base font-bold text-slate-900 tabular-nums">
                  {totalStudents}명
                </div>
              </div>
            </div>
          </div>
        </div>

        {toast && (
          <div className="rounded-2xl border border-[#18c2bd] bg-[#e6faf9] px-4 py-3 text-xs font-semibold text-[#0b7a76]">
            {toast}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
          {/* Create Academy Form */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">새 학원 계정 생성</h2>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  학원명
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="예: C영어학원"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#18c2bd] focus:bg-white"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  학원 로그인 아이디
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="예: academy_c"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#18c2bd] focus:bg-white"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  초기 비밀번호
                </label>
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#18c2bd] focus:bg-white"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#18c2bd] py-3 text-xs font-semibold text-white transition hover:bg-[#0f9f9a] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {saving ? '생성 중...' : '학원 계정 생성하기'}
              </button>
            </form>
          </section>

          {/* Academy List */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">등록된 학원 목록</h2>

            {loading ? (
              <div className="py-12 text-center text-sm text-slate-400">불러오는 중...</div>
            ) : academies.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                등록된 학원이 없습니다.
              </div>
            ) : (
              <div className="space-y-3">
                {academies.map((acad) => (
                  <div
                    key={acad.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/40 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-slate-900">{acad.name}</span>
                        <span className="rounded-full bg-[#e6faf9] px-2.5 py-0.5 text-[11px] font-semibold text-[#0f9f9a]">
                          학생 {acad.studentCount}명
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        학원 로그인 ID: <strong className="text-slate-800">{acad.username}</strong>
                      </div>
                    </div>

                    <button
                      onClick={() => handleDelete(acad)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-500 hover:border-red-300 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      삭제
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
