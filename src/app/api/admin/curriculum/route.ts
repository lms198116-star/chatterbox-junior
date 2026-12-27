import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { readDbAsync, writeDb } from '@/lib/db';
import { CURRICULUM_LESSONS, getLessonNeighbors } from '@/lib/curriculum';
import type { StudentCurriculumProgress } from '@/lib/types';

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || (user.role !== 'admin' && user.role !== 'academy')) {
    return NextResponse.json({ error: '관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const studentId = req.nextUrl.searchParams.get('studentId');
  if (!studentId) {
    return NextResponse.json({ error: 'studentId가 필요합니다.' }, { status: 400 });
  }

  const db = await readDbAsync();
  const saved: StudentCurriculumProgress = db.studentCurriculum?.[studentId] || {
    studentId,
    currentLessonId: CURRICULUM_LESSONS[0]?.id || 'b1-l001',
    completedLessonIds: [],
    updatedAt: '',
  };

  const { current, prev, next } = getLessonNeighbors(saved.currentLessonId);

  const catalog = CURRICULUM_LESSONS.map((l) => ({
    id: l.id,
    series: l.series || 'leeyoungji',
    order: l.order,
    book: l.book,
    chapterNum: l.chapterNum,
    chapterTitle: l.chapterTitle,
    unitNum: l.unitNum,
    pattern: l.pattern,
    sentenceCount: l.sentences.length,
  }));

  return NextResponse.json({
    progress: {
      ...saved,
      series: current.series || saved.series || 'leeyoungji',
    },
    currentLesson: current,
    prevLesson: prev,
    nextLesson: next,
    totalLessons: CURRICULUM_LESSONS.length,
    catalog,
  });
}

export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || (user.role !== 'admin' && user.role !== 'academy')) {
    return NextResponse.json({ error: '관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    studentId?: string;
    currentLessonId?: string;
    markCompletedId?: string;
  } | null;

  if (!body?.studentId) {
    return NextResponse.json({ error: 'studentId가 필요합니다.' }, { status: 400 });
  }

  const db = await readDbAsync();
  if (!db.studentCurriculum) {
    db.studentCurriculum = {};
  }

  const existing: StudentCurriculumProgress = db.studentCurriculum[body.studentId] || {
    studentId: body.studentId,
    currentLessonId: CURRICULUM_LESSONS[0]?.id || 'b1-l001',
    completedLessonIds: [],
    updatedAt: '',
  };

  const completed = new Set(existing.completedLessonIds || []);
  if (body.markCompletedId) {
    completed.add(body.markCompletedId);
  }

  const nextLessonId = body.currentLessonId || existing.currentLessonId;
  const { current, prev, next } = getLessonNeighbors(nextLessonId);

  const updated: StudentCurriculumProgress = {
    studentId: body.studentId,
    series: current.series || 'leeyoungji',
    currentLessonId: current.id,
    completedLessonIds: Array.from(completed),
    updatedAt: new Date().toISOString(),
  };

  db.studentCurriculum[body.studentId] = updated;
  writeDb(db);

  return NextResponse.json({
    progress: updated,
    currentLesson: current,
    prevLesson: prev,
    nextLesson: next,
  });
}
