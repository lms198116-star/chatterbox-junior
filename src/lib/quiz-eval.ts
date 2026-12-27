import type { Assignment, QuizHexagonScores, QuizQuestionResult, SpeakingQuizResult } from './types';

function normalizeText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\bi'm\b/g, 'i am')
    .replace(/\byou're\b/g, 'you are')
    .replace(/\bhe's\b/g, 'he is')
    .replace(/\bshe's\b/g, 'she is')
    .replace(/\bit's\b/g, 'it is')
    .replace(/\bwe're\b/g, 'we are')
    .replace(/\bthey're\b/g, 'they are')
    .replace(/\bdon't\b/g, 'do not')
    .replace(/\bdoesn't\b/g, 'does not')
    .replace(/\bdidn't\b/g, 'did not')
    .replace(/\bcan't\b/g, 'can not')
    .replace(/\bwon't\b/g, 'will not')
    .replace(/\bisn't\b/g, 'is not')
    .replace(/\baren't\b/g, 'are not')
    .replace(/\bi'll\b/g, 'i will')
    .replace(/\bi'd\b/g, 'i would')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function lcsLength(a: string[], b: string[]): number {
  const m = a.length;
  const n = b.length;
  if (m === 0 || n === 0) return 0;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }
  return dp[m][n];
}

export interface EvaluatedQuizAnswer {
  result: QuizQuestionResult;
  axes: QuizHexagonScores;
}

export function evaluateQuizAnswer(
  sentenceId: string,
  korean: string,
  targetEnglish: string,
  spokenEnglish: string,
  responseSec: number,
): EvaluatedQuizAnswer {
  const targetTokens = normalizeText(targetEnglish);
  const spokenTokens = normalizeText(spokenEnglish);

  if (spokenTokens.length === 0 || targetTokens.length === 0) {
    const emptyAxes: QuizHexagonScores = {
      vocabulary: 25,
      wordOrder: 25,
      accent: 30,
      speed: 30,
      pronunciation: 30,
      accuracy: 25,
    };
    return {
      result: {
        sentenceId,
        korean,
        targetEnglish,
        spokenEnglish: spokenEnglish.trim(),
        responseSec: Number(responseSec.toFixed(1)),
        passed: false,
        score: 25,
      },
      axes: emptyAxes,
    };
  }

  // 1) 단어 (vocabulary): multiset overlap of target tokens found in spoken tokens
  const spokenBag = [...spokenTokens];
  let matchedWords = 0;
  for (const w of targetTokens) {
    const foundIdx = spokenBag.indexOf(w);
    if (foundIdx !== -1) {
      matchedWords++;
      spokenBag.splice(foundIdx, 1);
    }
  }
  const vocabRatio = matchedWords / targetTokens.length;
  const vocabulary = Math.min(100, Math.max(30, Math.round(vocabRatio * 100)));

  // 2) 어순 (wordOrder): LCS ratio relative to target length
  const lcs = lcsLength(targetTokens, spokenTokens);
  const orderRatio = lcs / targetTokens.length;
  const wordOrder = Math.min(100, Math.max(30, Math.round(orderRatio * 100)));

  // 3) 속도 (speed): response time in seconds
  const clampedSec = Math.max(0.8, Math.min(20, responseSec));
  let speed = 96;
  if (clampedSec <= 3.5) speed = 96;
  else if (clampedSec <= 5.5) speed = 90;
  else if (clampedSec <= 8.0) speed = 82;
  else if (clampedSec <= 11.0) speed = 73;
  else speed = 64;
  // Scale slightly if student only spoke 1-2 random words
  if (vocabRatio < 0.35) {
    speed = Math.max(45, speed - 20);
  }

  // 4) 정확도 (accuracy): overall sentence accuracy including length balance
  const lenPenalty =
    Math.abs(spokenTokens.length - targetTokens.length) / Math.max(targetTokens.length, 1);
  const lengthScore = Math.max(0, 1 - lenPenalty * 0.45);
  const accuracy = Math.min(
    100,
    Math.max(30, Math.round((vocabRatio * 0.45 + orderRatio * 0.45 + lengthScore * 0.1) * 100)),
  );

  // 5) 발음 (pronunciation): STT clarity estimate weighted by accuracy & vocab
  const pronunciation = Math.min(
    100,
    Math.max(35, Math.round(accuracy * 0.7 + vocabulary * 0.3)),
  );

  // 6) 엑센트 (accent): phrasing flow (wordOrder + speed + pronunciation)
  const accent = Math.min(
    100,
    Math.max(35, Math.round(wordOrder * 0.45 + pronunciation * 0.35 + speed * 0.2)),
  );

  const score = Math.round(
    (vocabulary + wordOrder + accent + speed + pronunciation + accuracy) / 6,
  );

  return {
    result: {
      sentenceId,
      korean,
      targetEnglish,
      spokenEnglish: spokenEnglish.trim(),
      responseSec: Number(clampedSec.toFixed(1)),
      passed: accuracy >= 65,
      score,
    },
    axes: {
      vocabulary,
      wordOrder,
      accent,
      speed,
      pronunciation,
      accuracy,
    },
  };
}

export function aggregateSpeakingQuiz(evaluated: EvaluatedQuizAnswer[]): SpeakingQuizResult {
  const count = Math.max(1, evaluated.length);
  const avg = (getter: (e: EvaluatedQuizAnswer) => number) =>
    Math.round(evaluated.reduce((sum, item) => sum + getter(item), 0) / count);

  const hexagon: QuizHexagonScores = {
    vocabulary: avg((e) => e.axes.vocabulary),
    wordOrder: avg((e) => e.axes.wordOrder),
    accent: avg((e) => e.axes.accent),
    speed: avg((e) => e.axes.speed),
    pronunciation: avg((e) => e.axes.pronunciation),
    accuracy: avg((e) => e.axes.accuracy),
  };

  const overallScore = Math.round(
    (hexagon.vocabulary +
      hexagon.wordOrder +
      hexagon.accent +
      hexagon.speed +
      hexagon.pronunciation +
      hexagon.accuracy) /
      6,
  );

  return {
    completedAt: new Date().toISOString(),
    totalQuestions: evaluated.length,
    passedCount: evaluated.filter((e) => e.result.passed).length,
    overallScore,
    hexagon,
    items: evaluated.map((e) => e.result),
  };
}

export function computeMissionGrade(assignment: Assignment): {
  totalScore: number;
  grade: 'S' | 'A+' | 'A' | 'B+' | 'B';
  label: string;
} {
  const shadowAvg =
    assignment.overallAccuracy !== undefined && assignment.overallFluency !== undefined
      ? Math.round((assignment.overallAccuracy + assignment.overallFluency) / 2)
      : assignment.overallAccuracy ?? null;
  const puzzleScore =
    assignment.puzzleAccuracy !== undefined
      ? assignment.puzzleAccuracy
      : (assignment.puzzleCompletedRounds ?? 0) > 0
        ? 90
        : null;
  const quizScore = assignment.speakingQuiz?.overallScore ?? null;

  let weightedSum = 0;
  let weightTotal = 0;
  if (shadowAvg !== null) {
    weightedSum += shadowAvg * 0.4;
    weightTotal += 0.4;
  }
  if (puzzleScore !== null) {
    weightedSum += puzzleScore * 0.2;
    weightTotal += 0.2;
  }
  if (quizScore !== null) {
    weightedSum += quizScore * 0.4;
    weightTotal += 0.4;
  }

  const totalScore = weightTotal > 0 ? Math.round(weightedSum / weightTotal) : 85;
  if (totalScore >= 92) return { totalScore, grade: 'S', label: '최우수' };
  if (totalScore >= 85) return { totalScore, grade: 'A+', label: '매우 우수' };
  if (totalScore >= 78) return { totalScore, grade: 'A', label: '우수' };
  if (totalScore >= 70) return { totalScore, grade: 'B+', label: '양호' };
  return { totalScore, grade: 'B', label: '노력 중' };
}
