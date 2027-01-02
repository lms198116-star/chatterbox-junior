'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Headphones,
  Pause,
  PenLine,
  Play,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { MissionCalendarModal } from '@/components/MissionCalendarModal';
import { MonthlyReportModal } from '@/components/MonthlyReportModal';
import { ClassNoteModal } from '@/components/ClassNoteModal';
import { LessonCoachPanel } from '@/components/LessonCoachPanel';
import { MissionComprehensiveReport } from '@/components/MissionReportVisuals';
import type {
  Assignment,
  DailyMissionProgress,
  FreeTalkReport,
  ProgressNote,
  RandomBoxRecord,
  RewardCoupon,
  SessionUser,
} from '@/lib/types';

interface StudentSummary {
  id: string;
  name: string;
  username: string;
  grade: string;
  parentUsername: string;
  todayStatus: string;
  todayFeedbackSent: boolean;
  monthCompletedDays: number;
}

interface StudentDetailResponse {
  today: string;
  student: {
    id: string;
    name: string;
    username: string;
    grade: string;
    createdAt: string;
  };
  parent: { id: string; username: string; name: string } | null;
  assignments: Assignment[];
  missionDays: string[];
  dailyProgress?: Record<string, DailyMissionProgress>;
  freePassCount?: number;
  freePassUsedDays?: string[];
  openedRandomBoxes?: RandomBoxRecord[];
  coupons: RewardCoupon[];
  progressNotes: ProgressNote[];
  freeTalkReports?: FreeTalkReport[];
}

function formatKstTime(iso?: string): string {
  if (!iso) return '-';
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

export default function AdminPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [query, setQuery] = useState('');
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<StudentDetailResponse | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Add student modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [classNoteModalOpen, setClassNoteModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('1234');
  const [newParentUsername, setNewParentUsername] = useState('');
  const [newParentPassword, setNewParentPassword] = useState('1234');
  const [newGrade, setNewGrade] = useState('초등 5학년');

  // Assign homework form
  const [hwDate, setHwDate] = useState('');
  const [hwSentences, setHwSentences] = useState(
    'I like reading English books. | 나는 영어 책 읽는 것을 좋아한다.\nShe goes to school by bus. | 그녀는 버스를 타고 학교에 간다.\nLet us practice speaking together. | 함께 말하기 연습을 해보자.',
  );
  const [hwRounds, setHwRounds] = useState(1);
  const [hwSaving, setHwSaving] = useState(false);

  // Feedback form per assignment
  const [teacherComments, setTeacherComments] = useState<Record<string, string>>({});
  const [sendingFeedbackId, setSendingFeedbackId] = useState<string | null>(null);
  const [expandedAnalysisIds, setExpandedAnalysisIds] = useState<Record<string, boolean>>({});

  // Progress note
  const [noteInput, setNoteInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Homework inspection modal
  const [inspectHw, setInspectHw] = useState<Assignment | null>(null);
  const [inspectAudioLoading, setInspectAudioLoading] = useState(false);
  const [inspectPlaying, setInspectPlaying] = useState(false);
  const [inspectSpeed, setInspectSpeed] = useState<1 | 1.75>(1);
  const [inspectIdx, setInspectIdx] = useState(0);
  const inspectAudioRef = useRef<HTMLAudioElement | null>(null);
  const inspectSpeedRef = useRef<1 | 1.75>(1);
  const inspectHwRef = useRef<Assignment | null>(null);
  const inspectBlobUrlRef = useRef<string | null>(null);
  const inspectPlayTokenRef = useRef<number>(0);

  useEffect(() => {
    inspectHwRef.current = inspectHw;
  }, [inspectHw]);

  // Monthly Report & Mission Calendar modals
  const [monthlyReportOpen, setMonthlyReportOpen] = useState(false);
  const [reportMonthKey, setReportMonthKey] = useState('');
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);

  // Homework date filter calendar
  const [hwFilterDate, setHwFilterDate] = useState<string | null>(null);
  const [hwDatePickerOpen, setHwDatePickerOpen] = useState(false);

  // Free talking date filter calendar
  const [ftFilterDate, setFtFilterDate] = useState<string | null>(null);
  const [ftDatePickerOpen, setFtDatePickerOpen] = useState(false);

  // Progress notes expand toggle
  const [showAllNotes, setShowAllNotes] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchStudents = useCallback(
    async (searchQ: string) => {
      const res = await fetch(`/api/admin/students?q=${encodeURIComponent(searchQ)}`);
      if (res.status === 401 || res.status === 403) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      const list = (data.students || []) as StudentSummary[];
      setStudents(list);
      if (data.today && !hwDate) {
        setHwDate(data.today);
      }
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    },
    [hwDate, router, selectedId],
  );

  const refreshStudentDetail = useCallback(async (studentId: string) => {
    try {
      const res = await fetch(`/api/admin/students/${studentId}`);
      if (!res.ok) return;
      const data = (await res.json()) as StudentDetailResponse;
      setDetail(data);
      const map: Record<string, string> = {};
      for (const a of data.assignments) {
        map[a.id] = a.teacherComment || '';
      }
      setTeacherComments(map);
      if (data.assignments.length > 0) {
        setHwSentences(
          data.assignments[0].sentences
            .map((s) => `${s.english} | ${s.korean}`)
            .join('\n'),
        );
      } else {
        setHwSentences('');
      }
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (!d.user || (d.user.role !== 'academy' && d.user.role !== 'admin')) {
          router.push('/login');
          return;
        }
        setUser(d.user);
        fetchStudents('').finally(() => setLoadingList(false));
      });
  }, [fetchStudents, router]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    fetch(`/api/admin/students/${selectedId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StudentDetailResponse | null) => {
        if (!active || !data) return;
        setDetail(data);
        const map: Record<string, string> = {};
        for (const a of data.assignments) {
          map[a.id] = a.teacherComment || '';
        }
        setTeacherComments(map);
        if (data.assignments.length > 0) {
          setHwSentences(
            data.assignments[0].sentences
              .map((s) => `${s.english} | ${s.korean}`)
              .join('\n'),
          );
        } else {
          setHwSentences('');
        }
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchStudents(query);
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/students', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newName,
        username: newUsername,
        password: newPassword,
        parentUsername: newParentUsername || `parent_${newUsername}`,
        parentPassword: newParentPassword,
        grade: newGrade,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || '등록 실패');
      return;
    }
    setAddModalOpen(false);
    setNewName('');
    setNewUsername('');
    setNewPassword('1234');
    setNewParentUsername('');
    setNewParentPassword('1234');
    await fetchStudents(query);
    setSelectedId(data.student.id);
    showToast(`${data.student.name} 학생 및 학부모 계정이 생성되었습니다.`);
  };

  const handleAssignHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setHwSaving(true);
    try {
      const res = await fetch(`/api/admin/students/${selectedId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'assign_homework',
          date: hwDate,
          targetRounds: hwRounds,
          sentencesText: hwSentences,
        }),
      });
      if (res.ok) {
        await refreshStudentDetail(selectedId);
        await fetchStudents(query);
        showToast('오늘의 쉐도잉 숙제가 배부되었습니다.');
      }
    } finally {
      setHwSaving(false);
    }
  };

  const handleSendFeedback = async (assignment: Assignment) => {
    if (!selectedId) return;
    const trimmed = (teacherComments[assignment.id] || '').trim();
    if (!trimmed) {
      showToast('전송할 수업내용 피드백을 입력해 주세요.');
      return;
    }
    setSendingFeedbackId(assignment.id);
    try {
      const res = await fetch(`/api/admin/students/${selectedId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'send_parent_feedback',
          assignmentId: assignment.id,
          teacherComment: trimmed,
        }),
      });
      if (res.ok) {
        await refreshStudentDetail(selectedId);
        await fetchStudents(query);
        showToast('학부모님께 수업내용 피드백이 전송되었습니다.');
      }
    } finally {
      setSendingFeedbackId(null);
    }
  };

  const handleSendFreeTalkToParent = async (reportId: string) => {
    if (!selectedId) return;
    const res = await fetch(`/api/admin/students/${selectedId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'send_freetalk_to_parent',
        reportId,
      }),
    });
    if (res.ok) {
      await refreshStudentDetail(selectedId);
      showToast('원어민 프리토킹 분석 리포트가 학부모에게 전송되었습니다.');
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !noteInput.trim()) return;
    const res = await fetch(`/api/admin/students/${selectedId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'add_progress_note',
        noteContent: noteInput,
      }),
    });
    if (res.ok) {
      setNoteInput('');
      await refreshStudentDetail(selectedId);
      showToast('수업 진도 메모가 저장되었습니다.');
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!selectedId) return;
    if (!confirm('이 메모를 삭제할까요?')) return;
    const res = await fetch(`/api/admin/students/${selectedId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'delete_progress_note',
        noteId,
      }),
    });
    if (res.ok) {
      await refreshStudentDetail(selectedId);
      showToast('수업 진도 메모가 삭제되었습니다.');
    }
  };

  const handleToggleCoupon = async (couponId: string) => {
    if (!selectedId) return;
    const res = await fetch(`/api/admin/students/${selectedId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'toggle_coupon_used',
        couponId,
      }),
    });
    if (res.ok) {
      await refreshStudentDetail(selectedId);
    }
  };

  const revokeInspectBlobUrl = () => {
    if (inspectBlobUrlRef.current) {
      try {
        URL.revokeObjectURL(inspectBlobUrlRef.current);
      } catch {}
      inspectBlobUrlRef.current = null;
    }
  };

  const dataUrlToPlayableSrc = (dataUrl: string): string => {
    try {
      if (!dataUrl.startsWith('data:')) return dataUrl;
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx < 0) return dataUrl;
      const header = dataUrl.slice(5, commaIdx);
      const mime = header.split(';')[0] || 'audio/webm';
      const b64 = dataUrl.slice(commaIdx + 1);
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      revokeInspectBlobUrl();
      inspectBlobUrlRef.current = blobUrl;
      return blobUrl;
    } catch {
      return dataUrl;
    }
  };

  const stopInspectPlayback = () => {
    inspectPlayTokenRef.current += 1;
    setInspectPlaying(false);
    if (inspectAudioRef.current) {
      const a = inspectAudioRef.current;
      a.onended = null;
      a.onerror = null;
      a.onloadedmetadata = null;
      try {
        a.pause();
        a.currentTime = 0;
      } catch {}
      inspectAudioRef.current = null;
    }
    revokeInspectBlobUrl();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const openInspectModal = async (hw: Assignment) => {
    stopInspectPlayback();
    setInspectIdx(0);
    setInspectSpeed(1);
    inspectSpeedRef.current = 1;
    inspectHwRef.current = hw;
    setInspectHw(hw);
    setInspectAudioLoading(true);
    try {
      const res = await fetch(`/api/assignments/${hw.id}/audio`, { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { clips?: Record<string, string> };
        const clips = data.clips || {};
        if (Object.keys(clips).length > 0) {
          setInspectHw((prev) => {
            if (!prev || prev.id !== hw.id) return prev;
            const mergedAnalyses = prev.sentences.map((s, idx) => {
              const existing =
                prev.sentenceAnalyses?.find((a) => a.sentenceId === s.id) ||
                prev.sentenceAnalyses?.[idx];
              return {
                sentenceId: s.id,
                english: s.english,
                korean: s.korean,
                accuracy: existing?.accuracy ?? 86,
                fluency: existing?.fluency ?? 84,
                accent: existing?.accent,
                confidence: existing?.confidence,
                wellDone: existing?.wellDone,
                toImprove: existing?.toImprove,
                recorded: Boolean(clips[s.id] || existing?.recorded),
                spokenTranscript: existing?.spokenTranscript,
                audioDataUrl: clips[s.id] || existing?.audioDataUrl,
              };
            });
            const updated = { ...prev, sentenceAnalyses: mergedAnalyses };
            inspectHwRef.current = updated;
            return updated;
          });
        }
      }
    } finally {
      setInspectAudioLoading(false);
    }
  };

  const playInspectSentence = (idx: number) => {
    const hw = inspectHwRef.current;
    if (!hw) {
      setInspectPlaying(false);
      return;
    }
    if (idx >= hw.sentences.length) {
      stopInspectPlayback();
      setInspectIdx(0);
      return;
    }

    const token = ++inspectPlayTokenRef.current;
    if (inspectAudioRef.current) {
      const prevAudio = inspectAudioRef.current;
      prevAudio.onended = null;
      prevAudio.onerror = null;
      prevAudio.onloadedmetadata = null;
      try {
        prevAudio.pause();
      } catch {}
      inspectAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setInspectIdx(idx);
    setInspectPlaying(true);

    const speed = inspectSpeedRef.current;
    const sen = hw.sentences[idx];
    const analysis =
      hw.sentenceAnalyses?.find((a) => a.sentenceId === sen.id) || hw.sentenceAnalyses?.[idx];

    if (analysis?.audioDataUrl) {
      const src = dataUrlToPlayableSrc(analysis.audioDataUrl);
      const audio = new Audio(src);
      audio.defaultPlaybackRate = speed;
      audio.playbackRate = speed;
      if ('preservesPitch' in audio) {
        (audio as HTMLAudioElement & { preservesPitch: boolean }).preservesPitch = true;
      }
      audio.onloadedmetadata = () => {
        if (inspectPlayTokenRef.current === token) {
          try {
            audio.defaultPlaybackRate = inspectSpeedRef.current;
            audio.playbackRate = inspectSpeedRef.current;
          } catch {}
        }
      };
      audio.onended = () => {
        if (inspectPlayTokenRef.current !== token) return;
        playInspectSentence(idx + 1);
      };
      audio.onerror = () => {
        if (inspectPlayTokenRef.current !== token) return;
        playInspectSentence(idx + 1);
      };
      inspectAudioRef.current = audio;
      audio.play().catch(() => {
        if (inspectPlayTokenRef.current === token) {
          setInspectPlaying(false);
        }
      });
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(sen.english);
      utter.lang = 'en-US';
      utter.rate = speed;
      utter.onend = () => {
        if (inspectPlayTokenRef.current !== token) return;
        playInspectSentence(idx + 1);
      };
      utter.onerror = () => {
        if (inspectPlayTokenRef.current !== token) return;
        playInspectSentence(idx + 1);
      };
      window.speechSynthesis.speak(utter);
    }
  };

  const handleChangeInspectSpeed = (nextSpeed: 1 | 1.75) => {
    inspectSpeedRef.current = nextSpeed;
    setInspectSpeed(nextSpeed);
    const audio = inspectAudioRef.current;
    if (audio) {
      try {
        audio.defaultPlaybackRate = nextSpeed;
        audio.playbackRate = nextSpeed;
      } catch {}
    }
  };

  const toggleInspectPlay = () => {
    if (!inspectHwRef.current || inspectAudioLoading) return;
    if (inspectPlaying) {
      stopInspectPlayback();
    } else {
      playInspectSentence(inspectIdx);
    }
  };

  const handleDeleteAssignment = async (assignment: Assignment) => {
    if (!selectedId) return;
    if (!confirm(`"${assignment.title}" 과제를 삭제할까요? 삭제 후 다시 배부할 수 있습니다.`)) {
      return;
    }
    const res = await fetch(`/api/admin/students/${selectedId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'delete_assignment',
        assignmentId: assignment.id,
      }),
    });
    if (res.ok) {
      await refreshStudentDetail(selectedId);
      await fetchStudents(query);
      showToast('과제가 삭제되었습니다. 필요 시 다시 배부해 주세요.');
    }
  };

  const handleDeleteStudent = async () => {
    if (!selectedId || !detail) return;
    if (!confirm(`${detail.student.name} 학생과 연결된 학부모 계정을 삭제할까요?`)) return;
    const res = await fetch(`/api/admin/students/${selectedId}`, { method: 'DELETE' });
    if (res.ok) {
      setSelectedId(null);
      setDetail(null);
      await fetchStudents(query);
      showToast('학생 정보가 삭제되었습니다.');
    }
  };

  const completedTodayCount = students.filter((s) => s.todayStatus === 'completed').length;
  const sentTodayCount = students.filter((s) => s.todayFeedbackSent).length;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 space-y-6">
        {/* Top Header + 3 KPI Summary Cards */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {user?.academyName ? `${user.academyName} · ` : ''}학생 통합 관리
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              학생을 선택하면 숙제 배부, 완료 확인, 학부모 분석지 발송을 한눈에 관리할 수 있습니다.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6faf9] text-[#0f9f9a]">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">전체 학생</div>
                <div className="text-base font-bold text-slate-900 tabular-nums">
                  {students.length}명
              </div>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6faf9] text-[#0f9f9a]">
                <CalendarCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">오늘 완료</div>
                <div className="text-base font-bold text-slate-900 tabular-nums">
                  {completedTodayCount}명
              </div>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">미완료 학생</div>
                <div className="text-base font-bold text-rose-600 tabular-nums">
                  {Math.max(0, students.length - completedTodayCount)}명
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className="rounded-2xl border border-[#18c2bd] bg-[#e6faf9] px-4 py-3 text-xs font-semibold text-[#0b7a76]">
            {toast}
          </div>
        )}

        {/* 2-Column Master-Detail Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-start">
          {/* Left Sidebar: Student Search & List */}
          <aside className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">등록 학생</h2>
              <button
                onClick={() => setAddModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-full bg-[#18c2bd] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0f9f9a]"
              >
                <Plus className="h-3.5 w-3.5" />
                추가
              </button>
            </div>

            <form onSubmit={handleSearch} className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  fetchStudents(e.target.value);
                }}
                placeholder="학생 이름 검색..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-[#18c2bd] focus:bg-white"
              />
            </form>

            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-0.5">
              {loadingList ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  학생 목록 불러오는 중...
              </div>
              ) : students.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  검색된 학생이 없습니다.
              </div>
              ) : (
                students.map((s) => {
                  const active = selectedId === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => setSelectedId(s.id)}
                      className={`w-full text-left rounded-xl border p-3.5 transition ${
                        active
                          ? 'border-[#18c2bd] bg-[#e6faf9]/60 shadow-xs'
                          : 'border-slate-100 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">{s.name}</span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            s.todayFeedbackSent
                              ? 'bg-[#18c2bd] text-white'
                              : s.todayStatus === 'completed'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'border border-slate-200 bg-slate-50 text-slate-500'
                          }`}
                        >
                          {s.todayFeedbackSent
                            ? '발송완료'
                            : s.todayStatus === 'completed'
                              ? '과제완료'
                              : '대기'}
                        </span>
              </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                        <span>{s.grade} · {s.username}</span>
                        <span className="text-[#0f9f9a] font-medium">
                          누적 {s.monthCompletedDays}일
                        </span>
              </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Detail Panel */}
          <div className="min-w-0">
            {loadingDetail ? (
              <div className="rounded-2xl border border-slate-200/80 bg-white py-24 text-center text-sm text-slate-400">
                학생 정보를 불러오는 중...
              </div>
            ) : !detail ? (
              <div className="rounded-2xl border border-slate-200/80 bg-white py-24 flex flex-col items-center justify-center text-center px-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 mb-3">
                  <User className="h-6 w-6" />
              </div>
                <p className="text-sm text-slate-400">
                  왼쪽에서 학생을 선택하면
                  <br />
                  상세 정보가 표시됩니다.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Student Overview Card */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold text-slate-900">
                          {detail.student.name} 학생 통합 관리
                        </h2>
                        <span className="rounded-full bg-[#e6faf9] px-2.5 py-0.5 text-xs font-semibold text-[#0f9f9a]">
                          {detail.student.grade}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setReportMonthKey(detail.today.slice(0, 7));
                            setMonthlyReportOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-[#18c2bd]/50 bg-[#e6faf9] px-3 py-1 text-xs font-semibold text-[#0b7a76] transition hover:bg-[#18c2bd] hover:text-white"
                        >
                          <BarChart3 className="h-3.5 w-3.5" />
                          월간 리포트
                        </button>
                        <button
                          type="button"
                          onClick={() => setCalendarModalOpen(true)}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#18c2bd] hover:text-[#0f9f9a]"
                        >
                          <Calendar className="h-3.5 w-3.5" />
                          미션수행달력
                        </button>
              </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span>
                          학생 ID: <strong className="text-slate-800">{detail.student.username}</strong>
                        </span>
                        <span>
                          학부모 ID:{' '}
                          <strong className="text-slate-800">
                            {detail.parent?.username || '-'}
                          </strong>
                        </span>
                        <span>
                          이번 달 미션:{' '}
                          <strong className="text-[#0f9f9a]">
                            {
                              new Set(
                                detail.missionDays.filter((d) =>
                                  d.startsWith(detail.today.slice(0, 7)),
                                ),
                              ).size
                            }
                            일
                          </strong>
                        </span>
              </div>
              </div>

                    <button
                      onClick={handleDeleteStudent}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-500 hover:border-red-300 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      퇴원 처리
                    </button>
              </div>

                  {detail.coupons.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
                      {detail.coupons.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => handleToggleCoupon(c.id)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                            c.used
                              ? 'border-slate-200 bg-slate-100 text-slate-400 line-through'
                              : 'border-[#18c2bd]/40 bg-[#e6faf9] text-[#0b7a76]'
                          }`}
                          title="클릭하여 사용 완료 상태 전환"
                        >
                          {c.title} ({c.code}) · {c.used ? '사용됨' : '사용가능'}
                        </button>
                      ))}
              </div>
                  )}
                </section>

                {/* 1. 25-Min Pattern Conversation Lesson & Homework */}
                <LessonCoachPanel
                  studentId={detail.student.id}
                  studentName={detail.student.name}
                  today={detail.today}
                  assignments={detail.assignments}
                  onOpenClassNote={() => setClassNoteModalOpen(true)}
                  onHomeworkAssigned={async () => {
                    if (selectedId) {
                      await refreshStudentDetail(selectedId);
                      await fetchStudents(query);
                      showToast('오늘 배운 문장이 쉐도잉 숙제로 배부되었습니다.');
                    }
                  }}
                />

                {/* 2. Homework Status & Parent Feedback Dispatch */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      2. 숙제 수행 확인 &amp; 학부모 분석지 발송
                    </h3>
                    <div className="relative flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setHwDatePickerOpen((v) => !v)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#18c2bd]/50 bg-[#e6faf9] px-3.5 py-1.5 text-xs font-semibold text-[#0b7a76] transition hover:bg-[#18c2bd] hover:text-white"
                      >
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        {hwFilterDate || detail.today} · 날짜별로 보기
                      </button>

                      {hwDatePickerOpen && (
                        <div className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-xs -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl space-y-2 sm:absolute sm:left-auto sm:right-0 sm:top-10 sm:z-20 sm:w-72 sm:translate-x-0 sm:translate-y-0">
                          <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                            <span>날짜 선택</span>
                            <button
                              type="button"
                              onClick={() => setHwDatePickerOpen(false)}
                              className="text-slate-400 hover:text-slate-700"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <input
                            type="date"
                            value={hwFilterDate || detail.today}
                            onChange={(e) => {
                              setHwFilterDate(e.target.value || detail.today);
                              setHwDatePickerOpen(false);
                            }}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#18c2bd]"
                          />
                          {detail.assignments.length > 0 && (
                            <div className="pt-1">
                              <div className="text-[10px] font-semibold text-slate-400 mb-1.5">
                                과제 기록이 있는 날짜
                              </div>
                              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                                {Array.from(new Set(detail.assignments.map((a) => a.date))).map((d) => (
                                  <button
                                    key={d}
                                    type="button"
                                    onClick={() => {
                                      setHwFilterDate(d);
                                      setHwDatePickerOpen(false);
                                    }}
                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                                      (hwFilterDate || detail.today) === d
                                        ? 'bg-[#18c2bd] text-white'
                                        : 'bg-slate-100 text-slate-700 hover:bg-[#e6faf9]'
                                    }`}
                                  >
                                    {d}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {detail.assignments.filter((a) => a.date === (hwFilterDate || detail.today))
                    .length === 0 ? (
                    <p className="text-sm text-slate-400 py-6 text-center">
                      {hwFilterDate || detail.today}에 배부된 과제가 없습니다.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {detail.assignments
                        .filter((a) => a.date === (hwFilterDate || detail.today))
                        .map((hw) => {
                        const isDone = hw.status === 'completed';
                        return (
                          <div
                            key={hw.id}
                            className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                      isDone
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : 'bg-white text-slate-600 border border-slate-200'
                                    }`}
                                  >
                                    {isDone
                                      ? `완료 (${hw.completedRounds}/${hw.targetRounds}회)`
                                      : `진행 ${hw.completedRounds}/${hw.targetRounds}회`}
                                  </span>
                                  {hw.parentFeedbackSent && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#18c2bd] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                      <CheckCircle2 className="h-3 w-3" />
                                      학부모 발송 완료
                                    </span>
                                  )}
              </div>
                                <div className="flex items-center gap-2.5 mt-1">
                                  <h4 className="font-bold text-slate-900">{hw.title}</h4>
                                  <button
                                    type="button"
                                    onClick={() => openInspectModal(hw)}
                                    className="inline-flex items-center gap-1 rounded-full border border-[#18c2bd] bg-[#e6faf9] px-3 py-0.5 text-[11px] font-semibold text-[#0b7a76] transition hover:bg-[#18c2bd] hover:text-white"
                                  >
                                    <Headphones className="h-3 w-3" />
                                    숙제 검사
                                  </button>
                                  {(Boolean(hw.sentenceAnalyses?.length) ||
                                    Boolean(hw.speakingQuiz) ||
                                    hw.puzzleAccuracy !== undefined ||
                                    Boolean(hw.aiComment)) && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedAnalysisIds((prev) => ({
                                          ...prev,
                                          [hw.id]: !prev[hw.id],
                                        }))
                                      }
                                      className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-semibold transition ${
                                        expandedAnalysisIds[hw.id]
                                          ? 'border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                                          : 'bg-slate-900 text-white hover:bg-slate-800'
                                      }`}
                                    >
                                      {expandedAnalysisIds[hw.id] ? (
                                        <>
                                          분석지 접기
                                          <ChevronUp className="h-3 w-3" />
                                        </>
                                      ) : (
                                        <>
                                          분석지 보기
                                          <ChevronDown className="h-3 w-3" />
                                        </>
                                      )}
                                    </button>
                                  )}
              </div>
              </div>

                              <div className="flex items-center gap-3 text-xs text-slate-600">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAssignment(hw)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:border-red-300 hover:text-red-600"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  삭제
                                </button>
              </div>
              </div>

                            {expandedAnalysisIds[hw.id] && hw.sentenceAnalyses && hw.sentenceAnalyses.length > 0 && (() => {
                              const list = hw.sentenceAnalyses;
                              const count = list.length;
                              const avg = (vals: number[]) => Math.round(vals.reduce((a, b) => a + b, 0) / count);
                              const avgAcc = hw.overallAccuracy ?? avg(list.map((x) => x.accuracy));
                              const avgFlu = hw.overallFluency ?? avg(list.map((x) => x.fluency));
                              const avgAccent = hw.overallAccent ?? avg(list.map((x) => x.accent ?? x.accuracy));
                              const avgConf = hw.overallConfidence ?? avg(list.map((x) => x.confidence ?? x.fluency));
                              const scored = list.map((sa, idx) => ({ ...sa, num: idx + 1, score: Math.round((sa.accuracy + sa.fluency) / 2) }));
                              const sortedLowest = [...scored].sort((a, b) => a.score - b.score);
                              const belowThreshold = sortedLowest.filter((x) => x.score < 90);
                              const practiceSentences = (
                                belowThreshold.length >= 3 ? belowThreshold : sortedLowest
                              ).slice(0, 8);
                              return (
                                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
                                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                                    <span>전체 4대 영역 평균 요약</span>
                                    <span>총 {count}문장</span>
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {[
                                      { label: '정확도(발음)', value: avgAcc },
                                      { label: '유창성', value: avgFlu },
                                      { label: '엑센트', value: avgAccent },
                                      { label: '자신감', value: avgConf },
                                    ].map((item) => (
                                      <div key={item.label} className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-center">
                                        <div className="text-[10px] font-medium text-slate-500">{item.label}</div>
                                        <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">{item.value}%</div>
                                      </div>
                                    ))}
                                  </div>
                                  {practiceSentences.length > 0 && (
                                    <div className="rounded-lg border border-amber-100 bg-amber-50/50 p-3 space-y-1.5 pt-2">
                                      <div className="text-[11px] font-bold text-amber-700">
                                        집중 연습이 필요한 문장 ({practiceSentences.length}개)
                                      </div>
                                      {practiceSentences.map((sa) => (
                                        <div key={sa.sentenceId} className="flex items-start justify-between gap-2 text-xs text-slate-700">
                                          <span className="leading-snug">{sa.num}. {sa.english}</span>
                                          <span className="shrink-0 font-semibold text-amber-700 tabular-nums">{sa.score}%</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {expandedAnalysisIds[hw.id] && (
                              <MissionComprehensiveReport assignment={hw} compact />
                            )}

                            {expandedAnalysisIds[hw.id] && hw.aiComment && (
                              <div className="rounded-xl border border-[#18c2bd]/30 bg-[#e6faf9]/50 p-3.5 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                                <div className="flex items-center gap-1 font-semibold text-[#0b7a76] mb-1">
                                  <Sparkles className="h-3.5 w-3.5" />
                                  정밀분석코멘트
              </div>
                                {hw.aiComment}
              </div>
                            )}

                            <div className="space-y-2">
                              <label className="block text-xs font-semibold text-slate-700">
                                수업내용 피드백
                              </label>
                              <textarea
                                rows={2}
                                value={teacherComments[hw.id] ?? ''}
                                onChange={(e) =>
                                  setTeacherComments((prev) => ({
                                    ...prev,
                                    [hw.id]: e.target.value,
                                  }))
                                }
                                placeholder="예: 오늘 의문문 억양이 아주 좋아졌습니다! 집에서도 칭찬해 주세요."
                                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 outline-none focus:border-[#18c2bd]"
                              />
                              <div className="flex flex-wrap items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => handleSendFeedback(hw)}
                                  disabled={sendingFeedbackId === hw.id || !(teacherComments[hw.id] || '').trim()}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[#18c2bd] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0f9f9a] disabled:opacity-50"
                                >
                                  <Send className="h-3.5 w-3.5" />
                                  {sendingFeedbackId === hw.id
                                    ? '전송 중...'
                                    : '수업내용 피드백 전송'}
                                </button>
                                {hw.teacherComment?.trim() && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    전송 완료
                                  </span>
                                )}
                              </div>
              </div>
              </div>
                        );
                      })}
              </div>
                  )}
                </section>

                {/* 3. Progress Notes */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      3. 수업 진도 메모
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowAllNotes((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#18c2bd]/50 bg-[#e6faf9] px-3 py-1 text-xs font-semibold text-[#0b7a76] transition hover:bg-[#18c2bd] hover:text-white"
                    >
                      {showAllNotes
                        ? '최근 메모만 보기'
                        : `전체 보기 (${detail.progressNotes.length})`}
                    </button>
                  </div>
                  <form onSubmit={handleAddNote} className="flex gap-2">
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="오늘 수업 진도나 특이사항을 입력하세요..."
                      className="flex-1 rounded-full border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm outline-none focus:border-[#18c2bd] focus:bg-white"
                    />
                    <button
                      type="submit"
                      className="rounded-full bg-[#18c2bd] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0f9f9a]"
                    >
                      저장
                    </button>
                  </form>
                  <div className={`space-y-2 ${showAllNotes ? 'max-h-72 overflow-y-auto pr-1' : ''}`}>
                    {(showAllNotes
                      ? detail.progressNotes
                      : detail.progressNotes.slice(0, 1)
                    ).map((n) => (
                      <div
                        key={n.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-xs"
                      >
                        <div className="flex justify-between text-slate-400 mb-1">
                          <span className="font-semibold text-slate-700">{n.authorName}</span>
                          <span>{n.createdAt.slice(0, 10)}</span>
              </div>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-slate-800">{n.content}</p>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(n.id)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500 hover:border-red-300 hover:text-red-600"
                          >
                            <Trash2 className="h-3 w-3" />
                            삭제
                          </button>
                        </div>
              </div>
                    ))}
              </div>
                </section>

                {/* 4. Free Talking Analysis & Parent Dispatch */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      4. 원어민 프리토킹 종합 분석 &amp; 학부모 전송
                    </h3>
                    <div className="relative flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFtDatePickerOpen((v) => !v)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#18c2bd]/50 bg-[#e6faf9] px-3.5 py-1.5 text-xs font-semibold text-[#0b7a76] transition hover:bg-[#18c2bd] hover:text-white"
                      >
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        {ftFilterDate || detail.today} · 날짜별로 보기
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
                            value={ftFilterDate || detail.today}
                            onChange={(e) => {
                              setFtFilterDate(e.target.value || detail.today);
                              setFtDatePickerOpen(false);
                            }}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#18c2bd]"
                          />
                          {detail.freeTalkReports && detail.freeTalkReports.length > 0 && (
                            <div className="pt-1">
                              <div className="text-[10px] font-semibold text-slate-400 mb-1.5">
                                프리토킹 기록이 있는 날짜
                              </div>
                              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                                {Array.from(
                                  new Set(detail.freeTalkReports.map((r) => r.date)),
                                ).map((d) => (
                                  <button
                                    key={d}
                                    type="button"
                                    onClick={() => {
                                      setFtFilterDate(d);
                                      setFtDatePickerOpen(false);
                                    }}
                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                                      (ftFilterDate || detail.today) === d
                                        ? 'bg-[#18c2bd] text-white'
                                        : 'bg-slate-100 text-slate-700 hover:bg-[#e6faf9]'
                                    }`}
                                  >
                                    {d}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  {(detail.freeTalkReports || []).filter(
                    (r) => r.date === (ftFilterDate || detail.today),
                  ).length === 0 ? (
                    <p className="text-sm text-slate-400 py-4 text-center">
                      {ftFilterDate || detail.today}에 제출된 원어민 프리토킹 기록이 없습니다.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {(detail.freeTalkReports || [])
                        .filter((r) => r.date === (ftFilterDate || detail.today))
                        .map((ft) => {
                        const diff =
                          ft.previousOverallScore !== undefined
                            ? ft.overallScore - ft.previousOverallScore
                            : null;
                        return (
                          <div
                            key={ft.id}
                            className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-500">{ft.date}</span>
                                <span className="rounded-full bg-[#e6faf9] px-2.5 py-0.5 text-[11px] font-bold text-[#0b7a76]">
                                  {ft.difficulty.toUpperCase()} · {ft.turnCount}턴
                                </span>
                                {diff !== null && (
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                      diff >= 0
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                                    }`}
                                  >
                                    이전 대비 {diff >= 0 ? `+${diff}점 향상` : `${diff}점`}
                                  </span>
                                )}
                              </div>
                              <span className="text-sm font-bold text-slate-900">
                                종합 {ft.overallScore}점
                              </span>
                            </div>

                            {/* 5-Area Bar Graph */}
                            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                              {[
                                { label: '대답 속도', val: ft.scores.responseSpeed },
                                { label: '발음', val: ft.scores.pronunciation },
                                { label: '응용력', val: ft.scores.application },
                                { label: '단어 선택', val: ft.scores.vocabulary },
                                { label: '엑센트', val: ft.scores.accent },
                              ].map((bar) => (
                                <div
                                  key={bar.label}
                                  className="rounded-xl border border-slate-200 bg-white p-2.5"
                                >
                                  <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                                    <span>{bar.label}</span>
                                    <span className="font-bold text-slate-900">{bar.val}</span>
                                  </div>
                                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                    <div
                                      className="h-full rounded-full bg-[#18c2bd]"
                                      style={{ width: `${bar.val}%` }}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>

                            <p className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-700 leading-relaxed">
                              {ft.summaryComment}
                            </p>

                            <div className="flex items-center justify-between">
                              <span className="text-[11px] text-slate-400">
                                평균 응답 시간: {ft.avgResponseSec}초
                              </span>
                              <button
                                type="button"
                                onClick={() => handleSendFreeTalkToParent(ft.id)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#18c2bd] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0f9f9a]"
                              >
                                <Send className="h-3.5 w-3.5" />
                                {ft.sentToParent ? '학부모에게 재전송' : '학부모에게 전송하기'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Mission Calendar Modal */}
      {detail && (
        <MissionCalendarModal
          open={calendarModalOpen}
          onClose={() => setCalendarModalOpen(false)}
          missionDays={detail.missionDays}
          coupons={detail.coupons}
          initialMonthKey={detail.today.slice(0, 7)}
          today={detail.today}
          freePassCount={detail.freePassCount || 0}
          freePassUsedDays={detail.freePassUsedDays || []}
          openedRandomBoxes={detail.openedRandomBoxes || []}
          dailyProgress={detail.dailyProgress || {}}
          interactive={false}
        />
      )}

      {/* Monthly Report Modal */}
      {detail && (
        <MonthlyReportModal
          open={monthlyReportOpen}
          onClose={() => setMonthlyReportOpen(false)}
          studentName={detail.student.name}
          studentGrade={detail.student.grade}
          studentUsername={detail.student.username}
          academyName={user?.academyName}
          today={detail.today}
          monthKey={reportMonthKey || detail.today.slice(0, 7)}
          onChangeMonthKey={setReportMonthKey}
          missionDays={detail.missionDays}
          assignments={detail.assignments}
        />
      )}

      {/* Homework Inspection Modal */}
      {inspectHw && detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <Headphones className="h-3 w-3" />
                    학생 녹음 숙제 검사
                  </span>
                  <span className="text-xs text-slate-400">{inspectHw.date}</span>
              </div>
                <h3 className="mt-2 text-lg font-bold text-slate-900">
                  {detail.student.name}님의 스피킹 쉐도잉 녹음
                </h3>
              </div>
              <button
                onClick={() => {
                  stopInspectPlayback();
                  setInspectHw(null);
                }}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Dark Navy Audio Player */}
            <div className="rounded-2xl bg-[#0f172a] p-4 text-white space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={inspectAudioLoading}
                    onClick={toggleInspectPlay}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-500 text-white transition hover:bg-orange-400 disabled:opacity-50"
                  >
                    {inspectPlaying ? (
                      <Pause className="h-4 w-4" />
                    ) : (
                      <Play className="h-4 w-4 ml-0.5" />
                    )}
                  </button>
                  <div>
                    <div className="text-xs font-bold">
                      {inspectPlaying
                        ? `재생 중 (${inspectIdx + 1}/${inspectHw.sentences.length} 문장)`
                        : '재생 일시 정지됨'}
              </div>
                    <div className="text-[11px] text-slate-400">
                      {inspectAudioLoading
                        ? '학생 녹음 파일 불러오는 중...'
                        : (() => {
                            const recCount =
                              inspectHw.sentenceAnalyses?.filter((a) => Boolean(a.audioDataUrl))
                                .length ?? 0;
                            return recCount > 0
                              ? `학생 실제 녹음 재생 (${recCount}/${inspectHw.sentences.length}문장)`
                              : '이전 과제 녹음 자동 정리됨 (원문 대조 음성)';
                          })()}
              </div>
              </div>
              </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleChangeInspectSpeed(1)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      inspectSpeed === 1
                        ? 'bg-orange-500 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    1배속
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeInspectSpeed(1.75)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      inspectSpeed === 1.75
                        ? 'bg-orange-500 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <Zap className="h-3 w-3" />
                    1.75배
                  </button>
              </div>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-700">
                <div
                  className="h-full rounded-full bg-orange-500 transition-all"
                  style={{
                    width: `${Math.round(((inspectIdx + (inspectPlaying ? 1 : 0)) / Math.max(1, inspectHw.sentences.length)) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {/* Script List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700">
                  대조용 원문 스크립트 ({inspectHw.sentences.length}문장)
                </span>
                <span className="text-[11px] text-slate-400">
                  녹음을 들으면서 학생의 발음과 어휘를 체크하세요
                </span>
              </div>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                {inspectHw.sentences.map((s, idx) => (
                  <div
                    key={s.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (!inspectAudioLoading) playInspectSentence(idx);
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && !inspectAudioLoading) {
                        e.preventDefault();
                        playInspectSentence(idx);
                      }
                    }}
                    className={`cursor-pointer rounded-xl border p-3 transition ${
                      inspectPlaying && inspectIdx === idx
                        ? 'border-orange-300 bg-orange-50/60'
                        : 'border-slate-200 bg-slate-50/50 hover:border-orange-200 hover:bg-orange-50/30'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">
                        #{idx + 1}
                      </span>
                      <div>
                        <div className="text-xs font-bold text-slate-900">{s.english}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{s.korean}</div>
              </div>
              </div>
              </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-[11px] text-slate-400">
                제출 일시:{' '}
                {inspectHw.completedAt
                  ? `${inspectHw.date} ${formatKstTime(inspectHw.completedAt)}`
                  : inspectHw.startedAt
                    ? `${inspectHw.date} ${formatKstTime(inspectHw.startedAt)} 시작`
                    : '미제출'}
              </span>
              <button
                type="button"
                onClick={() => {
                  stopInspectPlayback();
                  setInspectHw(null);
                }}
                className="rounded-xl bg-[#e6faf9] border border-[#18c2bd]/40 px-4 py-2 text-xs font-bold text-[#0b7a76] hover:bg-[#18c2bd] hover:text-white transition"
              >
                검사 완료 및 닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Student Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">새 학생 등록</h3>
              <button
                onClick={() => setAddModalOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateStudent} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    학생 이름
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="예: 박지훈"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#18c2bd]"
                    required
                  />
              </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    학년 / 반
                  </label>
                  <input
                    type="text"
                    value={newGrade}
                    onChange={(e) => setNewGrade(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#18c2bd]"
                  />
              </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    학생 아이디
                  </label>
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewUsername(val);
                      if (!newParentUsername || newParentUsername.startsWith('parent_')) {
                        setNewParentUsername(val ? `parent_${val}` : '');
                      }
                    }}
                    placeholder="예: jihoon"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#18c2bd]"
                    required
                  />
              </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    학생 비밀번호
                  </label>
                  <input
                    type="text"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#18c2bd]"
                    required
                  />
              </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    학부모 아이디
                  </label>
                  <input
                    type="text"
                    value={newParentUsername}
                    onChange={(e) => setNewParentUsername(e.target.value)}
                    placeholder="예: parent_jihoon"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#18c2bd]"
                    required
                  />
              </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    학부모 비밀번호
                  </label>
                  <input
                    type="text"
                    value={newParentPassword}
                    onChange={(e) => setNewParentPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#18c2bd]"
                    required
                  />
              </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-full bg-[#18c2bd] py-3 text-xs font-semibold text-white hover:bg-[#0f9f9a]"
              >
                학생 · 학부모 계정 생성하기
              </button>
            </form>
          </div>
        </div>
      )}

      {detail && (
        <ClassNoteModal
          open={classNoteModalOpen}
          onClose={() => setClassNoteModalOpen(false)}
          studentId={detail.student.id}
          studentName={detail.student.name}
          defaultDate={hwDate || detail.today}
        />
      )}
    </div>
  );
}
