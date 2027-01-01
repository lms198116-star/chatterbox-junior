import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  generateAiShadowingComment,
  getKstTodayString,
  getMergedMissionDays,
  getStudentDailyProgressMap,
  pickWeakSentencesForReview,
  readDbAsync,
  translateEnToKo,
  writeDbAsync,
} from '@/lib/db';
import type { Assignment, ProgressNote, SentenceItem } from '@/lib/types';

async function parseSentencesInput(raw: string): Promise<SentenceItem[]> {
  const lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  return Promise.all(
    lines.map(async (line, i) => {
      const sep = line.includes('|') ? '|' : line.includes(' / ') ? ' / ' : null;
      if (sep) {
        const [en, ko] = line.split(sep).map((s) => s.trim());
        const cleanEn = (en || line).replace(/^\s*\d+[\.\)]\s*/, '').trim();
        return {
          id: `sen-${Date.now()}-${i}`,
          index: i + 1,
          english: cleanEn,
          korean: ko || (await translateEnToKo(cleanEn)),
        };
      }
      const cleanEn = line.replace(/^\s*\d+[\.\)]\s*/, '').trim();
      const korean = await translateEnToKo(cleanEn);
      return {
        id: `sen-${Date.now()}-${i}`,
        index: i + 1,
        english: cleanEn,
        korean,
      };
    }),
  );
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user || (user.role !== 'academy' && user.role !== 'admin')) {
    return NextResponse.json({ error: '학원 또는 관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const { id } = await context.params;
  const db = await readDbAsync();
  const student = db.users.find(
    (u) =>
      u.id === id &&
      u.role === 'student' &&
      (user.role === 'academy' ? u.academyId === user.academyId : true),
  );
  if (!student) {
    return NextResponse.json({ error: '학생을 찾을 수 없습니다.' }, { status: 404 });
  }

  const parent = db.users.find((u) => u.role === 'parent' && u.studentId === student.id);
  const assignments = db.assignments
    .filter((a) => a.studentId === student.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const missionDays = getMergedMissionDays(db, student.id);
  const dailyProgress = getStudentDailyProgressMap(db, student.id);
  const freePassCount = db.freePasses?.[student.id] || 0;
  const freePassUsedDays = db.freePassUsedDays?.[student.id] || [];
  const openedRandomBoxes = (db.openedRandomBoxes || [])
    .filter((b) => b.studentId === student.id)
    .sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  const coupons = db.coupons
    .filter((c) => c.studentId === student.id)
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  const progressNotes = db.progressNotes
    .filter((n) => n.studentId === student.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const freeTalkReports = (db.freeTalkReports || [])
    .filter((r) => r.studentId === student.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({
    today: getKstTodayString(0),
    student: {
      id: student.id,
      name: student.name,
      username: student.username,
      grade: student.grade || '',
      createdAt: student.createdAt,
    },
    parent: parent
      ? { id: parent.id, username: parent.username, name: parent.name }
      : null,
    assignments,
    missionDays,
    dailyProgress,
    freePassCount,
    freePassUsedDays,
    openedRandomBoxes,
    coupons,
    progressNotes,
    freeTalkReports,
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user || (user.role !== 'academy' && user.role !== 'admin')) {
    return NextResponse.json({ error: '학원 또는 관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const { id: studentId } = await context.params;
  const db = await readDbAsync();
  const student = db.users.find(
    (u) =>
      u.id === studentId &&
      u.role === 'student' &&
      (user.role === 'academy' ? u.academyId === user.academyId : true),
  );
  if (!student) {
    return NextResponse.json({ error: '학생을 찾을 수 없습니다.' }, { status: 404 });
  }

  const body = (await req.json()) as {
    type?:
      | 'assign_homework'
      | 'delete_assignment'
      | 'send_parent_feedback'
      | 'send_freetalk_to_parent'
      | 'add_progress_note'
      | 'delete_progress_note'
      | 'toggle_coupon_used';
    date?: string;
    reportId?: string;
    noteId?: string;
    title?: string;
    targetRounds?: number;
    sentencesText?: string;
    assignmentId?: string;
    teacherComment?: string;
    aiComment?: string;
    noteContent?: string;
    couponId?: string;
  };

  if (body.type === 'assign_homework') {
    const date = (body.date || getKstTodayString(0)).trim();
    const sentences = await parseSentencesInput(body.sentencesText || '');
    if (sentences.length === 0) {
      return NextResponse.json({ error: '최소 1개 이상의 문장을 입력해 주세요.' }, { status: 400 });
    }

    // Automatically mix in up to 4 random focus-practice (weak) sentences within the daily cap (50 / 60)
    const dailyCap = sentences.length > 50 ? 60 : 50;
    const reviewPool = pickWeakSentencesForReview(
      db,
      studentId,
      sentences.map((s) => s.english),
      4,
      sentences.length + 1,
    );
    if (reviewPool.length > 0) {
      const room = dailyCap - sentences.length;
      if (room > 0) {
        sentences.push(...reviewPool.slice(0, room));
      } else if (sentences.length > 10) {
        const swapCount = Math.min(3, reviewPool.length);
        sentences.splice(sentences.length - swapCount, swapCount, ...reviewPool.slice(0, swapCount));
      }
      sentences.forEach((s, idx) => {
        s.index = idx + 1;
      });
    }
    const month = parseInt(date.slice(5, 7), 10);
    const day = parseInt(date.slice(8, 10), 10);
    const title = (body.title || `${month}월 ${day}일 수업 쉐도잉 과제`).trim();
    const targetRounds = body.targetRounds && body.targetRounds > 0 ? body.targetRounds : 1;

    const existingIdx = db.assignments.findIndex(
      (a) => a.studentId === studentId && a.date === date,
    );

    const newAssignment: Assignment = {
      id: existingIdx >= 0 ? db.assignments[existingIdx].id : `hw-${studentId}-${date}-${Date.now()}`,
      studentId,
      date,
      title,
      targetRounds,
      completedRounds: 0,
      sentences,
      status: 'pending',
      parentFeedbackSent: false,
    };

    if (existingIdx >= 0) {
      db.assignments[existingIdx] = newAssignment;
    } else {
      db.assignments.push(newAssignment);
    }
    await writeDbAsync(db);
    return NextResponse.json({ assignment: newAssignment });
  }

  if (body.type === 'delete_assignment') {
    const beforeLen = db.assignments.length;
    db.assignments = db.assignments.filter(
      (a) => !(a.id === body.assignmentId && a.studentId === studentId),
    );
    if (db.assignments.length === beforeLen) {
      return NextResponse.json({ error: '해당 과제를 찾을 수 없습니다.' }, { status: 404 });
    }
    await writeDbAsync(db);
    return NextResponse.json({ ok: true });
  }

  if (body.type === 'send_parent_feedback') {
    const idx = db.assignments.findIndex(
      (a) => a.id === body.assignmentId && a.studentId === studentId,
    );
    if (idx === -1) {
      return NextResponse.json({ error: '해당 과제를 찾을 수 없습니다.' }, { status: 404 });
    }
    const assignment = db.assignments[idx];
    const nextComment = (body.teacherComment ?? '').trim();
    if (!nextComment) {
      return NextResponse.json({ error: '전송할 수업내용 피드백을 입력해 주세요.' }, { status: 400 });
    }

    assignment.teacherComment = nextComment;
    assignment.parentFeedbackSent = true;
    assignment.parentFeedbackSentAt = new Date().toISOString();

    db.assignments[idx] = assignment;
    await writeDbAsync(db);
    return NextResponse.json({ assignment });
  }

  if (body.type === 'send_freetalk_to_parent') {
    const report = (db.freeTalkReports || []).find(
      (r) => r.id === body.reportId && r.studentId === studentId,
    );
    if (!report) {
      return NextResponse.json({ error: '프리토킹 리포트를 찾을 수 없습니다.' }, { status: 404 });
    }
    report.sentToParent = true;
    report.sentToParentAt = new Date().toISOString();
    await writeDbAsync(db);
    return NextResponse.json({ report });
  }

  if (body.type === 'add_progress_note') {
    const content = (body.noteContent || '').trim();
    if (!content) {
      return NextResponse.json({ error: '진도 내용을 입력해 주세요.' }, { status: 400 });
    }
    const note: ProgressNote = {
      id: `note-${Date.now()}`,
      studentId,
      authorName: user.name,
      content,
      createdAt: new Date().toISOString(),
    };
    db.progressNotes.push(note);
    await writeDbAsync(db);
    return NextResponse.json({ note });
  }

  if (body.type === 'delete_progress_note') {
    db.progressNotes = db.progressNotes.filter(
      (n) => !(n.id === body.noteId && n.studentId === studentId),
    );
    await writeDbAsync(db);
    return NextResponse.json({ ok: true });
  }

  if (body.type === 'toggle_coupon_used') {
    const coupon = db.coupons.find((c) => c.id === body.couponId && c.studentId === studentId);
    if (!coupon) {
      return NextResponse.json({ error: '쿠폰을 찾을 수 없습니다.' }, { status: 404 });
    }
    coupon.used = !coupon.used;
    await writeDbAsync(db);
    return NextResponse.json({ coupon });
  }

  return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user || (user.role !== 'academy' && user.role !== 'admin')) {
    return NextResponse.json({ error: '학원 또는 관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const { id: studentId } = await context.params;
  const db = await readDbAsync();
  const student = db.users.find(
    (u) =>
      u.id === studentId &&
      u.role === 'student' &&
      (user.role === 'academy' ? u.academyId === user.academyId : true),
  );
  if (!student) {
    return NextResponse.json({ error: '학생을 찾을 수 없습니다.' }, { status: 404 });
  }

  db.users = db.users.filter((u) => u.id !== studentId && u.studentId !== studentId);
  db.assignments = db.assignments.filter((a) => a.studentId !== studentId);
  db.coupons = db.coupons.filter((c) => c.studentId !== studentId);
  db.progressNotes = db.progressNotes.filter((n) => n.studentId !== studentId);
  delete db.missionDays[studentId];

  await writeDbAsync(db);
  return NextResponse.json({ ok: true });
}
