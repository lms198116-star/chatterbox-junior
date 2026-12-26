import { getKstTodayString } from './db';
import { sendPushToTarget } from './web-push';
import type { AppDatabase, ScheduleNotification, WeekdayKey } from './types';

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

/**
 * Evaluates a student's today KST shadowing schedule (10-minute incomplete rule),
 * creates ScheduleNotification records, and dispatches Web Push + vibration
 * to subscribed student/parent devices.
 * Returns true if `db` was mutated and should be saved.
 */
export async function evaluateStudentScheduleNotifications(
  db: AppDatabase,
  studentId: string,
): Promise<boolean> {
  const today = getKstTodayString(0);
  const { weekday, minutes: nowMin } = getKstNowInfo();
  const schedule = db.shadowingSchedules?.[studentId];
  const todayTimes = schedule?.days?.[weekday] || [];
  if (todayTimes.length === 0) return false;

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

  const MAX_DAILY_NOTIFS = 2;
  const countTodayForRole = (role: 'student' | 'parent') =>
    db.scheduleNotifications!.filter(
      (n) => n.studentId === studentId && n.date === today && n.targetRole === role,
    ).length;

  const pendingPushes: {
    targetRole: 'student' | 'parent';
    title: string;
    body: string;
    url: string;
    tag: string;
  }[] = [];

  for (const time of todayTimes) {
    const schedMin = toMinutes(time);

    // 1. At scheduled time: notify student (max 2/day total for student)
    if (
      nowMin >= schedMin &&
      !exists('initial', time) &&
      countTodayForRole('student') < MAX_DAILY_NOTIFS
    ) {
      const title = '쉐도잉 시간입니다!';
      const message = `${time}에 예정된 쉐도잉 과제를 시작해 주세요.`;
      db.scheduleNotifications.push({
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        studentId,
        targetRole: 'student',
        type: 'initial',
        date: today,
        scheduledTime: time,
        title,
        message,
        createdAt: new Date().toISOString(),
        read: false,
      });
      pendingPushes.push({
        targetRole: 'student',
        title,
        body: message,
        url: '/homeworks',
        tag: `initial-${studentId}-${today}-${time}`,
      });
      changed = true;
    }

    // 2. 10 minutes past scheduled time & 1 round not completed: push to BOTH student & parent (max 2/day each)
    if (nowMin >= schedMin + 10 && !completedOneRound) {
      if (!exists('reminder_10m', time) && countTodayForRole('student') < MAX_DAILY_NOTIFS) {
        const title = '쉐도잉 미완료 알림 (10분 경과)';
        const message = `${time} 예정 쉐도잉이 아직 완료되지 않았습니다. 지금 바로 1회 완료해 주세요!`;
        db.scheduleNotifications.push({
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          studentId,
          targetRole: 'student',
          type: 'reminder_10m',
          date: today,
          scheduledTime: time,
          title,
          message,
          createdAt: new Date().toISOString(),
          read: false,
        });
        pendingPushes.push({
          targetRole: 'student',
          title,
          body: message,
          url: '/homeworks',
          tag: `rem10-${studentId}-${today}-${time}`,
        });
        changed = true;
      }

      if (!exists('parent_incomplete', time) && countTodayForRole('parent') < MAX_DAILY_NOTIFS) {
        const title = '자녀 쉐도잉 미완료 알림';
        const message = `${studentName} 학생이 ${time} 예정된 쉐도잉(1회)을 10분이 지나도 완료하지 않았습니다.`;
        db.scheduleNotifications.push({
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          studentId,
          targetRole: 'parent',
          type: 'parent_incomplete',
          date: today,
          scheduledTime: time,
          title,
          message,
          createdAt: new Date().toISOString(),
          read: false,
        });
        pendingPushes.push({
          targetRole: 'parent',
          title,
          body: message,
          url: '/parent',
          tag: `par10-${studentId}-${today}-${time}`,
        });
        changed = true;
      }
    }
  }

  for (const p of pendingPushes) {
    const cleaned = await sendPushToTarget(db, studentId, p.targetRole, {
      title: p.title,
      body: p.body,
      url: p.url,
      tag: p.tag,
    });
    if (cleaned) changed = true;
  }

  return changed;
}
