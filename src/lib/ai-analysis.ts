import { generateAiShadowingComment } from './db';
import type { SentenceAnalysis } from './types';

/**
 * Uses Gemini (gemini-3.5-flash-lite) to analyze the student's actual shadowing
 * results (target sentences vs spoken transcripts + scores) and produce a structured,
 * parent-friendly Korean report covering:
 * - 잘하고 있는 단어/문장 & 칭찬
 * - 조금 더 연습해야 하는 문장
 * - 구체적인 개선할 점
 */
export async function generateGeminiShadowingComment(
  studentName: string,
  overallAccuracy: number,
  overallFluency: number,
  analyses: SentenceAnalysis[],
  overallAccent = Math.round((overallAccuracy + overallFluency) / 2),
  overallConfidence = Math.min(98, Math.round(overallFluency + 2)),
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || analyses.length === 0) {
    return buildStructuredFallback(
      studentName,
      overallAccuracy,
      overallFluency,
      analyses,
      overallAccent,
      overallConfidence,
    );
  }

  const sortedByScore = [...analyses].sort(
    (a, b) => a.accuracy + a.fluency - (b.accuracy + b.fluency),
  );
  const weakestList = sortedByScore.slice(0, 4);
  const strongestList = [...sortedByScore].reverse().slice(0, 4);

  const sampleSummary = [
    '[잘한 문장 후보]',
    ...strongestList.map(
      (s, i) =>
        `${i + 1}. 원문: "${s.english}" | 학생 발화: "${s.spokenTranscript || '(녹음 완료)'}" | 발음 ${s.accuracy}%, 유창성 ${s.fluency}%`,
    ),
    '',
    '[보완이 필요한 문장 후보]',
    ...weakestList.map(
      (s, i) =>
        `${i + 1}. 원문: "${s.english}" | 학생 발화: "${s.spokenTranscript || '(녹음 완료)'}" | 발음 ${s.accuracy}%, 유창성 ${s.fluency}%`,
    ),
  ].join('\n');

  const prompt = `당신은 초·중등 영어 회화 전문 강사입니다. 아래 학생의 오늘 쉐도잉 숙제 데이터를 분석해 학부모님께 보내드릴 따뜻하고 전문적인 정밀 분석 리포트를 작성해 주세요.

- 학생 이름: ${studentName}
- 총 학습 문장 수: ${analyses.length}문장
- 종합 점수: 발음 ${overallAccuracy}점, 유창성 ${overallFluency}점, 엑센트 ${overallAccent}점, 자신감 ${overallConfidence}점

${sampleSummary}

반드시 아래 4개 항목 형식으로 간결하고 읽기 쉽게 한국어로 작성해 주세요 (마크다운 별표 ** 없이 깔끔한 텍스트로):

🌟 잘하고 있는 문장 & 단어
(실제로 잘 말한 구체적인 영어 문장과 핵심 단어를 콕 집어 칭찬 2문장)

🎯 조금 더 연습하면 좋은 문장
(원문과 학생 발화를 비교해 빠뜨린 단어나 정확도가 낮았던 문장 1~2개를 영어 원문과 함께 짚어주고 연습 방법 안내)

💡 개선할 점 & 학습 팁
(발음·끊어 읽기·강세 등 구체적으로 좋아질 포인트 1~2문장)

👏 총평 및 칭찬
(오늘 열심히 해낸 ${studentName} 학생을 향한 따뜻한 격려 1~2문장)`;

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
  );
}

function buildStructuredFallback(
  studentName: string,
  overallAccuracy: number,
  overallFluency: number,
  analyses: SentenceAnalysis[],
  overallAccent: number,
  overallConfidence: number,
): string {
  if (analyses.length === 0) {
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

  return [
    `🌟 잘하고 있는 문장 & 단어`,
    `"${strongest.english}" 문장에서 발음 ${strongest.accuracy}%, 유창성 ${strongest.fluency}%로 핵심 단어와 리듬을 아주 또렷하게 살려 말했습니다.`,
    ``,
    `🎯 조금 더 연습하면 좋은 문장`,
    `"${weakest.english}" 문장은 속도를 조금 늦춰 한 단어씩 또렷하게 2~3번 더 따라 말해보면 완성도가 크게 올라갑니다.`,
    ``,
    `💡 개선할 점 & 학습 팁`,
    `문장 끝 자음 소리와 강세가 들어가는 단어를 조금 더 분명하게 발음하면 전체적인 유창성(${overallFluency}점)과 엑센트(${overallAccent}점)가 한층 자연스러워집니다.`,
    ``,
    `👏 총평 및 칭찬`,
    `${studentName} 학생이 오늘 총 ${analyses.length}문장을 끝까지 자신감(${overallConfidence}점) 있게 완주했습니다. 매일 꾸준히 소리 내어 읽는 습관이 아주 훌륭합니다!`,
  ].join('\n');
}
