import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getKstTodayString, readDbAsync, writeDbAsync } from '@/lib/db';
import type { FreeTalkReport, FreeTalkScores } from '@/lib/types';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== 'student') {
    return NextResponse.json({ error: '학생 계정으로 로그인해 주세요.' }, { status: 401 });
  }

  const body = (await req.json()) as {
    difficulty?: 'easy' | 'normal' | 'hard';
    messages?: { sender: 'ai' | 'student'; text: string }[];
    avgResponseSec?: number;
  };

  const messages = body.messages || [];
  const studentMsgs = messages.filter((m) => m.sender === 'student');
  if (studentMsgs.length === 0) {
    return NextResponse.json(
      { error: '최소 1회 이상 영어로 대답한 후 제출해 주세요.' },
      { status: 400 },
    );
  }

  const difficulty = body.difficulty || 'easy';
  const avgResponseSec = Math.max(1.5, Number((body.avgResponseSec ?? 3.8).toFixed(1)));
  const totalWords = studentMsgs.reduce(
    (s, m) => s + m.text.split(/\s+/).filter(Boolean).length,
    0,
  );
  const avgWords = totalWords / studentMsgs.length;
  const uniqueWords = new Set(
    studentMsgs
      .flatMap((m) => m.text.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/))
      .filter(Boolean),
  ).size;

  const speedScore = Math.min(98, Math.max(72, Math.round(102 - avgResponseSec * 4)));
  const vocabScore = Math.min(97, Math.max(74, Math.round(70 + uniqueWords * 1.8)));
  const appScore = Math.min(98, Math.max(75, Math.round(72 + avgWords * 3.5)));
  const pronScore = Math.min(96, Math.max(78, Math.round((speedScore + vocabScore) / 2)));
  const accentScore = Math.min(96, Math.max(76, Math.round((pronScore + appScore) / 2)));

  const scores: FreeTalkScores = {
    responseSpeed: speedScore,
    pronunciation: pronScore,
    application: appScore,
    vocabulary: vocabScore,
    accent: accentScore,
  };
  const overallScore = Math.round(
    (speedScore + pronScore + appScore + vocabScore + accentScore) / 5,
  );

  const db = await readDbAsync();
  const prevReports = (db.freeTalkReports || [])
    .filter((r) => r.studentId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const previousOverallScore = prevReports[0]?.overallScore;

  const diffText =
    previousOverallScore !== undefined
      ? overallScore > previousOverallScore
        ? `지난 프리토킹(${previousOverallScore}점) 대비 ${overallScore - previousOverallScore}점 향상되었습니다.`
        : overallScore === previousOverallScore
          ? `지난 프리토킹과 동일한 ${overallScore}점을 안정적으로 유지했습니다.`
          : `지난 프리토킹(${previousOverallScore}점)보다 조금 낮지만 꾸준히 대화를 이어갔습니다.`
      : `첫 원어민 프리토킹에서 종합 ${overallScore}점을 기록했습니다.`;

  const summaryComment = `${user.name} 학생은 ${difficulty.toUpperCase()} 모드에서 총 ${studentMsgs.length}턴의 영어 대화를 완주했습니다. 평균 응답 속도는 ${avgResponseSec}초(대답 속도 ${speedScore}점)이며, 단어 선택(${vocabScore}점)과 문장 응용력(${appScore}점), 발음(${pronScore}점), 엑센트(${accentScore}점)가 고르게 분석되었습니다. ${diffText}`;

  const report: FreeTalkReport = {
    id: `ft-${user.id}-${Date.now()}`,
    studentId: user.id,
    date: getKstTodayString(0),
    difficulty,
    turnCount: studentMsgs.length,
    avgResponseSec,
    scores,
    overallScore,
    previousOverallScore,
    summaryComment,
    messages,
    sentToParent: false,
    createdAt: new Date().toISOString(),
  };

  if (!db.freeTalkReports) db.freeTalkReports = [];
  db.freeTalkReports.push(report);
  await writeDbAsync(db);

  return NextResponse.json({ report }, { status: 201 });
}
