import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { readDbAsync, writeDbAsync } from '@/lib/db';
import type { UserAccount } from '@/lib/types';

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: '슈퍼 관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const db = await readDbAsync();
  const academies = db.users
    .filter((u) => u.role === 'academy')
    .map((a) => {
      const studentCount = db.users.filter(
        (u) => u.role === 'student' && u.academyId === a.academyId,
      ).length;
      return {
        id: a.id,
        academyId: a.academyId || a.id,
        name: a.academyName || a.name,
        username: a.username,
        studentCount,
        createdAt: a.createdAt,
      };
    });

  const totalStudents = db.users.filter((u) => u.role === 'student').length;
  return NextResponse.json({ academies, totalStudents });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: '슈퍼 관리자 권한이 필요합니다.' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      name?: string;
      username?: string;
      password?: string;
    };

    const name = (body.name || '').trim();
    const username = (body.username || '').trim();
    const password = (body.password || '1234').trim();

    if (!name || !username || !password) {
      return NextResponse.json(
        { error: '학원명, 학원 아이디, 비밀번호를 모두 입력해 주세요.' },
        { status: 400 },
      );
    }

    const db = await readDbAsync();
    if (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      return NextResponse.json({ error: '이미 사용 중인 아이디입니다.' }, { status: 409 });
    }

    const academyId = `acad-${Date.now()}`;
    const newAcademy: UserAccount = {
      id: academyId,
      username,
      password,
      name,
      role: 'academy',
      academyId,
      academyName: name,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newAcademy);
    await writeDbAsync(db);

    return NextResponse.json(
      {
        academy: {
          id: newAcademy.id,
          academyId,
          name: newAcademy.name,
          username: newAcademy.username,
          studentCount: 0,
          createdAt: newAcademy.createdAt,
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: '학원 계정 생성 중 오류가 발생했습니다.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: '슈퍼 관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const academyId = req.nextUrl.searchParams.get('academyId');
  if (!academyId) {
    return NextResponse.json({ error: 'academyId가 필요합니다.' }, { status: 400 });
  }

  const db = await readDbAsync();
  const removedStudentIds = new Set(
    db.users
      .filter((u) => u.role === 'student' && u.academyId === academyId)
      .map((u) => u.id),
  );

  db.users = db.users.filter((u) => u.academyId !== academyId && u.id !== academyId);
  db.assignments = db.assignments.filter((a) => !removedStudentIds.has(a.studentId));
  db.coupons = db.coupons.filter((c) => !removedStudentIds.has(c.studentId));
  db.progressNotes = db.progressNotes.filter((n) => !removedStudentIds.has(n.studentId));
  for (const sid of removedStudentIds) {
    delete db.missionDays[sid];
  }

  await writeDbAsync(db);
  return NextResponse.json({ ok: true });
}
