import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  computeUpdatedAssignmentStats,
  getMonthKey,
  pickWeakSentencesForReview,
  readDbAsync,
  saveLatestStudentAudio,
  syncMonthCoupons,
  translateEnToKo,
  updateStudentWeakSentences,
  writeDbAsync,
} from '@/lib/db';
import { generateGeminiShadowingComment } from '@/lib/ai-analysis';
import type { SentenceAnalysis, SpeakingQuizResult } from '@/lib/types';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }

  const { id } = await context.params;
  const db = await readDbAsync();
  const assignment = db.assignments.find((a) => a.id === id);

  if (!assignment) {
    return NextResponse.json({ error: '과제를 찾을 수 없습니다.' }, { status: 404 });
  }

  if (user.role === 'student' && assignment.studentId !== user.id) {
    return NextResponse.json({ error: '접근 권한이 없습니다.' }, { status: 403 });
  }

  let updated = false;
  for (const s of assignment.sentences) {
    if (
      !s.korean ||
      s.korean === '원어민 발음을 듣고 따라 말해보세요.' ||
      s.korean === '뜻을 떠올리며 영어 문장을 완성해 보세요.'
    ) {
      const translated = await translateEnToKo(s.english);
      if (translated !== s.english) {
        s.korean = translated;
        updated = true;
      }
    }
  }
  if (updated) {
    await writeDbAsync(db);
  }

  const reviewSentences = pickWeakSentencesForReview(
    db,
    assignment.studentId,
    assignment.sentences.map((s) => s.english),
    5,
    assignment.sentences.length + 1,
  );

  return NextResponse.json({ assignment, reviewSentences });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as {
    action?: 'start' | 'save_shadowing_round' | 'complete_round' | 'complete_puzzle' | 'complete_quiz';
    sentenceAnalyses?: SentenceAnalysis[];
    puzzleAccuracy?: number;
    speakingQuiz?: SpeakingQuizResult;
  };

  const db = await readDbAsync();
  const idx = db.assignments.findIndex((a) => a.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: '과제를 찾을 수 없습니다.' }, { status: 404 });
  }

  const assignment = db.assignments[idx];
  if (user.role === 'student' && assignment.studentId !== user.id) {
    return NextResponse.json({ error: '접근 권한이 없습니다.' }, { status: 403 });
  }

  const nowIso = new Date().toISOString();

  if (body.action === 'start') {
    if (!assignment.startedAt) {
      assignment.startedAt = nowIso;
    }
    if (assignment.status === 'pending') {
      assignment.status = 'in_progress';
    }
    db.assignments[idx] = assignment;
    await writeDbAsync(db);
    return NextResponse.json({ assignment, newlyIssuedCoupons: [] });
  }

  if (body.action === 'save_shadowing_round') {
    if (!assignment.startedAt) {
      assignment.startedAt = nowIso;
    }
    assignment.shadowingDone = true;
    if (body.sentenceAnalyses && body.sentenceAnalyses.length > 0) {
      const audioClips: Record<string, string> = {};
      const strippedAnalyses: SentenceAnalysis[] = body.sentenceAnalyses.map((sa) => {
        if (sa.audioDataUrl) {
          audioClips[sa.sentenceId] = sa.audioDataUrl;
        }
        const rest = { ...sa };
        delete rest.audioDataUrl;
        return rest;
      });
      if (Object.keys(audioClips).length > 0) {
        await saveLatestStudentAudio(assignment.studentId, assignment.id, audioClips);
      }

      assignment.sentenceAnalyses = strippedAnalyses;
      const koMap = new Map(assignment.sentences.map((s) => [s.id, s.korean]));
      updateStudentWeakSentences(
        db,
        assignment.studentId,
        strippedAnalyses.map((sa) => ({
          english: sa.english,
          korean: sa.korean || koMap.get(sa.sentenceId) || '',
          score: Math.round((sa.accuracy + sa.fluency) / 2),
        })),
        85,
        90,
      );
      const stats = computeUpdatedAssignmentStats(assignment, strippedAnalyses);
      assignment.overallAccuracy = stats.overallAccuracy;
      assignment.overallFluency = stats.overallFluency;
      assignment.overallAccent = stats.overallAccent;
      assignment.overallConfidence = stats.overallConfidence;

      const student = db.users.find((u) => u.id === assignment.studentId);
      assignment.aiComment = await generateGeminiShadowingComment(
        student?.name || '학생',
        stats.overallAccuracy,
        stats.overallFluency,
        strippedAnalyses,
        stats.overallAccent,
        stats.overallConfidence,
      );
      // Auto-send AI analysis report to parent immediately upon student submission
      assignment.parentFeedbackSent = true;
      assignment.parentFeedbackSentAt = nowIso;
    }
    if (assignment.status === 'pending') {
      assignment.status = 'in_progress';
    }
    db.assignments[idx] = assignment;
    await writeDbAsync(db);
    return NextResponse.json({ assignment });
  }

  if (body.action === 'complete_round') {
    if (!assignment.startedAt) {
      assignment.startedAt = nowIso;
    }

    const nextRounds = Math.min(assignment.targetRounds, assignment.completedRounds + 1);
    assignment.completedRounds = nextRounds;

    if (body.sentenceAnalyses && body.sentenceAnalyses.length > 0) {
      const audioClips: Record<string, string> = {};
      const strippedAnalyses: SentenceAnalysis[] = body.sentenceAnalyses.map((sa) => {
        if (sa.audioDataUrl) {
          audioClips[sa.sentenceId] = sa.audioDataUrl;
        }
        const rest = { ...sa };
        delete rest.audioDataUrl;
        return rest;
      });
      if (Object.keys(audioClips).length > 0) {
        await saveLatestStudentAudio(assignment.studentId, assignment.id, audioClips);
      }

      assignment.sentenceAnalyses = strippedAnalyses;
      const koMap = new Map(assignment.sentences.map((s) => [s.id, s.korean]));
      updateStudentWeakSentences(
        db,
        assignment.studentId,
        strippedAnalyses.map((sa) => ({
          english: sa.english,
          korean: sa.korean || koMap.get(sa.sentenceId) || '',
          score: Math.round((sa.accuracy + sa.fluency) / 2),
        })),
        85,
        90,
      );
      const stats = computeUpdatedAssignmentStats(assignment, strippedAnalyses);
      assignment.overallAccuracy = stats.overallAccuracy;
      assignment.overallFluency = stats.overallFluency;
      assignment.overallAccent = stats.overallAccent;
      assignment.overallConfidence = stats.overallConfidence;

      const student = db.users.find((u) => u.id === assignment.studentId);
      assignment.aiComment = await generateGeminiShadowingComment(
        student?.name || '학생',
        stats.overallAccuracy,
        stats.overallFluency,
        strippedAnalyses,
        stats.overallAccent,
        stats.overallConfidence,
      );
      // Auto-send AI analysis report to parent immediately upon student submission
      assignment.parentFeedbackSent = true;
      assignment.parentFeedbackSentAt = nowIso;
    }

    let newlyIssuedCoupons = [] as ReturnType<typeof syncMonthCoupons>;

    if (nextRounds >= assignment.targetRounds) {
      assignment.status = 'completed';
      assignment.completedAt = nowIso;

      if (!db.missionDays) db.missionDays = {};
      const existingDays = db.missionDays[assignment.studentId] || [];
      if (!existingDays.includes(assignment.date)) {
        db.missionDays[assignment.studentId] = [...existingDays, assignment.date];
      }
      newlyIssuedCoupons = syncMonthCoupons(
        db,
        assignment.studentId,
        getMonthKey(assignment.date),
      );
    } else {
      assignment.status = 'in_progress';
    }

    db.assignments[idx] = assignment;
    await writeDbAsync(db);
    return NextResponse.json({ assignment, newlyIssuedCoupons });
  }

  if (body.action === 'complete_puzzle') {
    if (!assignment.startedAt) {
      assignment.startedAt = nowIso;
    }
    assignment.puzzleCompletedRounds = Math.min(
      assignment.targetRounds,
      (assignment.puzzleCompletedRounds ?? 0) + 1,
    );
    if (typeof body.puzzleAccuracy === 'number' && !Number.isNaN(body.puzzleAccuracy)) {
      assignment.puzzleAccuracy = Math.max(0, Math.min(100, Math.round(body.puzzleAccuracy)));
    }
    if (assignment.status === 'pending') {
      assignment.status = 'in_progress';
    }

    db.assignments[idx] = assignment;
    await writeDbAsync(db);
    return NextResponse.json({ assignment, newlyIssuedCoupons: [] });
  }

  if (body.action === 'complete_quiz') {
    if (!body.speakingQuiz || body.speakingQuiz.overallScore < 70) {
      return NextResponse.json(
        {
          error:
            '10문제 테스트는 70점 이상을 받아야 통과 및 숙제 제출이 가능합니다. 재시험에 도전해 주세요!',
        },
        { status: 400 },
      );
    }
    if (!assignment.startedAt) {
      assignment.startedAt = nowIso;
    }
    if (body.speakingQuiz) {
      assignment.speakingQuiz = body.speakingQuiz;
      assignment.quizCompleted = true;
      updateStudentWeakSentences(
        db,
        assignment.studentId,
        body.speakingQuiz.items.map((item) => ({
          english: item.targetEnglish,
          korean: item.korean,
          score: item.score,
          forceWeak: !item.passed,
        })),
        80,
        90,
      );
    }

    const nextRounds = Math.min(
      assignment.targetRounds,
      Math.max(assignment.completedRounds, assignment.completedRounds + 1),
    );
    assignment.completedRounds = nextRounds;

    const student = db.users.find((u) => u.id === assignment.studentId);
    const analyses = assignment.sentenceAnalyses || [];
    const acc =
      assignment.overallAccuracy ?? body.speakingQuiz?.hexagon.pronunciation ?? 85;
    const flu =
      assignment.overallFluency ?? body.speakingQuiz?.hexagon.speed ?? 85;
    const accent =
      assignment.overallAccent ?? body.speakingQuiz?.hexagon.accent ?? Math.round((acc + flu) / 2);
    const conf =
      assignment.overallConfidence ?? Math.min(98, Math.round(flu + 2));

    assignment.overallAccuracy = acc;
    assignment.overallFluency = flu;
    assignment.overallAccent = accent;
    assignment.overallConfidence = conf;

    assignment.aiComment = await generateGeminiShadowingComment(
      student?.name || '학생',
      acc,
      flu,
      analyses,
      accent,
      conf,
      {
        puzzleAccuracy: assignment.puzzleAccuracy,
        speakingQuiz: assignment.speakingQuiz,
      },
    );

    // Auto-send comprehensive 3-step report to parent upon submission
    assignment.parentFeedbackSent = true;
    assignment.parentFeedbackSentAt = nowIso;

    let newlyIssuedCoupons = [] as ReturnType<typeof syncMonthCoupons>;
    if (nextRounds >= assignment.targetRounds) {
      assignment.status = 'completed';
      assignment.completedAt = nowIso;

      if (!db.missionDays) db.missionDays = {};
      const existingDays = db.missionDays[assignment.studentId] || [];
      if (!existingDays.includes(assignment.date)) {
        db.missionDays[assignment.studentId] = [...existingDays, assignment.date];
      }
      newlyIssuedCoupons = syncMonthCoupons(
        db,
        assignment.studentId,
        getMonthKey(assignment.date),
      );
    } else {
      assignment.status = 'in_progress';
    }

    db.assignments[idx] = assignment;
    await writeDbAsync(db);
    return NextResponse.json({ assignment, newlyIssuedCoupons });
  }

  return NextResponse.json({ error: '지원하지 않는 작업입니다.' }, { status: 400 });
}
