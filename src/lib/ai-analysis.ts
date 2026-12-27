import { generateAiShadowingComment } from './db';
import type { SentenceAnalysis, SpeakingQuizResult } from './types';

export interface ComprehensiveAnalysisExtras {
  puzzleAccuracy?: number;
  speakingQuiz?: SpeakingQuizResult;
}

/**
 * Uses Gemini (gemini-3.5-flash-lite) to analyze the student's actual shadowing,
 * puzzle accuracy, and 10-question speaking test results and produce a structured,
 * parent-friendly Korean report.
 */
export async function generateGeminiShadowingComment(
  studentName: string,
  overallAccuracy: number,
  overallFluency: number,
  analyses: SentenceAnalysis[],
  overallAccent = Math.round((overallAccuracy + overallFluency) / 2),
  overallConfidence = Math.min(98, Math.round(overallFluency + 2)),
  extras?: ComprehensiveAnalysisExtras,
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  const quiz = extras?.speakingQuiz;
  const puzzleAcc = extras?.puzzleAccuracy;

  if (!apiKey || (analyses.length === 0 && !quiz)) {
    return buildStructuredFallback(
      studentName,
      overallAccuracy,
      overallFluency,
      analyses,
      overallAccent,
      overallConfidence,
      extras,
    );
  }

  const sortedByScore = [...analyses].sort(
    (a, b) => a.accuracy + a.fluency - (b.accuracy + b.fluency),
  );
  const weakestList = sortedByScore.slice(0, 4);
  const strongestList = [...sortedByScore].reverse().slice(0, 4);

  const sampleParts: string[] = [];
  if (analyses.length > 0) {
    sampleParts.push(
      '[1단계 쉐도잉 잘한 문장]',
      ...strongestList.map(
        (s, i) =>
          `${i + 1}. 원문: "${s.english}" | 학생 발화: "${s.spokenTranscript || '(녹음 완료)'}" | 발음 ${s.accuracy}%, 유창성 ${s.fluency}%`,
      ),
      '',
      '[1단계 쉐도잉 보완 필요 문장]',
      ...weakestList.map(
        (s, i) =>
          `${i + 1}. 원문: "${s.english}" | 학생 발화: "${s.spokenTranscript || '(녹음 완료)'}" | 발음 ${s.accuracy}%, 유창성 ${s.fluency}%`,
      ),
    );
  }
  if (puzzleAcc !== undefined) {
    sampleParts.push('', `[2단계 단어 퍼즐 게임] 첫 시도 정답률: ${puzzleAcc}%`);
  }
  if (quiz) {
    const h = quiz.hexagon;
    const quizWeak = [...quiz.items].sort((a, b) => a.score - b.score).slice(0, 3);
    const quizStrong = [...quiz.items].sort((a, b) => b.score - a.score).slice(0, 2);
    sampleParts.push(
      '',
      `[3단계 10문제 묻고 답하기 테스트 (한글→영어 스피킹)]`,
      `- 정답: ${quiz.passedCount}/${quiz.totalQuestions}문항, 종합 ${quiz.overallScore}점`,
      `- 6대 영역: 단어 ${h.vocabulary}점 · 어순 ${h.wordOrder}점 · 엑센트 ${h.accent}점 · 속도 ${h.speed}점 · 발음 ${h.pronunciation}점 · 정확도 ${h.accuracy}점`,
      `- 잘 대답한 문장: ${quizStrong.map((q) => `"${q.targetEnglish}" (${q.score}점)`).join(', ')}`,
      `- 연습이 필요한 문장: ${quizWeak.map((q) => `"${q.targetEnglish}" (학생 발화: "${q.spokenEnglish || '미응답'}", ${q.score}점)`).join(', ')}`,
    );
  }

  const sampleSummary = sampleParts.join('\n');

  const prompt = `당신은 초·중등 영어 회화 전문 강사입니다. 아래 학생의 오늘 일일미션(1단계 쉐도잉 · 2단계 단어 퍼즐 · 3단계 10문제 묻고 답하기 테스트) 데이터를 종합 분석해 학부모님께 보내드릴 따뜻하고 전문적인 리포트를 작성해 주세요.

- 학생 이름: ${studentName}
- 1단계 쉐도잉 점수: 발음 ${overallAccuracy}점, 유창성 ${overallFluency}점, 엑센트 ${overallAccent}점, 자신감 ${overallConfidence}점${puzzleAcc !== undefined ? `\n- 2단계 단어 퍼즐 정답률: ${puzzleAcc}%` : ''}${quiz ? `\n- 3단계 10문제 스피킹 테스트: ${quiz.passedCount}/${quiz.totalQuestions}문항 통과 (종합 ${quiz.overallScore}점)` : ''}

${sampleSummary}

반드시 아래 4개 항목 형식으로 간결하고 읽기 쉽게 한국어로 작성해 주세요 (마크다운 별표 ** 없이 깔끔한 텍스트로):

🌟 잘하고 있는 문장 & 강점
(쉐도잉·퍼즐·10문제 테스트에서 실제로 잘 해낸 구체적인 영어 문장과 강점 영역을 콕 집어 칭찬 2문장)

🎯 조금 더 연습하면 좋은 문장
(원문과 학생 발화를 비교해 보완이 필요한 문장 1~2개를 영어 원문과 함께 짚어주고 집에서 연습하는 방법 안내)

💡 6대 영역 개선 팁
(단어·어순·엑센트·속도·발음·정확도 중 가장 보완하면 효과가 큰 포인트 1~2문장)

👏 오늘의 일일미션 총평
(오늘 3단계 일일미션을 끝까지 해낸 ${studentName} 학생을 향한 따뜻한 격려 1~2문장)`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.6,
          },
        }),
      },
    );
    if (!res.ok) {
      return buildStructuredFallback(
        studentName,
        overallAccuracy,
        overallFluency,
        analyses,
        overallAccent,
        overallConfidence,
        extras,
      );
    }
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (text) {
      return text.replace(/\*\*/g, '');
    }
  } catch {
    // fallback below
  }

  return buildStructuredFallback(
    studentName,
    overallAccuracy,
    overallFluency,
    analyses,
    overallAccent,
    overallConfidence,
    extras,
  );
}

function buildStructuredFallback(
  studentName: string,
  overallAccuracy: number,
  overallFluency: number,
  analyses: SentenceAnalysis[],
  overallAccent: number,
  overallConfidence: number,
  extras?: ComprehensiveAnalysisExtras,
): string {
  const quiz = extras?.speakingQuiz;
  const puzzleAcc = extras?.puzzleAccuracy;

  if (analyses.length === 0 && !quiz) {
    return generateAiShadowingComment(
      studentName,
      overallAccuracy,
      overallFluency,
      analyses,
      overallAccent,
      overallConfidence,
    );
  }
  const sorted = [...analyses].sort((a, b) => a.accuracy - b.accuracy);
  const weakest = sorted[0];
  const strongest = sorted[sorted.length - 1];
  const quizSorted = quiz ? [...quiz.items].sort((a, b) => a.score - b.score) : [];
  const quizWeak = quizSorted[0];
  const quizStrong = quizSorted[quizSorted.length - 1];

  const strongSentence = strongest?.english || quizStrong?.targetEnglish || '오늘의 핵심 문장';
  const weakSentence = quizWeak?.targetEnglish || weakest?.english || '오늘의 핵심 문장';

  return [
    `🌟 잘하고 있는 문장 & 강점`,
    `"${strongSentence}" 문장에서 핵심 단어와 리듬을 아주 또렷하게 살려 말했습니다.${puzzleAcc !== undefined ? ` 2단계 단어 퍼즐에서도 첫 시도 정답률 ${puzzleAcc}%를 기록했습니다.` : ''}`,
    ``,
    `🎯 조금 더 연습하면 좋은 문장`,
    `"${weakSentence}" 문장은 한국어 뜻을 떠올리며 2~3번 더 소리 내어 말해보면 어순과 정확도가 크게 올라갑니다.`,
    ``,
    `💡 6대 영역 개선 팁`,
    quiz
      ? `10문제 스피킹 테스트에서 단어 ${quiz.hexagon.vocabulary}점, 어순 ${quiz.hexagon.wordOrder}점, 속도 ${quiz.hexagon.speed}점, 발음 ${quiz.hexagon.pronunciation}점을 기록했습니다. 문장 끝까지 멈추지 않고 한 호흡으로 이어 말하면 유창성과 엑센트가 더욱 자연스러워집니다.`
      : `문장 끝 자음 소리와 강세가 들어가는 단어를 조금 더 분명하게 발음하면 전체적인 유창성(${overallFluency}점)과 엑센트(${overallAccent}점)가 한층 자연스러워집니다.`,
    ``,
    `👏 오늘의 일일미션 총평`,
    `${studentName} 학생이 오늘 일일미션을 끝까지 성실하게 완주했습니다.${quiz ? ` 특히 10문제 묻고 답하기 테스트에서 ${quiz.passedCount}/${quiz.totalQuestions}문항을 통과하며 종합 ${quiz.overallScore}점을 달성했습니다!` : ''} 매일 꾸준히 소리 내어 말하는 습관이 아주 훌륭합니다!`,
  ].join('\n');
}
