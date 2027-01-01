import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  getKstTodayString,
  getMergedMissionDays,
  getMonthKey,
  getStudentDailyProgressMap,
  readDbAsync,
} from '@/lib/db';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }
  if (user.role !== 'parent' || !user.studentId) {
    return NextResponse.json({ error: '학부모 계정으로 로그인해 주세요.' }, { status: 403 });
  }

  const db = await readDbAsync();
  const student = db.users.find((u) => u.id === user.studentId && u.role === 'student');
  if (!student) {
    return NextResponse.json({ error: '연결된 학생 정보를 찾을 수 없습니다.' }, { status: 404 });
  }

  const today = getKstTodayString(0);
  const monthKey = getMonthKey(today);

  const allStudentAssignments = db.assignments
    .filter((a) => a.studentId === student.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const todayAssignment = allStudentAssignments.find((a) => a.date === today) || null;
  const sentReports = allStudentAssignments.filter((a) => a.parentFeedbackSent);
  const missionDays = getMergedMissionDays(db, student.id);
  const dailyProgress = getStudentDailyProgressMap(db, student.id);
  const freePassCount = db.freePasses?.[student.id] || 0;
  const freePassUsedDays = db.freePassUsedDays?.[student.id] || [];
  const openedRandomBoxes = (db.openedRandomBoxes || [])
    .filter((b) => b.studentId === student.id)
    .sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  const monthDaysCount = new Set(missionDays.filter((d) => d.startsWith(monthKey))).size;
  const coupons = db.coupons
    .filter((c) => c.studentId === student.id)
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  const freeTalkReports = (db.freeTalkReports || [])
    .filter((r) => r.studentId === student.id && r.sentToParent)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({
    parent: user,
    student: {
      id: student.id,
      name: student.name,
      grade: student.grade || '',
    },
    today,
    todayAssignment: todayAssignment
      ? {
          id: todayAssignment.id,
          date: todayAssignment.date,
          title: todayAssignment.title,
          status: todayAssignment.status,
          completedRounds: todayAssignment.completedRounds,
          targetRounds: todayAssignment.targetRounds,
          startedAt: todayAssignment.startedAt,
          completedAt: todayAssignment.completedAt,
          parentFeedbackSent: todayAssignment.parentFeedbackSent,
        }
      : null,
    sentReports,
    freeTalkReports,
    missionDays,
    dailyProgress,
    freePassCount,
    freePassUsedDays,
    openedRandomBoxes,
    monthDaysCount,
    coupons,
  });
}
