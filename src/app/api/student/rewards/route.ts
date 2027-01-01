import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  getKstTodayString,
  getMergedMissionDays,
  readDbAsync,
  rollRandomBoxReward,
  writeDbAsync,
} from '@/lib/db';
import type { RandomBoxRecord, RewardCoupon, RewardTier } from '@/lib/types';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'student') {
    return NextResponse.json({ error: '학생 계정으로 로그인해 주세요.' }, { status: 403 });
  }

  let body: {
    action?: 'open_box' | 'use_free_pass';
    tier?: number;
    monthKey?: string;
    date?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 });
  }

  const db = await readDbAsync();
  const studentId = user.id;

  if (!db.freePasses) db.freePasses = {};
  if (!db.freePassUsedDays) db.freePassUsedDays = {};
  if (!db.openedRandomBoxes) db.openedRandomBoxes = [];
  if (!db.missionDays) db.missionDays = {};
  if (!db.coupons) db.coupons = [];

  if (body.action === 'open_box') {
    const tier = body.tier as RewardTier;
    const monthKey = typeof body.monthKey === 'string' ? body.monthKey.trim() : '';

    if (![10, 20, 30].includes(tier) || !/^\d{4}-\d{2}$/.test(monthKey)) {
      return NextResponse.json({ error: '올바른 보상 단계 또는 월 정보가 아닙니다.' }, { status: 400 });
    }

    const mergedDays = getMergedMissionDays(db, studentId);
    const completedInMonth = new Set(mergedDays.filter((d) => d.startsWith(monthKey))).size;
    if (completedInMonth < tier) {
      return NextResponse.json(
        { error: `${tier}일 미션을 먼저 완성해야 랜덤박스를 열 수 있어요! (현재 ${completedInMonth}일)` },
        { status: 400 },
      );
    }

    const alreadyOpened = db.openedRandomBoxes.find(
      (b) => b.studentId === studentId && b.monthKey === monthKey && b.tier === tier,
    );
    if (alreadyOpened) {
      return NextResponse.json(
        { error: '이미 이번 달 해당 단계의 랜덤박스를 열었어요.' },
        { status: 400 },
      );
    }

    const rolled = rollRandomBoxReward(tier);
    const nowIso = new Date().toISOString();

    const record: RandomBoxRecord = {
      id: `rbox-${studentId}-${monthKey}-${tier}-${Date.now()}`,
      studentId,
      monthKey,
      tier,
      rewardType: rolled.rewardType,
      value: rolled.value,
      label: rolled.label,
      openedAt: nowIso,
    };

    db.openedRandomBoxes.push(record);

    if (rolled.rewardType === 'free_pass') {
      db.freePasses[studentId] = (db.freePasses[studentId] || 0) + rolled.value;
    } else {
      const pct = rolled.value as RewardCoupon['discountPercent'];
      const coupon: RewardCoupon = {
        id: `cpn-${studentId}-${monthKey}-${tier}-${Date.now()}`,
        studentId,
        tier,
        discountPercent: pct,
        title: `30일 완성 수업료 ${pct}% 할인권`,
        code: `CBJ-30D-${pct}PCT-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        monthKey,
        issuedAt: nowIso,
        used: false,
      };
      db.coupons.push(coupon);
    }

    await writeDbAsync(db);

    const studentCoupons = db.coupons
      .filter((c) => c.studentId === studentId)
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
    const studentBoxes = db.openedRandomBoxes
      .filter((b) => b.studentId === studentId)
      .sort((a, b) => b.openedAt.localeCompare(a.openedAt));

    return NextResponse.json({
      record,
      freePassCount: db.freePasses[studentId] || 0,
      coupons: studentCoupons,
      openedBoxes: studentBoxes,
    });
  }

  if (body.action === 'use_free_pass') {
    const date = typeof body.date === 'string' ? body.date.trim() : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: '올바른 날짜 형식이 아닙니다.' }, { status: 400 });
    }

    const today = getKstTodayString(0);
    if (date > today) {
      return NextResponse.json(
        { error: '아직 오지 않은 미래 날짜에는 프리패스권을 사용할 수 없어요.' },
        { status: 400 },
      );
    }

    const currentPasses = db.freePasses[studentId] || 0;
    if (currentPasses < 1) {
      return NextResponse.json(
        { error: '보유한 숙제 프리패스권이 부족합니다.' },
        { status: 400 },
      );
    }

    const mergedDays = getMergedMissionDays(db, studentId);
    if (mergedDays.includes(date)) {
      return NextResponse.json(
        { error: '이미 완료 처리된 날짜입니다.' },
        { status: 400 },
      );
    }

    db.freePasses[studentId] = currentPasses - 1;

    const existingDays = db.missionDays[studentId] || [];
    if (!existingDays.includes(date)) {
      db.missionDays[studentId] = [...existingDays, date].sort();
    }

    const existingUsed = db.freePassUsedDays[studentId] || [];
    if (!existingUsed.includes(date)) {
      db.freePassUsedDays[studentId] = [...existingUsed, date].sort();
    }

    // If an incomplete assignment exists for that date, mark it completed via Free Pass
    const assignment = db.assignments.find(
      (a) => a.studentId === studentId && a.date === date && a.status !== 'completed',
    );
    if (assignment) {
      assignment.status = 'completed';
      assignment.completedRounds = assignment.targetRounds || 1;
      assignment.puzzleCompletedRounds = 1;
      assignment.quizCompleted = true;
      assignment.completedAt = new Date().toISOString();
    }

    await writeDbAsync(db);

    return NextResponse.json({
      date,
      freePassCount: db.freePasses[studentId] || 0,
      missionDays: getMergedMissionDays(db, studentId),
      freePassUsedDays: db.freePassUsedDays[studentId] || [],
    });
  }

  return NextResponse.json({ error: '지원하지 않는 요청입니다.' }, { status: 400 });
}
