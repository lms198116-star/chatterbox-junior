'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Mic,
  Pause,
  Play,
  Square,
  Volume2,
} from 'lucide-react';
import type { Assignment, RewardCoupon, SentenceAnalysis } from '@/lib/types';

function computeWordMatchScore(target: string, spoken: string): number {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter(Boolean);
  const tWords = clean(target);
  const sWords = clean(spoken);
  if (tWords.length === 0 || sWords.length === 0) return 86;
  let hits = 0;
  for (const w of tWords) {
    if (sWords.includes(w)) hits++;
  }
  const ratio = hits / tWords.length;
  return Math.max(72, Math.min(98, Math.round(70 + ratio * 28)));
}

type SpeechRecInstance = {
  lang: string;
  interimResults: boolean;
  onresult: (e: {
    results: ArrayLike<
      ArrayLike<{ transcript: string }> & { isFinal?: boolean }
    >;
  }) => void;
  onend: () => void;
  onerror: (e?: { error?: string }) => void;
  start: () => void;
  stop: () => void;
};

function getSpeechRecConstructor(): (new () => SpeechRecInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecInstance;
    webkitSpeechRecognition?: new () => SpeechRecInstance;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export default function StudyPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const assignmentId = params.id;

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [slowMode, setSlowMode] = useState(false);

  const [autoFlow, setAutoFlow] = useState(false);
  const [autoStatus, setAutoStatus] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedMap, setRecordedMap] = useState<
    Record<
      string,
      {
        audioUrl?: string;
        audioDataUrl?: string;
        accuracy: number;
        fluency: number;
        transcript?: string;
      }
    >
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [completedBanner] = useState<{
    doneAll: boolean;
    coupons: RewardCoupon[];
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<SpeechRecInstance | null>(null);
  const transcriptRef = useRef<string>('');
  const recordStartRef = useRef<number>(0);

  const autoFlowRef = useRef(false);
  const slowModeRef = useRef(false);
  const assignmentRef = useRef<Assignment | null>(null);
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    slowModeRef.current = slowMode;
  }, [slowMode]);

  useEffect(() => {
    assignmentRef.current = assignment;
  }, [assignment]);

  const stopAllAudio = useCallback(() => {
    if (autoTimerRef.current) {
      clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    setIsRecording(false);
    try {
      speechRecRef.current?.stop();
    } catch {}
    speechRecRef.current = null;
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {}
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
          setAssignment(data.assignment);
          try {
            const saved = localStorage.getItem(`chatter_j_study_${assignmentId}`);
            if (saved) {
              const parsed = JSON.parse(saved) as {
                currentIdx?: number;
                recordedMap?: Record<
                  string,
                  { audioUrl?: string; accuracy: number; fluency: number; transcript?: string }
                >;
              };
              if (typeof parsed.currentIdx === 'number') {
                setCurrentIdx(
                  Math.min(parsed.currentIdx, Math.max(0, data.assignment.sentences.length - 1)),
                );
              }
              if (parsed.recordedMap) {
                setRecordedMap(parsed.recordedMap);
              }
            }
          } catch {}
          fetch(`/api/assignments/${assignmentId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'start' }),
          }).catch(() => {});
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      autoFlowRef.current = false;
      stopAllAudio();
    };
  }, [assignmentId, router, stopAllAudio]);

  useEffect(() => {
    if (!assignment) return;
    try {
      const serializableMap: Record<
        string,
        { accuracy: number; fluency: number; transcript?: string }
      > = {};
      for (const [k, v] of Object.entries(recordedMap)) {
        serializableMap[k] = {
          accuracy: v.accuracy,
          fluency: v.fluency,
          transcript: v.transcript,
        };
      }
      localStorage.setItem(
        `chatter_j_study_${assignmentId}`,
        JSON.stringify({ currentIdx, recordedMap: serializableMap }),
      );
    } catch {}
  }, [assignment, assignmentId, currentIdx, recordedMap]);

  /**
   * Hands-free auto-shadowing step:
   * 1) Native TTS speaks sentence at idx
   * 2) Automatically starts speech recognition + recording
   * 3) Once speech is recognized, saves score and automatically moves to idx + 1
   */
  const runAutoStep = useCallback((idx: number) => {
    const currentAssignment = assignmentRef.current;
    if (!currentAssignment || !autoFlowRef.current) return;
    const target = currentAssignment.sentences[idx];
    if (!target) {
      autoFlowRef.current = false;
      setAutoFlow(false);
      setAutoStatus('모든 문장 쉐도잉을 완료했습니다! 아래 완료 제출 버튼을 눌러주세요.');
      return;
    }

    setCurrentIdx(idx);
    setAutoStatus('원어민 음성을 잘 들어보세요...');

    const startAutoListen = () => {
      if (!autoFlowRef.current) return;
      const SpeechRec = getSpeechRecConstructor();
      if (!SpeechRec) {
        autoFlowRef.current = false;
        setAutoFlow(false);
        setAutoStatus('이 브라우저는 자동 음성인식을 지원하지 않아 수동 녹음을 사용해 주세요.');
        return;
      }

      transcriptRef.current = '';
      recordStartRef.current = Date.now();
      setIsRecording(true);
      setAutoStatus('지금 따라 말해보세요! (음성 인식 중...)');

      let gotResult = false;
      let latestInterim = '';
      let permissionBlocked = false;
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = true;

      // On desktop PC (where mic sharing works), also capture lightweight 16kbps audio
      // so the teacher can listen to the student's actual voice in 숙제 검사.
      // On mobile OS, keep SpeechRecognition exclusive to avoid hardware mic conflict.
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      let autoRecorder: MediaRecorder | null = null;
      let autoStream: MediaStream | null = null;
      const autoChunks: Blob[] = [];
      if (!isMobile && navigator.mediaDevices?.getUserMedia) {
        navigator.mediaDevices
          .getUserMedia({ audio: true })
          .then((stream) => {
            if (gotResult || !autoFlowRef.current) {
              stream.getTracks().forEach((t) => t.stop());
              return;
            }
            autoStream = stream;
            const mr = new MediaRecorder(stream, { audioBitsPerSecond: 16000 });
            mr.ondataavailable = (e) => {
              if (e.data.size > 0) autoChunks.push(e.data);
            };
            autoRecorder = mr;
            mediaRecorderRef.current = mr;
            mr.start();
          })
          .catch(() => {});
      }

      const finishAndAdvance = (spoken: string) => {
        setIsRecording(false);
        try {
          rec.stop();
        } catch {}
        const accuracy = computeWordMatchScore(target.english, spoken);
        const elapsedMs = Date.now() - recordStartRef.current;
        const fluency = Math.min(96, Math.max(82, elapsedMs > 900 ? accuracy - 2 : 85));

        const saveRec = (audioUrl?: string, audioDataUrl?: string) => {
          setRecordedMap((prev) => ({
            ...prev,
            [target.id]: {
              audioUrl,
              audioDataUrl,
              accuracy,
              fluency,
              transcript: spoken,
            },
          }));
        };

        if (autoRecorder && autoRecorder.state !== 'inactive') {
          autoRecorder.onstop = () => {
            autoStream?.getTracks().forEach((t) => t.stop());
            const blob = new Blob(autoChunks, { type: 'audio/webm' });
            const audioUrl = URL.createObjectURL(blob);
            const reader = new FileReader();
            reader.onloadend = () => {
              const audioDataUrl = typeof reader.result === 'string' ? reader.result : undefined;
              saveRec(audioUrl, audioDataUrl);
            };
            reader.readAsDataURL(blob);
          };
          try {
            autoRecorder.stop();
          } catch {
            autoStream?.getTracks().forEach((t) => t.stop());
            saveRec();
          }
        } else {
          autoStream?.getTracks().forEach((t) => t.stop());
          saveRec();
        }

        const nextIdx = idx + 1;
        if (nextIdx < currentAssignment.sentences.length) {
          setAutoStatus(`인식 완료! (${accuracy}%) 다음 문장으로 넘어갑니다...`);
          autoTimerRef.current = setTimeout(() => {
            if (autoFlowRef.current) {
              runAutoStep(nextIdx);
            }
          }, 800);
        } else {
          autoFlowRef.current = false;
          setAutoFlow(false);
          setAutoStatus('모든 문장 쉐도잉 완료! 아래 완료 제출 버튼을 눌러주세요.');
        }
      };

      rec.onresult = (event) => {
        let finalTranscript = '';
        let interimTranscript = '';
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          const text = (item?.[0]?.transcript || '').trim();
          if (!text) continue;
          if (item.isFinal) {
            finalTranscript += (finalTranscript ? ' ' : '') + text;
          } else {
            interimTranscript += (interimTranscript ? ' ' : '') + text;
          }
        }
        if (interimTranscript) {
          latestInterim = interimTranscript;
        }
        if (finalTranscript && !gotResult) {
          gotResult = true;
          transcriptRef.current = finalTranscript;
          finishAndAdvance(finalTranscript);
        }
      };

      rec.onerror = (event) => {
        const err = event?.error || '';
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          permissionBlocked = true;
          autoFlowRef.current = false;
          setAutoFlow(false);
          setIsRecording(false);
          setAutoStatus('마이크 권한이 차단되어 있습니다. 브라우저 설정에서 마이크를 허용해 주세요.');
        }
      };

      rec.onend = () => {
        setIsRecording(false);
        if (permissionBlocked) return;
        if (!gotResult && latestInterim) {
          gotResult = true;
          transcriptRef.current = latestInterim;
          finishAndAdvance(latestInterim);
          return;
        }
        if (!gotResult && autoFlowRef.current) {
          setAutoStatus('목소리가 인식되지 않았어요. 다시 따라 말해보세요...');
          autoTimerRef.current = setTimeout(() => {
            if (autoFlowRef.current) {
              startAutoListen();
            }
          }, 600);
        }
      };

      try {
        speechRecRef.current = rec;
        rec.start();
      } catch {
        setIsRecording(false);
        autoFlowRef.current = false;
        setAutoFlow(false);
      }
    };

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(target.english);
      utter.lang = 'en-US';
      utter.rate = slowModeRef.current ? 0.78 : 0.96;
      utter.onend = () => {
        if (autoFlowRef.current) {
          autoTimerRef.current = setTimeout(() => {
            if (autoFlowRef.current) startAutoListen();
          }, 250);
        }
      };
      utter.onerror = () => {
        if (autoFlowRef.current) {
          autoTimerRef.current = setTimeout(() => {
            if (autoFlowRef.current) startAutoListen();
          }, 250);
        }
      };
      window.speechSynthesis.speak(utter);
    } else {
      startAutoListen();
    }
  }, []);

  const handleToggleAutoFlow = () => {
    if (autoFlow) {
      autoFlowRef.current = false;
      setAutoFlow(false);
      setAutoStatus(null);
      stopAllAudio();
    } else {
      stopAllAudio();
      autoFlowRef.current = true;
      setAutoFlow(true);
      runAutoStep(currentIdx);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-sm text-neutral-400">
        과제를 불러오는 중...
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

  const sentences = assignment.sentences;
  const sentence = sentences[currentIdx];
  const recordedCount = sentences.filter((s) => recordedMap[s.id]).length;
  const allRecorded = recordedCount === sentences.length;

  const playNative = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(sentence.english);
    utter.lang = 'en-US';
    utter.rate = slowMode ? 0.78 : 0.96;
    window.speechSynthesis.speak(utter);
  };

  const stopRecording = () => {
    setIsRecording(false);
    const elapsedMs = Date.now() - recordStartRef.current;

    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {}
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      const spoken = transcriptRef.current;
      const accuracy = spoken
        ? computeWordMatchScore(sentence.english, spoken)
        : 86 + (sentence.index % 7);
      const fluency = Math.min(96, Math.max(82, elapsedMs > 1200 ? accuracy - 2 : 85));

      setRecordedMap((prev) => ({
        ...prev,
        [sentence.id]: { accuracy, fluency, transcript: spoken || undefined },
      }));
    }
  };

  const startRecording = async () => {
    if (autoFlow) {
      autoFlowRef.current = false;
      setAutoFlow(false);
      setAutoStatus(null);
      stopAllAudio();
    }
    if (isRecording) {
      stopRecording();
      return;
    }

    transcriptRef.current = '';
    recordStartRef.current = Date.now();
    setIsRecording(true);

    const SpeechRec = getSpeechRecConstructor();
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'en-US';
        rec.interimResults = false;
        rec.onresult = (event) => {
          const text = event.results?.[0]?.[0]?.transcript || '';
          transcriptRef.current = text;
        };
        rec.onerror = () => {};
        rec.onend = () => {};
        rec.start();
        speechRecRef.current = rec;
      } catch {
        speechRecRef.current = null;
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream, { audioBitsPerSecond: 16000 });
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const audioUrl = URL.createObjectURL(blob);
        const spoken = transcriptRef.current;
        const accuracy = spoken
          ? computeWordMatchScore(sentence.english, spoken)
          : 87 + (sentence.index % 6);
        const fluency = Math.min(96, Math.max(82, accuracy - 3));

        const reader = new FileReader();
        reader.onloadend = () => {
          const audioDataUrl = typeof reader.result === 'string' ? reader.result : undefined;
          setRecordedMap((prev) => ({
            ...prev,
            [sentence.id]: {
              audioUrl,
              audioDataUrl,
              accuracy,
              fluency,
              transcript: spoken || undefined,
            },
          }));
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = mr;
      mr.start();
    } catch {
      mediaRecorderRef.current = null;
    }
  };

  const playMyRecording = () => {
    const rec = recordedMap[sentence.id];
    if (rec?.audioUrl) {
      const audio = new Audio(rec.audioUrl);
      audio.play();
    }
  };

  const handleCompleteRound = async () => {
    autoFlowRef.current = false;
    setAutoFlow(false);
    stopAllAudio();
    setSubmitting(true);
    const sentenceAnalyses: SentenceAnalysis[] = sentences.map((s) => {
      const rec = recordedMap[s.id];
      const acc = rec?.accuracy ?? 86;
      const flu = rec?.fluency ?? 84;
      const accent = Math.min(98, Math.round((acc + flu) / 2) + (s.index % 3));
      const confidence = Math.min(98, flu + 3);
      return {
        sentenceId: s.id,
        english: s.english,
        korean: s.korean,
        accuracy: acc,
        fluency: flu,
        accent,
        confidence,
        wellDone:
          acc >= 88
            ? '핵심 단어의 발음과 문장 리듬이 또렷하고 안정적입니다.'
            : '문장을 끝까지 자신감 있게 소리 내어 읽었습니다.',
        toImprove:
          acc < 88
            ? '강세가 들어가는 단어의 모음을 조금 더 길고 분명하게 발음해 보세요.'
            : '단어와 단어 사이를 자연스럽게 이어 읽으면 유창성이 더 높아집니다.',
        recorded: Boolean(rec),
        spokenTranscript: rec?.transcript,
        audioDataUrl: rec?.audioDataUrl,
      };
    });

    try {
      const res = await fetch(`/api/assignments/${assignment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_shadowing_round',
          sentenceAnalyses,
        }),
      });
      if (res.ok) {
        try {
          localStorage.removeItem(`chatter_j_study_${assignmentId}`);
        } catch {}
        router.push(`/puzzle/${assignment.id}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const goToSentence = (nextIdx: number) => {
    autoFlowRef.current = false;
    setAutoFlow(false);
    setAutoStatus(null);
    stopAllAudio();
    setCurrentIdx(nextIdx);
  };

  const currentRec = recordedMap[sentence.id];

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-5">
          <Link
            href="/homeworks"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-900"
          >
            <ArrowLeft className="h-4 w-4" />
            과제 목록으로
          </Link>
          <span className="text-xs font-semibold text-neutral-500">
            {assignment.date} 수업 쉐도잉
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8 space-y-6">
        {/* Progress Header */}
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-neutral-800">
            <span>{assignment.title}</span>
            <div className="flex items-center gap-2">
              <span>
                {Math.min(assignment.completedRounds + 1, assignment.targetRounds)}/
                {assignment.targetRounds}회차
              </span>
              <button
                type="button"
                onClick={handleToggleAutoFlow}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  autoFlow
                    ? 'bg-red-500 text-white hover:bg-red-600'
                    : 'bg-[#18c2bd] text-white hover:bg-[#0f9f9a]'
                }`}
              >
                {autoFlow ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    자동 쉐도잉 중지
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    자동 쉐도잉 시작
                  </>
                )}
              </button>
            </div>
          </div>
          <div className="mt-2.5 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-200">
              <div
                className="h-full rounded-full bg-neutral-900 transition-all"
                style={{ width: `${Math.round((recordedCount / sentences.length) * 100)}%` }}
              />
            </div>
            <span className="text-xs font-medium text-neutral-600 tabular-nums">
              {currentIdx + 1} / {sentences.length} 문장 (녹음 {recordedCount}/{sentences.length})
            </span>
          </div>
        </div>

        {/* Auto-flow live status banner */}
        {autoStatus && (
          <div
            className={`rounded-2xl border px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
              isRecording
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-[#18c2bd]/40 bg-[#e6faf9] text-[#0b7a76]'
            }`}
          >
            <Mic className={`h-4 w-4 shrink-0 ${isRecording ? 'animate-pulse text-red-600' : ''}`} />
            <span>{autoStatus}</span>
          </div>
        )}

        {/* Completion Banner */}
        {completedBanner && (
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
              <CheckCircle2 className="h-5 w-5" />
              {completedBanner.doneAll
                ? '오늘 쉐도잉 미션을 모두 완료했습니다!'
                : '1회차 쉐도잉 완료! 이어서 2회차를 진행해 주세요.'}
            </div>
            {completedBanner.coupons.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-2 rounded-2xl border border-neutral-900 bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-white"
              >
                <Award className="h-4 w-4 shrink-0" />
                축하합니다! {c.title}이 발급되었습니다. ({c.code})
              </div>
            ))}
            {completedBanner.doneAll && (
              <div className="pt-1">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  홈으로 돌아가기
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Sentence Card */}
        <section className="rounded-3xl border border-neutral-200 bg-white p-7 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[11px] font-bold tracking-wider text-neutral-700">
              SENTENCE #{sentence.index}
            </span>
            <button
              onClick={() => setSlowMode((v) => !v)}
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                slowMode
                  ? 'border-neutral-900 bg-neutral-900 text-white'
                  : 'border-neutral-200 bg-white text-neutral-600'
              }`}
            >
              {slowMode ? '느리게 0.8x' : '보통 속도 1.0x'}
            </button>
          </div>

          <p className="mt-6 font-serif-editorial text-2xl sm:text-3xl font-bold leading-snug text-neutral-900">
            {sentence.english}
          </p>
          <p className="mt-3 text-sm text-neutral-500">{sentence.korean}</p>

          {currentRec && (
            <div className="mt-5 flex items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-xs text-neutral-700">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                녹음 완료 · 정확도 <strong>{currentRec.accuracy}%</strong> · 유창성{' '}
                <strong>{currentRec.fluency}%</strong>
              </span>
            </div>
          )}

          {/* Audio & Recording Controls */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={playNative}
              className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-5 py-3 text-xs font-semibold text-neutral-800 transition hover:border-neutral-900"
            >
              <Volume2 className="h-4 w-4" />
              원어민 소리 듣기
            </button>

            <button
              onClick={startRecording}
              className={`inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-semibold transition ${
                isRecording
                  ? 'bg-red-600 text-white animate-pulse'
                  : 'bg-[#18c2bd] text-white hover:bg-[#0f9f9a]'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="h-4 w-4" />
                  녹음 중지 (완료)
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  {currentRec ? '다시 녹음하기' : '따라 말하기 녹음'}
                </>
              )}
            </button>

            <button
              onClick={playMyRecording}
              disabled={!currentRec?.audioUrl}
              className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-semibold text-neutral-700 disabled:opacity-40"
            >
              내 소리 듣기
            </button>
          </div>
        </section>

        {/* Navigation & Submit */}
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => goToSentence(Math.max(0, currentIdx - 1))}
            disabled={currentIdx === 0}
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-700 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            이전 문장
          </button>

          {allRecorded ? (
            <button
              onClick={handleCompleteRound}
              disabled={submitting}
              className="rounded-full bg-neutral-900 px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
            >
              {submitting
                ? '저장 중...'
                : `${Math.min(assignment.completedRounds + 1, assignment.targetRounds)}회차 완료 제출`}
            </button>
          ) : (
            <span className="text-xs text-neutral-400">
              모든 문장을 녹음하면 제출할 수 있어요
            </span>
          )}

          <button
            onClick={() => goToSentence(Math.min(sentences.length - 1, currentIdx + 1))}
            disabled={currentIdx === sentences.length - 1}
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-700 disabled:opacity-40"
          >
            다음 문장
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </main>
    </div>
  );
}
