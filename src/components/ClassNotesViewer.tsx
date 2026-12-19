'use client';

import { useEffect, useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, FileText, Printer, X } from 'lucide-react';
import type { ClassNote } from '@/lib/types';
import { printClassNote } from './ClassNoteModal';

interface ClassNotesViewerProps {
  studentName: string;
}

export function ClassNotesViewer({ studentName }: ClassNotesViewerProps) {
  const [notes, setNotes] = useState<ClassNote[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    fetch('/api/class-notes')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.notes && json.notes.length > 0) {
          setNotes(json.notes);
          setSelectedDate(json.notes[0].date);
        }
      })
      .catch(() => {});
  }, []);

  if (notes.length === 0) return null;

  const active = notes.find((n) => n.date === selectedDate) || null;
  const displayDate = selectedDate || notes[0].date;

  const handleSelectDate = (d: string) => {
    setSelectedDate(d);
    setDatePickerOpen(false);
    setExpanded(true);
  };

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e6faf9] text-[#0f9f9a]">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">선생님 수업 필기</h2>
            <p className="text-[11px] text-slate-500">
              날짜별로 클릭해 필기를 펼쳐 보거나 프린트할 수 있어요.
            </p>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setDatePickerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#18c2bd]/50 bg-[#e6faf9] px-3.5 py-1.5 text-xs font-semibold text-[#0b7a76] transition hover:bg-[#18c2bd] hover:text-white"
          >
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            {displayDate} · 날짜별로 보기
          </button>

          {datePickerOpen && (
            <div className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-xs -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl space-y-2 sm:absolute sm:left-auto sm:right-0 sm:top-10 sm:z-20 sm:w-72 sm:translate-x-0 sm:translate-y-0">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span>필기 날짜 선택</span>
                <button
                  type="button"
                  onClick={() => setDatePickerOpen(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="date"
                value={displayDate}
                onChange={(e) => {
                  if (e.target.value) handleSelectDate(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#18c2bd]"
              />
              <div className="pt-1">
                <div className="text-[10px] font-semibold text-slate-400 mb-1.5">
                  받은 수업 필기 날짜 ({notes.length}건)
                </div>
                <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto">
                  {notes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleSelectDate(n.date)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                        displayDate === n.date
                          ? 'bg-[#18c2bd] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-[#e6faf9]'
                      }`}
                    >
                      {n.date}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact Date Bar (Click to Expand / Collapse) */}
      {active ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="flex items-center gap-2 text-left min-w-0 flex-1"
            >
              <span className="rounded-full bg-[#e6faf9] px-2.5 py-0.5 text-[11px] font-bold text-[#0b7a76] shrink-0">
                {active.date}
              </span>
              <span className="text-sm font-bold text-slate-900 truncate">
                {active.title}
              </span>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  printClassNote(studentName, active.date, active.title, active.htmlContent)
                }
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:border-[#18c2bd] hover:text-[#0b7a76]"
              >
                <Printer className="h-3.5 w-3.5" />
                프린트
              </button>
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {expanded ? (
                  <>
                    접기
                    <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    필기 보기
                    <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>

          {expanded && (
            <div className="border-t border-slate-200 bg-white p-4 max-h-[60vh] overflow-y-auto">
              <div
                className="text-sm leading-relaxed text-slate-800 break-words"
                dangerouslySetInnerHTML={{ __html: active.htmlContent }}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/40 px-4 py-5 text-center text-xs text-slate-400">
          {displayDate} 날짜에는 받은 수업 필기가 없습니다. 상단 &lsquo;날짜별로 보기&rsquo;에서 다른 날짜를 선택해 주세요.
        </div>
      )}
    </section>
  );
}
