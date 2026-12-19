'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bold,
  CheckCircle2,
  Highlighter,
  Italic,
  Printer,
  Save,
  Send,
  Strikethrough,
  Trash2,
  Underline,
  X,
} from 'lucide-react';
import type { ClassNote } from '@/lib/types';

interface ClassNoteModalProps {
  open: boolean;
  onClose: () => void;
  studentId: string;
  studentName: string;
  defaultDate: string;
}

const FONT_SIZES = [
  { label: '작게', value: '2' },
  { label: '보통', value: '3' },
  { label: '크게', value: '5' },
  { label: '매우 크게', value: '6' },
];

const TEXT_COLORS = [
  { label: '검정', value: '#1e293b' },
  { label: '빨강', value: '#dc2626' },
  { label: '파랑', value: '#2563eb' },
  { label: '초록', value: '#16a34a' },
  { label: '보라', value: '#7c3aed' },
  { label: '주황', value: '#ea580c' },
];

const HIGHLIGHT_COLORS = [
  { label: '없음', value: 'transparent' },
  { label: '노랑', value: '#fef08a' },
  { label: '민트', value: '#bbf7d0' },
  { label: '하늘', value: '#bae6fd' },
  { label: '분홍', value: '#fbcfe8' },
];

export function printClassNote(studentName: string, date: string, title: string, html: string) {
  const win = window.open('', '_blank', 'width=820,height=960');
  if (!win) {
    alert('팝업이 차단되어 있습니다. 팝업을 허용한 뒤 다시 프린트해 주세요.');
    return;
  }
  const safeTitle = (title || `${date} 수업 필기`).replace(/</g, '&lt;');
  const safeName = studentName.replace(/</g, '&lt;');
  win.document.write(`<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>${safeName} - ${safeTitle}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Malgun Gothic", sans-serif; padding: 36px; color: #1e293b; line-height: 1.7; }
    .header { border-bottom: 2px solid #18c2bd; padding-bottom: 14px; margin-bottom: 24px; }
    .brand { font-size: 11px; font-weight: 700; letter-spacing: 0.14em; color: #0f9f9a; text-transform: uppercase; }
    h1 { font-size: 22px; margin: 6px 0 4px; }
    .meta { font-size: 13px; color: #64748b; }
    .content { font-size: 15px; min-height: 300px; word-break: break-word; }
    @media print { body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">CHATTERBOX JUNIOR · 수업 필기</div>
    <h1>${safeTitle}</h1>
    <div class="meta">학생: ${safeName} · 날짜: ${date}</div>
  </div>
  <div class="content">${html || '<p style="color:#94a3b8;">내용이 없습니다.</p>'}</div>
  <script>
    window.onload = function() { window.print(); };
  </script>
</body>
</html>`);
  win.document.close();
}

export function ClassNoteModal({
  open,
  onClose,
  studentId,
  studentName,
  defaultDate,
}: ClassNoteModalProps) {
  const [notes, setNotes] = useState<ClassNote[]>([]);
  const [date, setDate] = useState(defaultDate);
  const [title, setTitle] = useState(`${defaultDate} 수업 필기`);
  const [sentToStudent, setSentToStudent] = useState(false);
  const [sentToParent, setSentToParent] = useState(false);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);

  const loadNoteForDate = useCallback((targetDate: string, list: ClassNote[]) => {
    const found = list.find((n) => n.date === targetDate);
    if (found) {
      setActiveNoteId(found.id);
      setTitle(found.title);
      setSentToStudent(found.sentToStudent);
      setSentToParent(found.sentToParent);
      if (editorRef.current) {
        editorRef.current.innerHTML = found.htmlContent || '';
      }
    } else {
      setActiveNoteId(null);
      setTitle(`${targetDate} 수업 필기`);
      setSentToStudent(false);
      setSentToParent(false);
      if (editorRef.current) {
        editorRef.current.innerHTML = '';
      }
    }
  }, []);

  useEffect(() => {
    if (!open || !studentId) return;
    setDate(defaultDate);
    setStatusMsg(null);
    fetch(`/api/class-notes?studentId=${encodeURIComponent(studentId)}`)
      .then((res) => res.json())
      .then((json) => {
        const list: ClassNote[] = json.notes || [];
        setNotes(list);
        loadNoteForDate(defaultDate, list);
      })
      .catch(() => {});
  }, [open, studentId, defaultDate, loadNoteForDate]);

  if (!open) return null;

  const execFormat = (command: string, value?: string) => {
    editorRef.current?.focus();
    try {
      document.execCommand(command, false, value);
    } catch {}
  };

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    setStatusMsg(null);
    loadNoteForDate(nextDate, notes);
  };

  const handleSave = async (opts?: {
    sendStudent?: boolean;
    sendParent?: boolean;
    feedback?: string;
  }) => {
    const htmlContent = editorRef.current?.innerHTML || '';
    const nextStudent = opts?.sendStudent ?? sentToStudent;
    const nextParent = opts?.sendParent ?? sentToParent;

    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/class-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          date,
          title: title.trim() || `${date} 수업 필기`,
          htmlContent,
          sentToStudent: nextStudent,
          sentToParent: nextParent,
        }),
      });
      const json = await res.json();
      if (res.ok && json.note) {
        const updatedNotes: ClassNote[] = json.notes || [];
        setNotes(updatedNotes);
        setActiveNoteId(json.note.id);
        setSentToStudent(json.note.sentToStudent);
        setSentToParent(json.note.sentToParent);
        setStatusMsg(opts?.feedback || `${date} 필기가 저장되었습니다.`);
      } else {
        setStatusMsg(json.error || '저장에 실패했습니다.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!activeNoteId) return;
    if (!confirm(`${date} 필기를 삭제하시겠습니까?`)) return;
    const res = await fetch(`/api/class-notes?id=${encodeURIComponent(activeNoteId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const nextNotes = notes.filter((n) => n.id !== activeNoteId);
      setNotes(nextNotes);
      loadNoteForDate(date, nextNotes);
      setStatusMsg('필기가 삭제되었습니다.');
    }
  };

  const handlePrint = () => {
    printClassNote(
      studentName,
      date,
      title.trim() || `${date} 수업 필기`,
      editorRef.current?.innerHTML || '',
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-5">
      <div className="w-full max-w-3xl rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl max-h-[92vh] flex flex-col gap-3.5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              {studentName} 학생 수업 필기
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              날짜별로 필기를 저장하고 학생·학부모 계정으로 전송하거나 프린트할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Date + Title + Saved Date Chips */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">날짜</label>
              <input
                type="date"
                value={date}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#18c2bd] focus:bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">필기 제목</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 12월 19일 핵심 문법 & 표현 정리"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#18c2bd] focus:bg-white"
              />
            </div>
          </div>

          {notes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400 mr-1">저장된 날짜:</span>
              {notes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleDateChange(n.date)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                    n.date === date
                      ? 'bg-[#18c2bd] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-[#e6faf9] hover:text-[#0b7a76]'
                  }`}
                >
                  {n.date}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Rich Text Formatting Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-2">
          {/* Font Size */}
          <select
            aria-label="글씨 크기"
            defaultValue="3"
            onChange={(e) => execFormat('fontSize', e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-[#18c2bd]"
          >
            {FONT_SIZES.map((s) => (
              <option key={s.value} value={s.value}>
                크기: {s.label}
              </option>
            ))}
          </select>

          <div className="h-5 w-px bg-slate-200 mx-0.5" />

          {/* Bold, Italic, Underline, Strikethrough */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('bold')}
            title="진하기 (Bold)"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:border-[#18c2bd] hover:text-[#0b7a76]"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('italic')}
            title="기울림체 (Italic)"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:border-[#18c2bd] hover:text-[#0b7a76]"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('underline')}
            title="밑줄 (Underline)"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:border-[#18c2bd] hover:text-[#0b7a76]"
          >
            <Underline className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('strikeThrough')}
            title="취소선 (Cross out)"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:border-[#18c2bd] hover:text-[#0b7a76]"
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </button>

          <div className="h-5 w-px bg-slate-200 mx-0.5" />

          {/* Text Color */}
          <div className="flex items-center gap-1 px-1">
            <span className="text-[11px] font-semibold text-slate-500">색깔</span>
            {TEXT_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execFormat('foreColor', c.value)}
                title={`글자 색깔: ${c.label}`}
                className="h-5 w-5 rounded-full border border-slate-300 transition hover:scale-110"
                style={{ backgroundColor: c.value }}
              />
            ))}
          </div>

          <div className="h-5 w-px bg-slate-200 mx-0.5" />

          {/* Highlighter */}
          <div className="flex items-center gap-1 px-1">
            <Highlighter className="h-3.5 w-3.5 text-amber-500" />
            <span className="text-[11px] font-semibold text-slate-500">형광펜</span>
            {HIGHLIGHT_COLORS.map((h) => (
              <button
                key={h.value}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execFormat('hiliteColor', h.value)}
                title={`형광펜: ${h.label}`}
                className="h-5 w-5 rounded-md border border-slate-300 text-[9px] font-bold text-slate-500 transition hover:scale-110 flex items-center justify-center"
                style={{ backgroundColor: h.value === 'transparent' ? '#ffffff' : h.value }}
              >
                {h.value === 'transparent' ? '×' : ''}
              </button>
            ))}
          </div>
        </div>

        {/* Editable Note Area */}
        <div className="flex-1 min-h-[220px] max-h-[38vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 focus-within:border-[#18c2bd]">
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            className="min-h-[190px] w-full text-sm leading-relaxed text-slate-800 outline-none"
          />
        </div>

        {/* Dispatch status badges & feedback */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {sentToStudent && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                학생 계정 발송됨
              </span>
            )}
            {sentToParent && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                학부모 계정 발송됨
              </span>
            )}
            {statusMsg && (
              <span className="font-semibold text-[#0b7a76]">{statusMsg}</span>
            )}
          </div>
          {activeNoteId && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-red-600"
            >
              <Trash2 className="h-3 w-3" />
              이 날짜 필기 삭제
            </button>
          )}
        </div>

        {/* Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-slate-900 hover:text-slate-900"
          >
            <Printer className="h-3.5 w-3.5" />
            프린트
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave()}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-900 bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              저장
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                handleSave({
                  sendStudent: true,
                  feedback: '저장 후 학생 계정으로 보냈습니다!',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#18c2bd] bg-[#e6faf9] px-3.5 py-2 text-xs font-bold text-[#0b7a76] hover:bg-[#18c2bd] hover:text-white disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              학생 보내기
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                handleSave({
                  sendParent: true,
                  feedback: '저장 후 학부모 계정으로 보냈습니다!',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#18c2bd] bg-[#e6faf9] px-3.5 py-2 text-xs font-bold text-[#0b7a76] hover:bg-[#18c2bd] hover:text-white disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              학부모 보내기
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                handleSave({
                  sendStudent: true,
                  sendParent: true,
                  feedback: '저장 후 학생·학부모 계정으로 모두 보냈습니다!',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-[#18c2bd] px-4 py-2 text-xs font-bold text-white hover:bg-[#0f9f9a] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              모두 보내기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
