import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { readDbAsync, writeDbAsync } from '@/lib/db';
import type { ClassNote } from '@/lib/types';

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }

  const db = await readDbAsync();
  const allNotes = db.classNotes || [];

  if (user.role === 'admin' || user.role === 'academy') {
    const studentId = req.nextUrl.searchParams.get('studentId');
    if (!studentId) {
      return NextResponse.json({ notes: [] });
    }
    const notes = allNotes
      .filter((n) => n.studentId === studentId)
      .sort((a, b) => b.date.localeCompare(a.date));
    return NextResponse.json({ notes });
  }

  if (user.role === 'student') {
    const notes = allNotes
      .filter((n) => n.studentId === user.id && n.sentToStudent)
      .sort((a, b) => b.date.localeCompare(a.date));
    return NextResponse.json({ notes });
  }

  if (user.role === 'parent' && user.studentId) {
    const notes = allNotes
      .filter((n) => n.studentId === user.studentId && n.sentToParent)
      .sort((a, b) => b.date.localeCompare(a.date));
    return NextResponse.json({ notes });
  }

  return NextResponse.json({ notes: [] });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || (user.role !== 'admin' && user.role !== 'academy')) {
    return NextResponse.json({ error: '강사/관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    studentId?: string;
    date?: string;
    title?: string;
    htmlContent?: string;
    sentToStudent?: boolean;
    sentToParent?: boolean;
  } | null;

  if (!body?.studentId || !body?.date) {
    return NextResponse.json({ error: '학생과 날짜를 선택해 주세요.' }, { status: 400 });
  }

  const db = await readDbAsync();
  if (!db.classNotes) {
    db.classNotes = [];
  }

  const existingIdx = db.classNotes.findIndex(
    (n) => n.studentId === body.studentId && n.date === body.date,
  );

  const now = new Date().toISOString();
  let savedNote: ClassNote;

  if (existingIdx >= 0) {
    const prev = db.classNotes[existingIdx];
    savedNote = {
      ...prev,
      title: (body.title ?? prev.title).trim() || `${body.date} 수업 필기`,
      htmlContent: body.htmlContent ?? prev.htmlContent,
      sentToStudent: body.sentToStudent ?? prev.sentToStudent,
      sentToParent: body.sentToParent ?? prev.sentToParent,
      updatedAt: now,
    };
    db.classNotes[existingIdx] = savedNote;
  } else {
    savedNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      studentId: body.studentId,
      date: body.date,
      title: (body.title || '').trim() || `${body.date} 수업 필기`,
      htmlContent: body.htmlContent || '',
      sentToStudent: Boolean(body.sentToStudent),
      sentToParent: Boolean(body.sentToParent),
      updatedAt: now,
    };
    db.classNotes.push(savedNote);
  }

  await writeDbAsync(db);

  const notes = db.classNotes
    .filter((n) => n.studentId === body.studentId)
    .sort((a, b) => b.date.localeCompare(a.date));

  return NextResponse.json({ note: savedNote, notes });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || (user.role !== 'admin' && user.role !== 'academy')) {
    return NextResponse.json({ error: '강사/관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: '삭제할 필기 ID가 필요합니다.' }, { status: 400 });
  }

  const db = await readDbAsync();
  if (db.classNotes) {
    db.classNotes = db.classNotes.filter((n) => n.id !== id);
    await writeDbAsync(db);
  }

  return NextResponse.json({ ok: true });
}
