'use client';

import { useEffect, useState } from 'react';
import { Clock, Plus, Trash2, X } from 'lucide-react';
import type { WeekdayKey } from '@/lib/types';

interface ShadowingScheduleModalProps {
  open: boolean;
  onClose: () => void;
  studentName: string;
}

const WEEKDAYS: { key: WeekdayKey; label: string }[] = [
  { key: 'mon', label: '월' },
  { key: 'tue', label: '화' },
  { key: 'wed', label: '수' },
  { key: 'thu', label: '목' },
  { key: 'fri', label: '금' },
  { key: 'sat', label: '토' },
  { key: 'sun', label: '일' },
];

export function ShadowingScheduleModal({
  open,
  onClose,
  studentName,
}: ShadowingScheduleModalProps) {
  const [days, setDays] = useState<Partial<Record<WeekdayKey, string[]>>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setMessage(null);
    fetch('/api/parent/schedule')
      .then((res) => res.json())
      .then((json) => {
        setDays(json.schedule?.days || {});
      })
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  const addTime = (day: WeekdayKey) => {
    const current = days[day] || [];
    if (current.length >= 3) return;
    const defaults = ['16:00', '19:00', '21:00'];
    const nextTime = defaults[current.length] || '18:00';
    setDays({ ...days, [day]: [...current, nextTime] });
  };

  const updateTime = (day: WeekdayKey, idx: number, value: string) => {
    const current = [...(days[day] || [])];
    current[idx] = value;
    setDays({ ...days, [day]: current });
  };

  const removeTime = (day: WeekdayKey, idx: number) => {
    const current = (days[day] || []).filter((_, i) => i !== idx);
    const next = { ...days };
    if (current.length === 0) {
      delete next[day];
    } else {
      next[day] = current;
    }
    setDays(next);
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/parent/schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days }),
      });
      if (!res.ok) {
        setMessage('저장에 실패했습니다. 다시 시도해 주세요.');
        return;
      }
      const json = await res.json();
      setDays(json.schedule?.days || {});
      setMessage('저장되었습니다! 지정된 시간에 아이 계정으로 알림이 발송됩니다.');
      setTimeout(() => {
        onClose();
      }, 900);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-neutral-100">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-neutral-900">
              {studentName} 학생 쉐도잉 과제 시간 설정
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              요일별로 하루 최대 3회까지 알림 시간을 설정할 수 있습니다. (10분 내 미완료 시 재알림)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-3">
          {loading ? (
            <div className="py-10 text-center text-xs text-neutral-400">
              설정을 불러오는 중...
            </div>
          ) : (
            WEEKDAYS.map(({ key, label }) => {
              const times = days[key] || [];
              return (
                <div
                  key={key}
                  className="rounded-2xl border border-neutral-200 bg-neutral-50/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white border border-neutral-200 text-xs font-bold text-neutral-800">
                      {label}
                    </span>
                    <span className="text-xs text-neutral-500">
                      {times.length === 0 ? '알림 없음' : `${times.length}회 설정됨`}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {times.map((t, idx) => (
                      <div
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 bg-white px-2 py-1"
                      >
                        <Clock className="h-3 w-3 text-[#0f9f9a]" />
                        <input
                          type="time"
                          value={t}
                          onChange={(e) => updateTime(key, idx, e.target.value)}
                          className="text-xs font-semibold text-neutral-800 outline-none bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => removeTime(key, idx)}
                          className="text-neutral-400 hover:text-rose-500 p-0.5"
                          title="삭제"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}

                    {times.length < 3 && (
                      <button
                        type="button"
                        onClick={() => addTime(key)}
                        className="inline-flex items-center gap-1 rounded-xl border border-dashed border-[#18c2bd] bg-[#e6faf9]/60 px-2.5 py-1 text-xs font-semibold text-[#0b7a76] hover:bg-[#e6faf9]"
                      >
                        <Plus className="h-3 w-3" />
                        시간 추가
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {message && (
          <div className="mb-3 rounded-xl bg-[#e6faf9] px-3 py-2 text-xs font-semibold text-[#0b7a76]">
            {message}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-50"
          >
            닫기
          </button>
          <button
            type="button"
            disabled={saving || loading}
            onClick={handleSave}
            className="rounded-full bg-[#18c2bd] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#0f9f9a] disabled:opacity-50"
          >
            {saving ? '저장 중...' : '저장하기'}
          </button>
        </div>
      </div>
    </div>
  );
}
