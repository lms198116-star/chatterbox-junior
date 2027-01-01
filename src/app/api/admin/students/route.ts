import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getKstTodayString, getMergedMissionDays, getMonthKey, readDbAsync, writeDbAsync } from '@/lib/db';
import type { UserAccount } from '@/lib/types';

function canManageStudents(role: string): boolean {
  return role === 'academy' || role === 'admin';
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !canManageStudents(user.role)) {
    return NextResponse.json({ error: '학원 또는 관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const q = (req.nextUrl.searchParams.get('q') || '').trim().toLowerCase();
  const db = await readDbAsync();
  const today = getKstTodayString(0);
  const monthKey = getMonthKey(today);

  const students = db.users
    .filter((u) => u.role === 'student')
    .filter((s) => (user.role === 'academy' ? s.academyId === user.academyId : true))
    .filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        (s.grade || '').toLowerCase().includes(q)
      );
    })
    .map((s) => {
      const parent = db.users.find((u) => u.role === 'parent' && u.studentId === s.id);
      const todayAssignment = db.assignments.find(
        (a) => a.studentId === s.id && a.date === today,
      );
      const monthDays = getMergedMissionDays(db, s.id).filter((d) => d.startsWith(monthKey));
      return {
        id: s.id,
        name: s.name,
        username: s.username,
        grade: s.grade || '',
        parentUsername: parent?.username || '',
        todayStatus: todayAssignment?.status || 'none',
        todayFeedbackSent: todayAssignment?.parentFeedbackSent || false,
        monthCompletedDays: new Set(monthDays).size,
      };
    });

  return NextResponse.json({ today, students });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !canManageStudents(user.role)) {
    return NextResponse.json({ error: '학원 또는 관리자 권한이 필요합니다.' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      name?: string;
      username?: string;
      password?: string;
      parentUsername?: string;
      parentPassword?: string;
      grade?: string;
    };

    const name = (body.name || '').trim();
    const username = (body.username || '').trim();
    const password = (body.password || '1234').trim();
    const parentUsername = (body.parentUsername || `parent_${username}`).trim();
    const parentPassword = (body.parentPassword || password).trim();
    const grade = (body.grade || '초등').trim();

    if (!name || !username || !parentUsername) {
      return NextResponse.json(
        { error: '학생 이름, 학생 아이디, 학부모 아이디를 입력해 주세요.' },
        { status: 400 },
      );
    }

    if (username.toLowerCase() === parentUsername.toLowerCase()) {
      return NextResponse.json(
        { error: '학생 아이디와 학부모 아이디는 다르게 설정해 주세요.' },
        { status: 400 },
      );
    }

    const db = await readDbAsync();
    if (
      db.users.some(
        (u) =>
          u.username.toLowerCase() === username.toLowerCase() ||
          u.username.toLowerCase() === parentUsername.toLowerCase(),
      )
    ) {
      return NextResponse.json({ error: '이미 사용 중인 아이디입니다.' }, { status: 409 });
    }

    const nowIso = new Date().toISOString();
    const studentId = `stu-${Date.now()}`;
    const academyId = user.academyId || 'acad-a';
    const academyName = user.academyName || user.name;

    const newStudent: UserAccount = {
      id: studentId,
      username,
      password,
      name,
      role: 'student',
      academyId,
      academyName,
      grade,
      createdAt: nowIso,
    };

    const newParent: UserAccount = {
      id: `par-${Date.now()}`,
      username: parentUsername,
      password: parentPassword,
      name: `${name} 학부모`,
      role: 'parent',
      academyId,
      academyName,
      studentId,
      createdAt: nowIso,
    };

    db.users.push(newStudent, newParent);
    db.missionDays[studentId] = [];
    await writeDbAsync(db);

    return NextResponse.json(
      {
        student: {
          id: newStudent.id,
          name: newStudent.name,
          username: newStudent.username,
          grade: newStudent.grade,
          parentUsername: newParent.username,
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: '학생 등록 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
