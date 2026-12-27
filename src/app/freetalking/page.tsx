'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Lightbulb,
  MessageSquare,
  Mic,
  Phone,
  PhoneOff,
  Volume2,
} from 'lucide-react';

type Difficulty = 'easy' | 'normal' | 'hard';

interface ChatMessage {
  id: string;
  sender: 'ai' | 'student';
  text: string;
}

const DIFFICULTY_OPTIONS: { id: Difficulty; label: string; desc: string }[] = [
  { id: 'easy', label: '초급 · EASY', desc: '누적 숙제 수준 · 문장 힌트' },
  { id: 'normal', label: '중급 · NORMAL', desc: '누적 숙제 수준 · 단어 힌트' },
  { id: 'hard', label: '고급 · HARD', desc: '자유 대화 · 힌트 없음' },
];

export default function FreeTalkingPage() {
  const router = useRouter();
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hint, setHint] = useState<string | null>(null);
  const [wordHints, setWordHints] = useState<string[]>([]);
  const [turnIndex, setTurnIndex] = useState(0);
  const [learnedCount, setLearnedCount] = useState(0);

  const [inCall, setInCall] = useState(false);
  const [listening, setListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const inCallRef = useRef(false);
  const difficultyRef = useRef<Difficulty>('easy');
  const turnIndexRef = useRef(0);
  const messagesRef = useRef<ChatMessage[]>([]);
  const speechRecRef = useRef<{ stop: () => void; abort?: () => void } | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const manualStopHandlerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    inCallRef.current = inCall;
  }, [inCall]);

  useEffect(() => {
    difficultyRef.current = difficulty;
  }, [difficulty]);

  useEffect(() => {
    turnIndexRef.current = turnIndex;
  }, [turnIndex]);

  const stopAllAudio = () => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    manualStopHandlerRef.current = null;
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
  };

  const startListeningOnce = useCallback((onRecognized: (text: string) => void) => {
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
      onresult: (e: { resultIndex?: number; results: ArrayLike<SpeechRecResult> }) => void;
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
    if (!SpeechRec) return;

    // Stop any previous session cleanly
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    try {
      speechRecRef.current?.abort?.();
      speechRecRef.current?.stop();
    } catch {}

    const SILENCE_MS = 2500; // 2.5초 이상 침묵 시 마이크 종료 및 전송
    let accumulatedFinal = '';
    let latestInterim = '';
    let finalized = false;
    let lastSpeechAt = 0;

    const getCombinedText = () =>
      [accumulatedFinal.trim(), latestInterim.trim()].filter(Boolean).join(' ').trim();

    const finishAndSubmit = () => {
      if (finalized) return;
      finalized = true;
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      manualStopHandlerRef.current = null;
      setListening(false);
      const text = getCombinedText();
      setLiveTranscript('');
      try {
        speechRecRef.current?.stop();
      } catch {}
      speechRecRef.current = null;
      if (text) {
        onRecognized(text);
      }
    };

    const scheduleSilenceFinish = () => {
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
      }
      silenceTimerRef.current = setTimeout(() => {
        finishAndSubmit();
      }, SILENCE_MS);
    };

    const launchRecognizer = () => {
      try {
        const rec = new SpeechRec();
        rec.lang = 'en-US';
        rec.continuous = true;
        rec.interimResults = true;

        rec.onresult = (event) => {
          if (finalized) return;
          let sessionFinal = '';
          let sessionInterim = '';
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            const piece = (res?.[0]?.transcript || '').trim();
            if (!piece) continue;
            if (res.isFinal) {
              sessionFinal = sessionFinal ? `${sessionFinal} ${piece}` : piece;
            } else {
              sessionInterim = sessionInterim ? `${sessionInterim} ${piece}` : piece;
            }
          }
          if (sessionFinal) {
            // Merge without duplicating previous accumulatedFinal when recognizer restarted
            const base = accumulatedFinal.trim();
            if (!base) {
              accumulatedFinal = sessionFinal;
            } else if (!sessionFinal.toLowerCase().startsWith(base.toLowerCase())) {
              // Keep accumulated prefix from prior mobile restarts separate via session tracking
              accumulatedFinal = sessionFinal;
            } else {
              accumulatedFinal = sessionFinal;
            }
          }
          latestInterim = sessionInterim;
          const combined = getCombinedText();
          if (combined) {
            lastSpeechAt = Date.now();
            setLiveTranscript(combined);
            scheduleSilenceFinish();
          }
        };

        rec.onerror = (event) => {
          if (finalized) return;
          if (event?.error === 'no-speech') {
            // Keep waiting if user hasn't started speaking yet
            return;
          }
          if (event?.error === 'aborted') return;
          finishAndSubmit();
        };

        rec.onend = () => {
          if (finalized) return;
          // If browser stopped early (e.g. mobile Chrome after short pause) before 2.5s silence elapsed
          if (lastSpeechAt > 0) {
            const elapsed = Date.now() - lastSpeechAt;
            if (elapsed >= SILENCE_MS - 200) {
              finishAndSubmit();
              return;
            }
            // Carry over recognized text and restart seamlessly for remaining silence window
            const carried = getCombinedText();
            if (carried) {
              accumulatedFinal = carried;
              latestInterim = '';
            }
            const prefix = accumulatedFinal;
            try {
              const nextRec = new SpeechRec();
              nextRec.lang = 'en-US';
              nextRec.continuous = true;
              nextRec.interimResults = true;
              nextRec.onresult = (ev) => {
                if (finalized) return;
                let sFinal = '';
                let sInterim = '';
                for (let i = 0; i < ev.results.length; i++) {
                  const r = ev.results[i];
                  const p = (r?.[0]?.transcript || '').trim();
                  if (!p) continue;
                  if (r.isFinal) sFinal = sFinal ? `${sFinal} ${p}` : p;
                  else sInterim = sInterim ? `${sInterim} ${p}` : p;
                }
                accumulatedFinal = [prefix, sFinal].filter(Boolean).join(' ').trim();
                latestInterim = sInterim;
                const comb = getCombinedText();
                if (comb) {
                  lastSpeechAt = Date.now();
                  setLiveTranscript(comb);
                  scheduleSilenceFinish();
                }
              };
              nextRec.onerror = rec.onerror;
              nextRec.onend = () => {
                if (!finalized && Date.now() - lastSpeechAt >= SILENCE_MS - 200) {
                  finishAndSubmit();
                }
              };
              nextRec.start();
              speechRecRef.current = nextRec;
              return;
            } catch {
              // Fall through to let silence timer finish
              return;
            }
          }
          // Nothing spoken at all and browser ended
          finalized = true;
          manualStopHandlerRef.current = null;
          setListening(false);
          setLiveTranscript('');
        };

        rec.start();
        speechRecRef.current = rec;
        manualStopHandlerRef.current = finishAndSubmit;
        setListening(true);
        setLiveTranscript('');
      } catch {
        setListening(false);
      }
    };

    launchRecognizer();
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    const clean = text.trim();
    if (!clean) return;

    setSending(true);
    setMessages((prev) => [
      ...prev,
      { id: `stu-${Date.now()}`, sender: 'student', text: clean },
    ]);

    try {
      const res = await fetch('/api/freetalking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          difficulty: difficultyRef.current,
          turnIndex: turnIndexRef.current,
          history: messagesRef.current.map((m) => ({ sender: m.sender, text: m.text })),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTurnIndex(data.turnIndex);
        setHint(data.hint ?? null);
        setWordHints(Array.isArray(data.wordHints) ? data.wordHints : []);
        setMessages((prev) => [
          ...prev,
          { id: `ai-${Date.now()}`, sender: 'ai', text: data.aiMessage },
        ]);

        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(data.aiMessage);
          utter.lang = 'en-US';
          utter.rate = 0.92;
          utter.onend = () => {
            if (inCallRef.current) {
              startListeningOnce((spoken) => sendMessage(spoken));
            }
          };
          window.speechSynthesis.speak(utter);
        }
      }
    } finally {
      setSending(false);
    }
  }, [startListeningOnce]);

  const speakAndContinue = useCallback(
    (text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = 0.92;
      utter.onend = () => {
        if (inCallRef.current) {
          startListeningOnce((spoken) => sendMessage(spoken));
        }
      };
      window.speechSynthesis.speak(utter);
    },
    [sendMessage, startListeningOnce],
  );

  const loadSession = useCallback(
    async (diff: Difficulty) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/freetalking?difficulty=${diff}`);
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        const data = await res.json();
        setLearnedCount(data.learnedCount ?? 0);
        setHint(data.hint ?? null);
        setWordHints(Array.isArray(data.wordHints) ? data.wordHints : []);
        setTurnIndex(data.turnIndex ?? 0);
        setMessages([
          {
            id: `ai-init-${Date.now()}`,
            sender: 'ai',
            text: data.aiMessage,
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [router],
  );

  useEffect(() => {
    loadSession(difficulty);
    return () => stopAllAudio();
  }, [difficulty, loadSession]);

  const handleSubmitConversation = async () => {
    const studentTurns = messages.filter((m) => m.sender === 'student').length;
    if (studentTurns === 0) {
      alert('최소 1회 이상 영어로 대답한 후 대화를 제출해 주세요.');
      return;
    }
    stopAllAudio();
    setInCall(false);
    inCallRef.current = false;
    setSubmittingReport(true);
    try {
      const res = await fetch('/api/freetalking/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          difficulty,
          messages: messages.map((m) => ({ sender: m.sender, text: m.text })),
          avgResponseSec: 3.6,
        }),
      });
      const data = await res.json();
      if (res.ok && data.report) {
        setSubmittedNotice(
          `대화 분석이 선생님 페이지로 제출되었습니다! (종합 ${data.report.overallScore}점)`,
        );
      } else {
        alert(data.error || '제출 중 오류가 발생했습니다.');
      }
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleToggleCall = () => {
    if (inCall) {
      setInCall(false);
      inCallRef.current = false;
      stopAllAudio();
    } else {
      setInCall(true);
      inCallRef.current = true;
      const lastAi = [...messages].reverse().find((m) => m.sender === 'ai');
      if (lastAi) {
        speakAndContinue(lastAi.text);
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            홈으로
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6faf9] px-3 py-1 text-xs font-semibold text-[#0b7a76]">
            <MessageSquare className="h-3.5 w-3.5" />
            원어민 프리토킹
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-6 flex flex-col gap-4">
        {/* Difficulty + Call Start Control */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-900">
              난이도 선택 <span className="text-slate-400 font-normal">(누적 숙제 {learnedCount}문장 복습 연동)</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSubmitConversation}
                disabled={submittingReport || loading}
                className="inline-flex items-center gap-1 rounded-full border border-slate-900 bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                {submittingReport ? '분석 중...' : '대화 제출'}
              </button>
              <button
                type="button"
                onClick={handleToggleCall}
                disabled={loading}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  inCall
                    ? 'bg-red-500 text-white hover:bg-red-600'
                    : 'bg-[#18c2bd] text-white hover:bg-[#0f9f9a]'
                }`}
              >
                {inCall ? (
                  <>
                    <PhoneOff className="h-3.5 w-3.5" />
                    통화 종료
                  </>
                ) : (
                  <>
                    <Phone className="h-3.5 w-3.5" />
                    대화 시작 (자동 이어하기)
                  </>
                )}
              </button>
            </div>
          </div>
          {submittedNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
              {submittedNotice}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            {DIFFICULTY_OPTIONS.map((opt) => {
              const active = difficulty === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDifficulty(opt.id)}
                  className={`rounded-xl border p-2.5 text-center transition ${
                    active
                      ? 'border-[#18c2bd] bg-[#e6faf9] text-[#0b7a76]'
                      : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-[#18c2bd]'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="text-[10px] mt-0.5 text-slate-500">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Chat Area */}
        <section className="flex-1 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col gap-4 min-h-[340px]">
          {loading ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
              원어민 선생님을 연결하는 중...
            </div>
          ) : (
            <div className="flex-1 space-y-3 overflow-y-auto max-h-[380px] pr-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.sender === 'student' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      m.sender === 'student'
                        ? 'bg-[#18c2bd] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-900'
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.sender === 'ai' && (
                      <button
                        type="button"
                        onClick={() => speakAndContinue(m.text)}
                        className="mt-2 inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#18c2bd] hover:text-[#0f9f9a]"
                      >
                        <Volume2 className="h-3 w-3" />
                        다시 듣기
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Difficulty-based Hint Box (Easy: full sentence, Normal: word chips, Hard: none) */}
          {difficulty === 'easy' && hint && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 flex items-start gap-2.5">
              <Lightbulb className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-amber-700">
                  대답 예시 문장 (말하기 어려울 때 보고 따라 말해보세요)
                </div>
                <div className="text-sm font-bold text-amber-950">{hint}</div>
              </div>
            </div>
          )}

          {difficulty === 'normal' && (wordHints.length > 0 || hint) && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 flex items-start gap-2.5">
              <Lightbulb className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-amber-700">
                  핵심 단어 힌트
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(wordHints.length > 0 ? wordHints : (hint || '').split(/\s*·\s*/).filter(Boolean)).map(
                    (word, idx) => (
                      <span
                        key={`${word}-${idx}`}
                        className="rounded-full border border-amber-300/80 bg-white px-2.5 py-0.5 text-xs font-bold text-amber-900"
                      >
                        {word}
                      </span>
                    ),
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Voice-Only Mic Control */}
          <div className="flex flex-col items-center justify-center gap-2 border-t border-slate-100 pt-4">
            {listening && liveTranscript && (
              <div className="rounded-xl bg-[#e6faf9] border border-[#18c2bd]/40 px-3.5 py-1.5 text-xs font-semibold text-[#0b7a76] max-w-full text-center">
                &ldquo;{liveTranscript}&rdquo;
              </div>
            )}
            <button
              type="button"
              disabled={sending || loading}
              onClick={() => {
                if (listening && manualStopHandlerRef.current) {
                  manualStopHandlerRef.current();
                } else {
                  startListeningOnce((spoken) => sendMessage(spoken));
                }
              }}
              className={`inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-bold transition disabled:opacity-40 ${
                listening
                  ? 'bg-red-500 text-white animate-pulse'
                  : 'bg-[#18c2bd] text-white hover:bg-[#0f9f9a]'
              }`}
            >
              <Mic className="h-4 w-4" />
              {listening
                ? '듣고 있어요! 말이 끝나고 2.5초 후 자동 전송 (바로 보내려면 클릭)'
                : '마이크 누르고 영어로 말하기'}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
