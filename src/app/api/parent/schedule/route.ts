import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { readDbAsync, writeDbAsync } from '@/lib/db';
import type { ShadowingSchedule, WeekdayKey } from '@/lib/types';

const VALID_DAYS: WeekdayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }
  if (user.role !== 'parent' || !user.studentId) {
    return NextResponse.json({ error: '학부모 계정으로 로그인해 주세요.' }, { status: 403 });
  }

  const db = await readDbAsync();
  const schedule: ShadowingSchedule = db.shadowingSchedules?.[user.studentId] || {
    studentId: user.studentId,
    days: {},
    updatedAt: '',
  };

  return NextResponse.json({ schedule });
}

export async function PUT(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }
  if (user.role !== 'parent' || !user.studentId) {
    return NextResponse.json({ error: '학부모 계정으로 로그인해 주세요.' }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as {
    days?: Record<string, unknown>;
  } | null;

  if (!body || typeof body.days !== 'object' || body.days === null) {
    return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 });
  }

  const sanitizedDays: Partial<Record<WeekdayKey, string[]>> = {};
  for (const day of VALID_DAYS) {
    const raw = body.days[day];
    if (!Array.isArray(raw)) continue;
    const validTimes = Array.from(
      new Set(
        raw
          .filter((t): t is string => typeof t === 'string' && TIME_RE.test(t.trim()))
          .map((t) => t.trim()),
      ),
    )
      .sort()
      .slice(0, 3);
    if (validTimes.length > 0) {
      sanitizedDays[day] = validTimes;
    }
  }

  const db = await readDbAsync();
  if (!db.shadowingSchedules) {
    db.shadowingSchedules = {};
  }

  const schedule: ShadowingSchedule = {
    studentId: user.studentId,
    days: sanitizedDays,
    updatedAt: new Date().toISOString(),
  };

  db.shadowingSchedules[user.studentId] = schedule;
  await writeDbAsync(db);

  return NextResponse.json({ schedule });
}
