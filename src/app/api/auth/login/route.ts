import { NextRequest, NextResponse } from 'next/server';
import { readDbAsync } from '@/lib/db';
import { encodeSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth';
import type { SessionUser } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { username?: string; password?: string };
    const username = (body.username || '').trim().normalize('NFC');
    const password = (body.password || '').trim().normalize('NFC');

    if (!username || !password) {
      return NextResponse.json(
        { error: '아이디와 비밀번호를 모두 입력해 주세요.' },
        { status: 400 },
      );
    }

    const db = await readDbAsync();
    const user = db.users.find(
      (u) =>
        u.username.trim().normalize('NFC').toLowerCase() === username.toLowerCase() &&
        u.password.trim().normalize('NFC') === password,
    );

    if (!user) {
      return NextResponse.json(
        { error: '아이디 또는 비밀번호가 올바르지 않습니다.' },
        { status: 401 },
      );
    }

    const sessionUser: SessionUser = {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      academyId: user.academyId,
      academyName: user.academyName,
      studentId: user.studentId,
      grade: user.grade,
    };

    const token = encodeSessionToken(sessionUser);
    const res = NextResponse.json({ user: sessionUser });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch {
    return NextResponse.json({ error: '로그인 처리 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
