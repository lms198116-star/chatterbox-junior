import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { loadLatestStudentAudio, readDbAsync } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user || (user.role !== 'academy' && user.role !== 'admin')) {
    return NextResponse.json({ error: '관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const { id } = await context.params;
  const db = await readDbAsync();
  const assignment = db.assignments.find((a) => a.id === id);
  if (!assignment) {
    return NextResponse.json({ error: '과제를 찾을 수 없습니다.' }, { status: 404 });
  }

  const clips = await loadLatestStudentAudio(assignment.studentId, assignment.id);
  return NextResponse.json({
    assignmentId: assignment.id,
    clipCount: Object.keys(clips).length,
    clips,
  });
}
