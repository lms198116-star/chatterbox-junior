import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getKstTodayString, readDb, writeDb } from '@/lib/db';
import type { ScheduleNotification, WeekdayKey } from '@/lib/types';

function getKstNowInfo(): { weekday: WeekdayKey; minutes: number } {
  const kstStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' });
  const kstDate = new Date(kstStr);
  const dayMap: WeekdayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return {
    weekday: dayMap[kstDate.getDay()],
    minutes: kstDate.getHours() * 60 + kstDate.getMinutes(),
  };
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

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

  const db = readDb();
  const today = getKstTodayString(0);
  const { weekday, minutes: nowMin } = getKstNowInfo();
  const schedule = db.shadowingSchedules?.[studentId];
  const todayTimes = schedule?.days?.[weekday] || [];

  if (todayTimes.length > 0) {
    if (!db.scheduleNotifications) {
      db.scheduleNotifications = [];
    }

    const student = db.users.find((u) => u.id === studentId);
    const studentName = student?.name || '학생';
    const todayAssignment = db.assignments.find(
      (a) => a.studentId === studentId && a.date === today,
    );
    const completedOneRound =
      Boolean(todayAssignment) &&
      (todayAssignment!.completedRounds >= 1 || todayAssignment!.status === 'completed');

    let changed = false;
    const exists = (type: ScheduleNotification['type'], time: string) =>
      db.scheduleNotifications!.some(
        (n) =>
          n.studentId === studentId &&
          n.date === today &&
          n.scheduledTime === time &&
          n.type === type,
      );

    for (const time of todayTimes) {
      const schedMin = toMinutes(time);
      if (nowMin >= schedMin && !exists('initial', time)) {
        db.scheduleNotifications.push({
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          studentId,
          targetRole: 'student',
          type: 'initial',
          date: today,
          scheduledTime: time,
          title: '쉐도잉 시간입니다!',
          message: `${time}에 예정된 쉐도잉 과제를 시작해 주세요.`,
          createdAt: new Date().toISOString(),
          read: false,
        });
        changed = true;
      }

      if (nowMin >= schedMin + 10 && !completedOneRound) {
        if (!exists('reminder_10m', time)) {
          db.scheduleNotifications.push({
            id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            studentId,
            targetRole: 'student',
            type: 'reminder_10m',
            date: today,
            scheduledTime: time,
            title: '쉐도잉 미완료 알림 (10분 경과)',
            message: `${time} 예정 쉐도잉이 아직 완료되지 않았습니다. 지금 바로 1회 완료해 주세요!`,
            createdAt: new Date().toISOString(),
            read: false,
          });
          changed = true;
        }
        if (!exists('parent_incomplete', time)) {
          db.scheduleNotifications.push({
            id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            studentId,
            targetRole: 'parent',
            type: 'parent_incomplete',
            date: today,
            scheduledTime: time,
            title: '자녀 쉐도잉 미완료 알림',
            message: `${studentName} 학생이 ${time} 예정된 쉐도잉(1회)을 10분이 지나도 완료하지 않았습니다.`,
            createdAt: new Date().toISOString(),
            read: false,
          });
          changed = true;
        }
      }
    }

    if (changed) {
      writeDb(db);
    }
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

  const db = readDb();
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
