'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Lightbulb,
  MessageCircle,
  PenLine,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  Assignment,
  CurriculumLesson,
  CurriculumSeries,
  StudentCurriculumProgress,
} from '@/lib/types';
import type { LessonScriptResponse } from '@/app/api/admin/lesson-script/route';

interface CatalogItem {
  id: string;
  series: CurriculumSeries;
  order: number;
  book: 1 | 2 | 3;
  chapterNum: number;
  chapterTitle: string;
  unitNum: number;
  pattern: string;
  sentenceCount: number;
}

interface LessonCoachPanelProps {
  studentId: string;
  studentName: string;
  today: string;
  assignments: Assignment[];
  onOpenClassNote: () => void;
  onHomeworkAssigned: () => Promise<void> | void;
}

export function LessonCoachPanel({
  studentId,
  studentName,
  today,
  assignments,
  onOpenClassNote,
  onHomeworkAssigned,
}: LessonCoachPanelProps) {
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [progress, setProgress] = useState<StudentCurriculumProgress | null>(null);
  const [currentLesson, setCurrentLesson] = useState<CurriculumLesson | null>(null);
  const [prevLesson, setPrevLesson] = useState<CurriculumLesson | null>(null);
  const [nextLesson, setNextLesson] = useState<CurriculumLesson | null>(null);
  const [selectedSeries, setSelectedSeries] = useState<CurriculumSeries>('leeyoungji');
  const [selectedBook, setSelectedBook] = useState<1 | 2 | 3>(1);

  const [script, setScript] = useState<LessonScriptResponse | null>(null);
  const [loadingLesson, setLoadingLesson] = useState(true);
  const [loadingScript, setLoadingScript] = useState(false);
  const [activeTab, setActiveTab] = useState<'review' | 'main' | 'personal'>('review');
  const [wrongMarks, setWrongMarks] = useState<Record<number, boolean>>({});

  // Homework dispatch controls
  const [hwDate, setHwDate] = useState(today);
  const [hwRounds, setHwRounds] = useState(1);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [assignFeedback, setAssignFeedback] = useState<string | null>(null);

  // Collapsible manual fallback
  const [manualOpen, setManualOpen] = useState(false);
  const [manualSentences, setManualSentences] = useState('');

  useEffect(() => {
    setHwDate(today);
  }, [today]);

  const fetchScript = useCallback(
    async (lessonId: string) => {
      setLoadingScript(true);
      setWrongMarks({});
      try {
        const res = await fetch('/api/admin/lesson-script', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ studentId, lessonId }),
        });
        if (res.ok) {
          const json = await res.json();
          setScript(json.script || null);
        }
      } finally {
        setLoadingScript(false);
      }
    },
    [studentId],
  );

  useEffect(() => {
    let active = true;
    setLoadingLesson(true);
    setScript(null);
    setAssignFeedback(null);
    setActiveTab('review');

    fetch(`/api/admin/curriculum?studentId=${encodeURIComponent(studentId)}`)
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        setCatalog(json.catalog || []);
        setProgress(json.progress || null);
        setCurrentLesson(json.currentLesson || null);
        setPrevLesson(json.prevLesson || null);
        setNextLesson(json.nextLesson || null);
        if (json.currentLesson) {
          setSelectedSeries(json.currentLesson.series || 'leeyoungji');
          setSelectedBook(json.currentLesson.book);
          fetchScript(json.currentLesson.id);
        }
      })
      .finally(() => {
        if (active) setLoadingLesson(false);
      });

    return () => {
      active = false;
    };
  }, [studentId, fetchScript]);

  const moveToLesson = async (lessonId: string, markCompletedId?: string) => {
    setAssignFeedback(null);
    const res = await fetch('/api/admin/curriculum', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId,
        currentLessonId: lessonId,
        markCompletedId,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      setProgress(json.progress);
      setCurrentLesson(json.currentLesson);
      setPrevLesson(json.prevLesson);
      setNextLesson(json.nextLesson);
      if (json.currentLesson) {
        setSelectedSeries(json.currentLesson.series || 'leeyoungji');
        setSelectedBook(json.currentLesson.book);
        setActiveTab('review');
        fetchScript(json.currentLesson.id);
      }
    }
  };

  const handleSeriesSelect = (series: CurriculumSeries) => {
    setSelectedSeries(series);
    const firstInSeries = catalog.find((c) => c.series === series && c.book === 1) ||
      catalog.find((c) => c.series === series);
    if (firstInSeries && (currentLesson?.series || 'leeyoungji') !== series) {
      setSelectedBook(firstInSeries.book);
      moveToLesson(firstInSeries.id);
    }
  };

  const handleBookSelect = (book: 1 | 2 | 3) => {
    setSelectedBook(book);
    const firstInBook = catalog.find((c) => c.series === selectedSeries && c.book === book);
    if (firstInBook && (currentLesson?.book !== book || (currentLesson?.series || 'leeyoungji') !== selectedSeries)) {
      moveToLesson(firstInBook.id);
    }
  };

  const speakEnglish = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  };

  const getCombinedHomeworkSentences = () => {
    if (!currentLesson) return [] as { english: string; korean: string }[];
    const MAX_HOMEWORK_SENTENCES = 50;

    const base =
      script && script.homeworkSentences.length > 0
        ? script.homeworkSentences
        : currentLesson.sentences.map((eng) => ({ english: eng, korean: '' }));

    const seen = new Set<string>();
    const combined: { english: string; korean: string }[] = [];

    const tryPush = (item: { english: string; korean: string }) => {
      if (combined.length >= MAX_HOMEWORK_SENTENCES) return false;
      const eng = (item.english || '').trim();
      if (!eng) return false;
      const key = eng.toLowerCase().replace(/[.!?]+$/, '');
      if (seen.has(key)) return false;
      seen.add(key);
      combined.push({ english: eng, korean: (item.korean || '').trim() });
      return true;
    };

    // 1) 모든 패턴의 교재 문장 우선 포함 (최대 50문장)
    for (const item of base) {
      tryPush(item);
    }

    // 2) 남은 자리만큼 각 패턴(유닛)의 응용 문장을 라운드 로빈으로 골고루 추려서 채움
    if (combined.length < MAX_HOMEWORK_SENTENCES && script?.main15Min?.length) {
      const unitSwapQueues = script.main15Min.map((block) =>
        (block.bookSentences || []).flatMap((bs) =>
          (bs.wordSwaps || []).map((sw) => ({
            english: sw.targetEnglish,
            korean: sw.korean,
          })),
        ),
      );

      let madeProgress = true;
      const cursors = unitSwapQueues.map(() => 0);
      while (combined.length < MAX_HOMEWORK_SENTENCES && madeProgress) {
        madeProgress = false;
        for (let u = 0; u < unitSwapQueues.length; u++) {
          if (combined.length >= MAX_HOMEWORK_SENTENCES) break;
          const queue = unitSwapQueues[u];
          while (cursors[u] < queue.length) {
            const candidate = queue[cursors[u]++];
            if (tryPush(candidate)) {
              madeProgress = true;
              break;
            }
          }
        }
      }
    }

    return combined;
  };

  const combinedHomework = getCombinedHomeworkSentences();

  const existingHwForDate = assignments.find((a) => a.date === hwDate) || null;

  const getMergedHomeworkSentences = () => {
    if (!existingHwForDate) return combinedHomework;
    const MAX_MERGED = 60;
    const HALF = 30;

    const normKey = (eng: string) => eng.trim().toLowerCase().replace(/[.!?]+$/, '');
    const existingList = existingHwForDate.sentences.map((s) => ({
      english: s.english.trim(),
      korean: (s.korean || '').trim(),
    }));

    const existingKeys = new Set(existingList.map((s) => normKey(s.english)));
    const newUnique = combinedHomework.filter((s) => !existingKeys.has(normKey(s.english)));

    // If both together fit within 60, include 100% of both lessons
    if (existingList.length + newUnique.length <= MAX_MERGED) {
      return [...existingList, ...newUnique];
    }

    // Balanced 50/50 split (up to 30 from Lesson 1 + up to 30 from Lesson 2, filling extras up to 60)
    const takeFromExisting = Math.min(
      existingList.length,
      Math.max(HALF, MAX_MERGED - newUnique.length),
    );
    const takeFromNew = Math.min(newUnique.length, MAX_MERGED - takeFromExisting);

    return [...existingList.slice(0, takeFromExisting), ...newUnique.slice(0, takeFromNew)];
  };

  const mergedHomework = getMergedHomeworkSentences();

  const handleDeleteAssignedHomework = async () => {
    if (!existingHwForDate) return;
    if (!confirm(`${hwDate}에 배부된 숙제(${existingHwForDate.sentences.length}문장)를 삭제하시겠습니까?`)) {
      return;
    }
    setAssigning(true);
    setAssignFeedback(null);
    try {
      const res = await fetch(`/api/admin/students/${studentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'delete_assignment',
          assignmentId: existingHwForDate.id,
        }),
      });
      if (res.ok) {
        await onHomeworkAssigned();
        setAssignFeedback(`${hwDate}에 배부된 숙제를 삭제했습니다. 다시 숙제를 배부할 수 있습니다.`);
      }
    } finally {
      setAssigning(false);
    }
  };

  const handleAssignTodayLesson = async (mode: 'replace' | 'merge' = 'replace') => {
    if (!currentLesson) return;
    const sentences = mode === 'merge' ? getMergedHomeworkSentences() : getCombinedHomeworkSentences();

    const sentencesText = sentences
      .map((s) => (s.korean ? `${s.english} | ${s.korean}` : s.english))
      .join('\n');

    setAssigning(true);
    setAssignFeedback(null);
    try {
      const res = await fetch(`/api/admin/students/${studentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'assign_homework',
          date: hwDate,
          targetRounds: hwRounds,
          sentencesText,
        }),
      });
      if (res.ok) {
        await onHomeworkAssigned();
        const actionMsg =
          mode === 'merge'
            ? `기존 숙제와 합쳐 1개 숙제(${sentences.length}문장)로 배부했습니다!`
            : `쉐도잉 숙제(${sentences.length}문장)를 배부했습니다!`;
        if (autoAdvance && nextLesson) {
          await moveToLesson(nextLesson.id, currentLesson.id);
          setAssignFeedback(
            mode === 'merge'
              ? `2개 진도를 1개 숙제(${sentences.length}문장)로 합쳐 배부하고 다음 진도로 이동했습니다!`
              : `쉐도잉 숙제(${sentences.length}문장)를 배부하고 다음 진도로 이동했습니다!`,
          );
        } else {
          await fetch('/api/admin/curriculum', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              studentId,
              currentLessonId: currentLesson.id,
              markCompletedId: currentLesson.id,
            }),
          });
          setAssignFeedback(actionMsg);
        }
      } else {
        const err = await res.json().catch(() => ({}));
        setAssignFeedback(err.error || '숙제 배부에 실패했습니다.');
      }
    } finally {
      setAssigning(false);
    }
  };

  const handleAssignManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = manualSentences
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const sentences = lines.map((line) => {
      const [en, ko] = line.split('|').map((s) => s.trim());
      return { english: en, korean: ko || '' };
    });

    setAssigning(true);
    try {
      const res = await fetch(`/api/admin/students/${studentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'assign_homework',
          date: hwDate,
          targetRounds: hwRounds,
          sentencesText: manualSentences,
        }),
      });
      if (res.ok) {
        setManualSentences('');
        setManualOpen(false);
        await onHomeworkAssigned();
        setAssignFeedback(`직접 입력한 ${sentences.length}문장을 쉐도잉 숙제로 배부했습니다!`);
      }
    } finally {
      setAssigning(false);
    }
  };

  const handleToggleWrong = (idx: number) => {
    setWrongMarks((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  const reviewTotal = script?.review5Min?.length || 0;
  const reviewXCount = Object.values(wrongMarks).filter(Boolean).length;

  const bookUnits = catalog.filter(
    (c) => c.series === selectedSeries && c.book === selectedBook,
  );
  const isCompleted = currentLesson
    ? progress?.completedLessonIds?.includes(currentLesson.id)
    : false;

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-base font-bold text-slate-900">
            1. 25분 패턴 회화 수업 &amp; 숙제 배부
          </h3>
          <button
            type="button"
            onClick={onOpenClassNote}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#18c2bd]/60 bg-[#e6faf9] px-3 py-1 text-xs font-bold text-[#0b7a76] transition hover:bg-[#18c2bd] hover:text-white"
          >
            <PenLine className="h-3.5 w-3.5" />
            필기
          </button>
        </div>

        {currentLesson && (
          <div className="flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">
              <Clock className="h-3.5 w-3.5 text-[#0f9f9a]" />
              총 25분 (3·18·4)
            </span>
            {isCompleted && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                완료된 진도
              </span>
            )}
          </div>
        )}
      </div>

      {/* Curriculum Progress Selector */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
        {/* Series Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 mr-1">교재 선택</span>
            {([
              { id: 'leeyoungji' as const, label: '이영지 교재' },
              { id: 'chatter' as const, label: '채터시리즈' },
              { id: 'travel' as const, label: '여행영어' },
              { id: 'toeic_speaking' as const, label: '토익스피킹' },
            ]).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handleSeriesSelect(s.id)}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                  selectedSeries === s.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-400'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-semibold text-slate-400">
            {selectedSeries === 'chatter'
              ? '초등·중등·고등 핵심패턴 각 128개 (11주 · 22일 완성)'
              : selectedSeries === 'travel'
                ? '출국~귀국 여행영어 핵심패턴 128 (11주 · 22일 완성)'
                : selectedSeries === 'toeic_speaking'
                  ? 'Part 1~5 토익스피킹 핵심패턴 128 (11주 · 22일 완성)'
                  : '이영지 1·2·3권 패턴 회화'}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedSeries === 'travel' || selectedSeries === 'toeic_speaking' ? (
              <span className="rounded-full bg-[#18c2bd] px-3 py-1 text-xs font-bold text-white">
                {selectedSeries === 'travel' ? '여행영어 핵심패턴 128' : '토익스피킹 핵심패턴 128'}
              </span>
            ) : (
              ([1, 2, 3] as const).map((b) => {
                const label =
                  selectedSeries === 'chatter'
                    ? b === 1
                      ? '1권 초등·기초'
                      : b === 2
                        ? '2권 중등·중급'
                        : '3권 고등·고급'
                    : `${b}권`;
                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() => handleBookSelect(b)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      selectedBook === b
                        ? 'bg-[#18c2bd] text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:border-[#18c2bd]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!prevLesson}
              onClick={() => prevLesson && moveToLesson(prevLesson.id)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#18c2bd] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              이전 진도
            </button>
            <button
              type="button"
              disabled={!nextLesson}
              onClick={() => nextLesson && moveToLesson(nextLesson.id)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#18c2bd] disabled:opacity-40"
            >
              다음 진도
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#0f9f9a] shrink-0" />
          <select
            value={currentLesson?.id || ''}
            onChange={(e) => e.target.value && moveToLesson(e.target.value)}
            disabled={loadingLesson}
            className="flex-1 min-w-[200px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-[#18c2bd]"
          >
            {bookUnits.map((u) => (
              <option key={u.id} value={u.id}>
                {u.chapterTitle} · {u.pattern} ({u.sentenceCount}문장)
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={loadingScript || !currentLesson}
            onClick={() => currentLesson && fetchScript(currentLesson.id)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#18c2bd] hover:text-[#0b7a76] disabled:opacity-50"
            title="스크립트 새로 생성"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingScript ? 'animate-spin' : ''}`} />
            스크립트 새로고침
          </button>
        </div>
      </div>

      {/* 25-Min 3-Step Script Tabs */}
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'review' as const, label: '① 복습 (3분)' },
            { id: 'main' as const, label: '② 본수업 (18분)' },
            { id: 'personal' as const, label: '③ 실전회화 (4분)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl border p-2.5 text-center transition ${
                activeTab === tab.id
                  ? 'border-[#18c2bd] bg-[#e6faf9] text-[#0b7a76]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-[#18c2bd]/60'
              }`}
            >
              <div className="text-xs font-bold">{tab.label}</div>
            </button>
          ))}
        </div>

        {/* Script Content */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 min-h-[200px]">
          {loadingScript || loadingLesson ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
              <Sparkles className="h-5 w-5 text-[#18c2bd] animate-pulse" />
              <span>{studentName} 학생의 25분 패턴 회화 스크립트를 구성하고 있습니다...</span>
            </div>
          ) : !script ? (
            <div className="py-10 text-center text-xs text-slate-400">
              진도를 선택하면 25분 수업 스크립트가 자동으로 생성됩니다.
            </div>
          ) : activeTab === 'review' ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <div className="text-xs font-bold text-[#0b7a76]">
                  [복습 3분] 틀린 문장만 X 표시 (다시 클릭하면 해제)
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600">
                    총 {reviewTotal}문장
                  </span>
                  {reviewXCount > 0 && (
                    <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-rose-600">
                      X {reviewXCount}
                    </span>
                  )}
                </div>
              </div>

              {script.review5Min.map((item, idx) => {
                const isWrong = Boolean(wrongMarks[idx]);
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-3 flex items-start justify-between gap-3 transition ${
                      isWrong
                        ? 'border-rose-300 bg-rose-50/70'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0 flex-1 break-keep">
                      <div className="text-xs font-bold text-slate-900 leading-relaxed">
                        {idx + 1}. 선생님: &ldquo;{item.koreanPrompt}&rdquo;
                      </div>
                      <div className="text-xs text-[#0f9f9a] font-semibold leading-relaxed">
                        → 학생 정답: {item.englishAnswer}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() => speakEnglish(item.englishAnswer)}
                        className="rounded-full border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-[#18c2bd] hover:text-[#0f9f9a]"
                        title="발음 듣기"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleWrong(idx)}
                        title={isWrong ? 'X 표시 해제' : '틀린 문장 X 표시'}
                        className={`h-7 w-7 rounded-full border text-xs font-extrabold transition flex items-center justify-center ${
                          isWrong
                            ? 'border-rose-500 bg-rose-500 text-white'
                            : 'border-slate-200 bg-white text-slate-300 hover:border-rose-400 hover:text-rose-500'
                        }`}
                      >
                        X
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : activeTab === 'main' ? (() => {
            const bookCount = script.main15Min.reduce(
              (sum, b) => sum + (b.bookSentences?.length || 0),
              0,
            );
            const swapCount = script.main15Min.reduce(
              (sum, b) =>
                sum +
                (b.bookSentences || []).reduce((s2, bs) => s2 + (bs.wordSwaps?.length || 0), 0),
              0,
            );
            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#0b7a76]">
                    [본수업 18분] 교재 문장 + 문장당 단어 교체 2개씩 따라 말하기
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">
                      교재 {bookCount}문장
                    </span>
                    <span className="rounded-full bg-[#e6faf9] border border-[#18c2bd]/40 px-2.5 py-0.5 text-[#0b7a76]">
                      단어교체 {swapCount}문장
                    </span>
                    <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-white">
                      총 {bookCount + swapCount}문장
                    </span>
                  </div>
                </div>

                {script.main15Min.map((block, idx) => {
                  const unitSwapCount = block.bookSentences.reduce(
                    (s, bs) => s + (bs.wordSwaps?.length || 0),
                    0,
                  );
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-white">
                          {block.unitLabel}
                        </span>
                        <span className="text-[11px] text-slate-400 font-semibold">
                          교재 {block.bookSentences.length} + 단어교체 {unitSwapCount}
                        </span>
                      </div>

                      {block.teachingTip && (
                        <div className="rounded-lg border border-amber-200/80 bg-amber-50/80 px-3 py-2 text-xs text-amber-950 flex items-start gap-2">
                          <Lightbulb className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold text-amber-800">쉬운 설명 팁: </span>
                            <span>{block.teachingTip}</span>
                          </div>
                        </div>
                      )}

                      <div className="text-xs font-medium text-slate-600">
                        💬 {block.teacherLead}
                      </div>

                      <div className="space-y-2.5">
                        {block.bookSentences.map((bs, bIdx) => (
                          <div
                            key={bIdx}
                            className="rounded-lg border border-[#18c2bd]/25 bg-[#e6faf9]/40 p-2.5 space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-3 text-xs">
                              <div className="min-w-0 flex-1 break-keep leading-relaxed">
                                <span className="font-bold text-slate-900">
                                  {bIdx + 1}. {bs.english}
                                </span>{' '}
                                <span className="text-slate-500">({bs.korean})</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => speakEnglish(bs.english)}
                                className="rounded-full bg-white border border-slate-200 p-1 text-slate-500 hover:border-[#18c2bd] hover:text-[#0f9f9a] shrink-0 mt-0.5"
                              >
                                <Volume2 className="h-3 w-3" />
                              </button>
                            </div>

                            {bs.wordSwaps && bs.wordSwaps.length > 0 && (
                              <div className="pl-2.5 space-y-1.5 border-l-2 border-[#18c2bd]/50">
                                {bs.wordSwaps.map((sw, sIdx) => (
                                  <div
                                    key={sIdx}
                                    className="flex items-start justify-between gap-3 text-[11px]"
                                  >
                                    <div className="min-w-0 flex-1 break-keep leading-relaxed">
                                      <span className="text-slate-500">{sw.teacherCue}</span>{' '}
                                      <strong className="text-slate-900">{sw.targetEnglish}</strong>{' '}
                                      <span className="text-slate-400">({sw.korean})</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => speakEnglish(sw.targetEnglish)}
                                      className="rounded-full bg-white/80 border border-slate-200/80 p-1 text-slate-400 hover:border-[#18c2bd] hover:text-[#0f9f9a] shrink-0 mt-0.5"
                                    >
                                      <Volume2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })() : (
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[#0b7a76]">
                [실전회화 4분] 오늘 배운 패턴으로 학생 본인의 이야기 질문하기
              </div>
              {script.personal5Min.map((q, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-sm font-bold text-slate-900 flex items-start gap-1.5 min-w-0 flex-1 break-keep leading-relaxed">
                      <MessageCircle className="h-4 w-4 text-[#0f9f9a] shrink-0 mt-0.5" />
                      <span>
                        {idx + 1}. {q.teacherQuestion}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakEnglish(q.teacherQuestion)}
                      className="rounded-full border border-slate-200 p-1.5 text-slate-500 hover:border-[#18c2bd] hover:text-[#0f9f9a] shrink-0"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="text-xs text-slate-500">안내: {q.koreanGuide}</div>
                  <div className="text-xs font-semibold text-emerald-700 bg-emerald-50/70 rounded-lg px-2.5 py-1.5">
                    학생 대답 예시: {q.sampleReply}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* One-Click Homework Dispatch Bar */}
      <div className="rounded-2xl border border-[#18c2bd]/40 bg-[#e6faf9]/40 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={hwDate}
              onChange={(e) => setHwDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#18c2bd]"
            />
            <select
              value={hwRounds}
              onChange={(e) => setHwRounds(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#18c2bd]"
            >
              <option value={1}>1회 (기본)</option>
              <option value={2}>2회</option>
              <option value={3}>3회</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={(e) => setAutoAdvance(e.target.checked)}
                className="rounded border-slate-300 text-[#18c2bd] focus:ring-[#18c2bd]"
              />
              배부 후 다음 진도로 이동
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {existingHwForDate ? (
              <>
                <button
                  type="button"
                  disabled={assigning || !currentLesson}
                  onClick={() => handleAssignTodayLesson('merge')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#18c2bd] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0f9f9a] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {assigning ? '처리 중...' : `오늘 숙제에 합치기 (총 ${mergedHomework.length}문장)`}
                </button>
                <button
                  type="button"
                  disabled={assigning || !currentLesson}
                  onClick={() => handleAssignTodayLesson('replace')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#18c2bd] bg-white px-4 py-2 text-xs font-bold text-[#0b7a76] transition hover:bg-[#e6faf9] disabled:opacity-50"
                >
                  새 숙제로 교체 ({combinedHomework.length}문장)
                </button>
                <button
                  type="button"
                  disabled={assigning}
                  onClick={handleDeleteAssignedHomework}
                  className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  숙제 삭제 ({existingHwForDate.sentences.length}문장)
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={assigning || !currentLesson}
                onClick={() => handleAssignTodayLesson('replace')}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#18c2bd] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0f9f9a] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {assigning ? '처리 중...' : `오늘 배운 문장 숙제주기 (${combinedHomework.length}문장)`}
              </button>
            )}
            <button
              type="button"
              onClick={() => setManualOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold transition ${
                manualOpen
                  ? 'bg-slate-900 text-white hover:bg-slate-800'
                  : 'border border-slate-300 bg-white text-slate-800 hover:border-slate-900'
              }`}
            >
              <PenLine className="h-3.5 w-3.5" />
              개별숙제주기
              {manualOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {manualOpen && (
          <form
            onSubmit={handleAssignManual}
            className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-800">
                개별 숙제 직접 입력 (줄마다 영어 문장 | 한국어 뜻 형식, 영어만 써도 자동 번역)
              </div>
              {manualSentences.trim() && (
                <button
                  type="button"
                  onClick={() => setManualSentences('')}
                  className="text-[11px] font-semibold text-slate-400 hover:text-rose-600"
                >
                  내용 지우기
                </button>
              )}
            </div>
            <textarea
              rows={5}
              value={manualSentences}
              onChange={(e) => setManualSentences(e.target.value)}
              placeholder={
                'I go to school. | 나는 학교에 간다.\nShe likes apples. | 그녀는 사과를 좋아한다.\n(영어 문장만 줄바꿈해서 넣어도 한국어 뜻이 자동 생성됩니다)'
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed outline-none focus:border-[#18c2bd] focus:bg-white"
              required
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500">
                입력된 문장:{' '}
                <strong className="text-slate-900">
                  {manualSentences
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean).length}
                  문장
                </strong>{' '}
                · 날짜 {hwDate} · {hwRounds}회
              </span>
              <button
                type="submit"
                disabled={assigning || !manualSentences.trim()}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-5 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {assigning ? '배부 중...' : `${studentName} 학생에게 개별 숙제 배부하기`}
              </button>
            </div>
          </form>
        )}

        {assignFeedback && (
          <div className="rounded-xl bg-white border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700">
            ✓ {assignFeedback}
          </div>
        )}
      </div>
    </section>
  );
}
