import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { readDbAsync, writeDb } from '@/lib/db';
import { evaluateStudentScheduleNotifications } from '@/lib/schedule-notifications';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }
  if (user.role !== 'student' && user.role !== 'parent') {
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }

  const studentId = user.role === 'student' ? user.id : user.studentId;
  if (!studentId) {
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }

  const db = await readDbAsync();
  const changed = await evaluateStudentScheduleNotifications(db, studentId);
  if (changed) {
    writeDb(db);
  }

  const notifications = (db.scheduleNotifications || [])
    .filter((n) => n.studentId === studentId && n.targetRole === user.role)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 20);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return NextResponse.json({ notifications, unreadCount });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }
  const studentId = user.role === 'student' ? user.id : user.studentId;
  if (!studentId) {
    return NextResponse.json({ ok: true });
  }

  const body = (await request.json().catch(() => null)) as {
    id?: string;
    markAllRead?: boolean;
  } | null;

  const db = await readDbAsync();
  if (!db.scheduleNotifications) {
    return NextResponse.json({ ok: true });
  }

  let changed = false;
  for (const n of db.scheduleNotifications) {
    if (n.studentId === studentId && n.targetRole === user.role && !n.read) {
      if (body?.markAllRead || (body?.id && n.id === body.id)) {
        n.read = true;
        changed = true;
      }
    }
  }

  if (changed) {
    writeDb(db);
  }

  return NextResponse.json({ ok: true });
}
