import { NextResponse } from 'next/server';
import { readDbAsync, writeDb } from '@/lib/db';
import { evaluateStudentScheduleNotifications } from '@/lib/schedule-notifications';

export const dynamic = 'force-dynamic';

/**
 * Evaluates all students' shadowing schedules and sends Web Push + vibration
 * notifications (even when the app is closed). Can be triggered every 5 minutes
 * via Vercel Cron or an external cron service.
 */
export async function GET() {
  const db = await readDbAsync();
  const studentIds = Object.keys(db.shadowingSchedules || {});
  let anyChanged = false;

  for (const studentId of studentIds) {
    const changed = await evaluateStudentScheduleNotifications(db, studentId);
    if (changed) anyChanged = true;
  }

  if (anyChanged) {
    writeDb(db);
  }

  return NextResponse.json({
    ok: true,
    checkedStudents: studentIds.length,
    updated: anyChanged,
    timestamp: new Date().toISOString(),
  });
}
