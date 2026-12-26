import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { readDbAsync, writeDb } from '@/lib/db';
import type { PushSubscriptionRecord } from '@/lib/types';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || (user.role !== 'student' && user.role !== 'parent')) {
    return NextResponse.json({ error: '학생 또는 학부모 계정으로 로그인해 주세요.' }, { status: 401 });
  }

  const studentId = user.role === 'student' ? user.id : user.studentId;
  if (!studentId) {
    return NextResponse.json({ error: '연결된 학생 정보가 없습니다.' }, { status: 400 });
  }

  const body = (await req.json().catch(() => null)) as {
    subscription?: {
      endpoint?: string;
      keys?: { p256dh?: string; auth?: string };
    };
  } | null;

  const sub = body?.subscription;
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) {
    return NextResponse.json({ error: '유효한 푸시 구독 정보가 아닙니다.' }, { status: 400 });
  }

  const db = await readDbAsync();
  if (!db.pushSubscriptions) {
    db.pushSubscriptions = [];
  }

  const record: PushSubscriptionRecord = {
    id: `push-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId: user.id,
    role: user.role,
    studentId,
    endpoint: sub.endpoint,
    keys: {
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
    },
    createdAt: new Date().toISOString(),
  };

  // Replace existing subscription for the same endpoint
  db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.endpoint !== sub.endpoint);
  db.pushSubscriptions.push(record);
  writeDb(db);

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as { endpoint?: string } | null;
  if (!body?.endpoint) {
    return NextResponse.json({ ok: true });
  }

  const db = await readDbAsync();
  if (db.pushSubscriptions) {
    db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.endpoint !== body.endpoint);
    writeDb(db);
  }

  return NextResponse.json({ ok: true });
}
