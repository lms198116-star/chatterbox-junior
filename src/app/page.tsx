import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { ensureTodayAssignmentForStudent, getKstTodayString, readDb } from '@/lib/db';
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
  const db = readDb();

  const todayAssignment = user
    ? ensureTodayAssignmentForStudent(db, user.id, today)
    : null;
  const missionDays = user ? db.missionDays[user.id] || [] : [];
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
    />
  );
}
