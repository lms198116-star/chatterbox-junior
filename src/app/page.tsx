import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import {
  ensureTodayAssignmentForStudent,
  getKstTodayString,
  getMergedMissionDays,
  getStudentDailyProgressMap,
  readDbAsync,
} from '@/lib/db';
import { StudentDashboard } from '@/components/StudentDashboard';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getSessionUser();

  if (user?.role === 'admin') {
    redirect('/super-admin');
  }
  if (user?.role === 'academy') {
    redirect('/admin');
  }
  if (user?.role === 'parent') {
    redirect('/parent');
  }

  const today = getKstTodayString(0);
  const db = await readDbAsync();

  const todayAssignment = user
    ? ensureTodayAssignmentForStudent(db, user.id, today)
    : null;
  const missionDays = user ? getMergedMissionDays(db, user.id) : [];
  const dailyProgress = user ? getStudentDailyProgressMap(db, user.id) : {};
  const freePassCount = user ? db.freePasses?.[user.id] || 0 : 0;
  const freePassUsedDays = user ? db.freePassUsedDays?.[user.id] || [] : [];
  const openedRandomBoxes = user
    ? (db.openedRandomBoxes || [])
        .filter((b) => b.studentId === user.id)
        .sort((a, b) => b.openedAt.localeCompare(a.openedAt))
    : [];
  const coupons = user
    ? db.coupons
        .filter((c) => c.studentId === user.id)
        .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))
    : [];
  const notes = user
    ? db.progressNotes
        .filter((n) => n.studentId === user.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];

  return (
    <StudentDashboard
      user={user}
      today={today}
      todayAssignment={todayAssignment}
      missionDays={missionDays}
      coupons={coupons}
      notes={notes}
      freePassCount={freePassCount}
      freePassUsedDays={freePassUsedDays}
      openedRandomBoxes={openedRandomBoxes}
      dailyProgress={dailyProgress}
    />
  );
}
