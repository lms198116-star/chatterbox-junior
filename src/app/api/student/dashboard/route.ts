import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  ensureTodayAssignmentForStudent,
  getKstTodayString,
  getMergedMissionDays,
  readDbAsync,
} from '@/lib/db';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }
  if (user.role !== 'student') {
    return NextResponse.json({ error: '학생 계정으로 로그인해 주세요.' }, { status: 403 });
  }

  const db = await readDbAsync();
  const today = getKstTodayString(0);
  ensureTodayAssignmentForStudent(db, user.id, today);
  const assignments = db.assignments
    .filter((a) => a.studentId === user.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const missionDays = getMergedMissionDays(db, user.id);
  const coupons = db.coupons
    .filter((c) => c.studentId === user.id)
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));

  return NextResponse.json({
    user,
    today,
    assignments,
    missionDays,
    coupons,
  });
}
