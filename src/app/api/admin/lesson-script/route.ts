import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { readDbAsync, translateEnToKo } from '@/lib/db';
import { getLessonNeighbors } from '@/lib/curriculum';

export interface WordSwapItem {
  teacherCue: string;
  targetEnglish: string;
  korean: string;
}

export interface LessonScriptResponse {
  lessonId: string;
  book: number;
  chapterTitle: string;
  pattern: string;
  review5Min: {
    koreanPrompt: string;
    englishAnswer: string;
  }[];
  main15Min: {
    unitLabel: string;
    teachingTip: string;
    teacherLead: string;
    bookSentences: {
      english: string;
      korean: string;
      wordSwaps: WordSwapItem[];
    }[];
  }[];
  personal5Min: {
    teacherQuestion: string;
    koreanGuide: string;
    sampleReply: string;
  }[];
  homeworkSentences: {
    english: string;
    korean: string;
  }[];
}

interface RawGeminiScript {
  review5Min: { koreanPrompt: string; englishAnswer: string }[];
  unitScripts: {
    unitNum: number;
    teachingTip: string;
    teacherLead: string;
    items: {
      english: string;
      korean: string;
      wordSwaps: WordSwapItem[];
    }[];
  }[];
  personal5Min: { teacherQuestion: string; koreanGuide: string; sampleReply: string }[];
}

function buildFallbackSwaps(english: string): WordSwapItem[] {
  const clean = english.trim();
  const swaps: WordSwapItem[] = [];

  if (/\bI\b/.test(clean)) {
    swaps.push({
      teacherCue: "'나(I)' 대신 '우리(We)'로 바꿔볼까?",
      targetEnglish: clean.replace(/\bI\b/, 'We'),
      korean: '우리로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'나(I)' 대신 '그들(They)'로 바꿔볼까?",
      targetEnglish: clean.replace(/\bI\b/, 'They'),
      korean: '그들로 바꿔 말하기',
    });
  } else if (/\bShe\b/.test(clean)) {
    swaps.push({
      teacherCue: "'그녀(She)' 대신 '그(He)'로 바꿔볼까?",
      targetEnglish: clean.replace(/\bShe\b/, 'He'),
      korean: '그로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'그녀(She)' 대신 '내 친구(My friend)'로 바꿔볼까?",
      targetEnglish: clean.replace(/\bShe\b/, 'My friend'),
      korean: '내 친구로 바꿔 말하기',
    });
  } else if (/\bHe\b/.test(clean)) {
    swaps.push({
      teacherCue: "'그(He)' 대신 '그녀(She)'로 바꿔볼까?",
      targetEnglish: clean.replace(/\bHe\b/, 'She'),
      korean: '그녀로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'그(He)' 대신 '내 친구(My friend)'로 바꿔볼까?",
      targetEnglish: clean.replace(/\bHe\b/, 'My friend'),
      korean: '내 친구로 바꿔 말하기',
    });
  } else if (/\bYou\b/.test(clean)) {
    swaps.push({
      teacherCue: "'너(You)' 대신 '우리(We)'로 바꿔볼까?",
      targetEnglish: clean.replace(/\bYou\b/, 'We'),
      korean: '우리로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'너(You)' 대신 '그들(They)'로 바꿔볼까?",
      targetEnglish: clean.replace(/\bYou\b/, 'They'),
      korean: '그들로 바꿔 말하기',
    });
  } else {
    const noDot = clean.replace(/[.!?]+$/, '');
    const punct = clean.endsWith('?') ? '?' : '.';
    swaps.push({
      teacherCue: "끝에 '오늘(today)'을 붙여서 말해볼까?",
      targetEnglish: `${noDot} today${punct}`,
      korean: '오늘을 붙여 말하기',
    });
    swaps.push({
      teacherCue: "끝에 '매일(every day)'을 붙여서 말해볼까?",
      targetEnglish: `${noDot} every day${punct}`,
      korean: '매일을 붙여 말하기',
    });
  }

  return swaps.slice(0, 2);
}

async function generateWithGemini(
  book: number,
  chapterTitle: string,
  pattern: string,
  units: { unitNum: number; pattern: string; sentences: string[] }[],
  prevSentences: string[],
): Promise<RawGeminiScript | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const unitBreakdown = units
    .map(
      (u) =>
        `Unit ${u.unitNum} (${u.pattern}) — ${u.sentences.length}문장:\n` +
        u.sentences.map((s, i) => `  ${i + 1}. ${s}`).join('\n'),
    )
    .join('\n\n');

  const prompt = `당신은 초·중등 영어 회화 학원의 25분 패턴 말하기 수업 커리큘럼 디자이너입니다.
문법 용어를 설명하지 않고, **선생님이 스크립트를 그대로 읽어주고 아이와 주고받으며 말하기 패턴을 입에 붙이는 25분 회화 수업**을 구성해 주세요.

[오늘 진도 — 15분 핵심 패턴 회화]
교재: ${book}권 / ${chapterTitle} / ${pattern}
${unitBreakdown}

[지난 시간 복습용 문장 — 총 ${prevSentences.length}문장 전체]
${prevSentences.length > 0 ? prevSentences.map((s, i) => `${i + 1}. ${s}`).join('\n') : '(첫 수업이므로 오늘 교재의 기초 문장 5개로 워밍업)'}

반드시 아래 JSON 형식으로만 응답하세요:
{
  "review5Min": [
    { "koreanPrompt": "선생님이 한글로 불러줄 문장", "englishAnswer": "학생이 말해야 할 영어 정답" }
  ],
  "unitScripts": [
    {
      "unitNum": 1,
      "teachingTip": "초보 선생님이 아이에게 이 패턴을 10초 만에 쉽게 설명해 줄 수 있는 팁 (어려운 문법 용어 금지! 초등학생도 바로 이해하는 쉬운 비유·말투로 1~2문장 작성)",
      "teacherLead": "선생님이 아이에게 친근하게 읽어주는 도입 멘트",
      "items": [
        {
          "english": "교재 문장 원문 그대로",
          "korean": "교재 문장 한글 뜻",
          "wordSwaps": [
            { "teacherCue": "쉬운 단어 1개만 바꿔서 던져주는 짧은 멘트 (예: '학교' 대신 '직장(work)'으로 바꿔볼까?)", "targetEnglish": "바뀐 영어 문장 1", "korean": "바뀐 문장 1 한글 뜻" },
            { "teacherCue": "또 다른 쉬운 단어로 바꾸는 짧은 멘트 (예: '나' 대신 '우리(We)'로 바꿔볼까?)", "targetEnglish": "바뀐 영어 문장 2", "korean": "바뀐 문장 2 한글 뜻" }
          ]
        }
      ]
    }
  ],
  "personal5Min": [
    {
      "teacherQuestion": "오늘 배운 패턴으로 아이 본인의 진짜 이야기를 대답할 수 있게 선생님이 묻는 영어 질문",
      "koreanGuide": "선생님이 필요시 덧붙일 한글 안내/질문 뜻",
      "sampleReply": "아이가 대답할 수 있는 자연스러운 영어 예시"
    }
  ]
}

세부 규칙 (반드시 준수):
- review5Min: 지난 시간 복습용 문장 **전체(${prevSentences.length > 0 ? prevSentences.length : 5}개)를 하나도 빠짐없이 모두** 포함
- unitScripts: 위 ${units.length}개 유닛을 모두 포함하고, 각 유닛의 items에는 해당 유닛의 **모든 교재 문장**을 순서대로 빠짐없이 포함
- **각 교재 문장(item)마다 wordSwaps를 반드시 정확히 2개씩** 작성 (문장 구조는 그대로 두고 초·중등 수준의 쉬운 단어만 바꿔서 자연스럽게 연습할 수 있는 문장 2개)
- personal5Min: **15개** (오늘 배운 여러 패턴을 골고루 활용해 학생 본인 일상·가족·친구·학교 이야기를 묻는 질문 15개)`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.55,
            responseMimeType: 'application/json',
          },
        }),
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    const parsed = JSON.parse(text) as Partial<RawGeminiScript>;
    if (
      Array.isArray(parsed.review5Min) &&
      Array.isArray(parsed.unitScripts) &&
      Array.isArray(parsed.personal5Min)
    ) {
      return parsed as RawGeminiScript;
    }
    return null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || (user.role !== 'admin' && user.role !== 'academy')) {
    return NextResponse.json({ error: '관리자 권한이 필요합니다.' }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    studentId?: string;
    lessonId?: string;
  } | null;

  if (!body?.lessonId) {
    return NextResponse.json({ error: 'lessonId가 필요합니다.' }, { status: 400 });
  }

  const { current, prev } = getLessonNeighbors(body.lessonId);
  const units =
    current.units && current.units.length > 0
      ? current.units
      : [{ unitNum: current.unitNum, pattern: current.pattern, sentences: current.sentences }];

  let prevSentences = prev ? prev.sentences : [];
  if (prevSentences.length === 0 && body.studentId) {
    const db = await readDbAsync();
    const latestHw = db.assignments
      .filter((a) => a.studentId === body.studentId && a.sentences.length > 0)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    if (latestHw) {
      prevSentences = latestHw.sentences.map((s) => s.english);
    }
  }

  const aiResult = await generateWithGemini(
    current.book,
    current.chapterTitle,
    current.pattern,
    units,
    prevSentences,
  );

  // Guarantee 100% of textbook sentences AND exactly 2 wordSwaps per textbook sentence
  const main15Min: LessonScriptResponse['main15Min'] = [];
  const homeworkSentences: { english: string; korean: string }[] = [];

  for (let uIdx = 0; uIdx < units.length; uIdx++) {
    const u = units[uIdx];
    const aiUnit =
      aiResult?.unitScripts.find((x) => x.unitNum === u.unitNum) || aiResult?.unitScripts[uIdx];

    const bookSentences: LessonScriptResponse['main15Min'][number]['bookSentences'] = [];
    for (let sIdx = 0; sIdx < u.sentences.length; sIdx++) {
      const eng = u.sentences[sIdx];
      const aiItem =
        aiUnit?.items?.find(
          (it) => it.english?.trim().toLowerCase() === eng.trim().toLowerCase(),
        ) || aiUnit?.items?.[sIdx];

      let ko = aiItem?.korean?.trim() || '';
      if (!ko) {
        ko = await translateEnToKo(eng);
      }

      const validSwaps: WordSwapItem[] = (aiItem?.wordSwaps || [])
        .filter((sw) => sw && sw.targetEnglish && sw.targetEnglish.trim())
        .map((sw) => ({
          teacherCue: sw.teacherCue || '쉬운 단어로 바꿔볼까?',
          targetEnglish: sw.targetEnglish.trim(),
          korean: (sw.korean || '').trim(),
        }))
        .slice(0, 2);

      // Guarantee every single sentence has 2 word-swap drills (never 0 or 1!)
      if (validSwaps.length < 2) {
        const fallbacks = buildFallbackSwaps(eng);
        for (const fb of fallbacks) {
          if (validSwaps.length >= 2) break;
          if (!validSwaps.some((v) => v.targetEnglish.toLowerCase() === fb.targetEnglish.toLowerCase())) {
            validSwaps.push(fb);
          }
        }
      }

      bookSentences.push({ english: eng, korean: ko, wordSwaps: validSwaps });
      homeworkSentences.push({ english: eng, korean: ko });
    }

    main15Min.push({
      unitLabel: `${u.unitNum}) ${u.pattern}`,
      teachingTip:
        aiUnit?.teachingTip?.trim() ||
        `어려운 문법 설명은 빼고, "${u.pattern}" 표현을 몸짓이나 일상 상황으로 먼저 보여준 뒤 리듬대로 따라 말하게 해주세요.`,
      teacherLead:
        aiUnit?.teacherLead ||
        `[${u.unitNum}) ${u.pattern}] 선생님 목소리를 듣고 리듬대로 따라 말해볼까?`,
      bookSentences,
    });
  }

  let review5Min: { koreanPrompt: string; englishAnswer: string }[];
  if (aiResult && aiResult.review5Min.length >= Math.min(prevSentences.length, 1)) {
    review5Min = aiResult.review5Min;
  } else {
    const reviewSource = prevSentences.length > 0 ? prevSentences : current.sentences.slice(0, 5);
    review5Min = await Promise.all(
      reviewSource.map(async (eng) => ({
        koreanPrompt: await translateEnToKo(eng),
        englishAnswer: eng,
      })),
    );
  }

  const personal5Min =
    aiResult && aiResult.personal5Min.length > 0
      ? aiResult.personal5Min
      : homeworkSentences.slice(0, 15).map((item) => ({
          teacherQuestion: `How about you? Can you say this about yourself?`,
          koreanGuide: `오늘 배운 "${item.korean}" 표현을 써서 네 이야기로 말해볼까?`,
          sampleReply: item.english,
        }));

  const response: LessonScriptResponse = {
    lessonId: current.id,
    book: current.book,
    chapterTitle: current.chapterTitle,
    pattern: current.pattern,
    review5Min,
    main15Min,
    personal5Min,
    homeworkSentences,
  };

  return NextResponse.json({ script: response });
}
