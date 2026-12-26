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

interface RawMainGemini {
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
}

interface RawPersonalGemini {
  personal5Min: {
    teacherQuestion: string;
    koreanGuide: string;
    sampleReply: string;
  }[];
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

/**
 * Smart grammar-aware fallback for real-life personal questions so we NEVER
 * show generic boilerplate like "How about you? Can you say this about yourself?".
 */
function buildSmartPersonalQuestion(
  english: string,
  korean: string,
): { teacherQuestion: string; koreanGuide: string; sampleReply: string } {
  const clean = english.trim().replace(/\s+/g, ' ');
  const noPunct = clean.replace(/[.!?]+$/, '').trim();

  // Already a question in textbook -> ask it directly as a real conversation question!
  if (clean.endsWith('?')) {
    const doYou = noPunct.match(/^do you (.+)$/i);
    if (doYou) {
      return {
        teacherQuestion: clean,
        koreanGuide: `${korean} (예/아니오로 자연스럽게 대답해 보게 하세요)`,
        sampleReply: `Yes, I ${doYou[1]}.`,
      };
    }
    const doesMatch = noPunct.match(/^does ([A-Za-z]+) (.+)$/i);
    if (doesMatch) {
      const subj = doesMatch[1];
      const disp = /^(he|she|it)$/i.test(subj) ? subj.toLowerCase() : subj;
      return {
        teacherQuestion: clean,
        koreanGuide: `${korean} (실제 친구나 가족 이야기로 대답해 보게 하세요)`,
        sampleReply: `No, ${disp} doesn't ${doesMatch[2]}.`,
      };
    }
    return {
      teacherQuestion: clean,
      koreanGuide: `${korean}`,
      sampleReply: 'Yes, I do.',
    };
  }

  // Negative 3rd person: "Liam doesn't know us." -> "Does Liam know us?"
  const doesnt = noPunct.match(/^([A-Za-z]+)\s+(?:doesn't|does not)\s+(.+)$/i);
  if (doesnt) {
    const subj = /^(he|she|it)$/i.test(doesnt[1]) ? doesnt[1].toLowerCase() : doesnt[1];
    return {
      teacherQuestion: `Does ${subj} ${doesnt[2]}?`,
      koreanGuide: `${subj}이(가) 정말 그럴까? 아니라고 대답해 보게 하세요.`,
      sampleReply: `No, ${noPunct.charAt(0).toLowerCase()}${noPunct.slice(1)}.`,
    };
  }

  // Negative 1st/plural: "I don't understand." -> "Do you understand?"
  const dont = noPunct.match(/^(I|We|They)\s+(?:don't|do not)\s+(.+)$/i);
  if (dont) {
    const qSubj = dont[1].toLowerCase() === 'they' ? 'they' : 'you';
    return {
      teacherQuestion: `Do ${qSubj} ${dont[2]}?`,
      koreanGuide: `질문을 듣고 "${korean}" 표현으로 대답해 보게 하세요.`,
      sampleReply: `No, ${noPunct}.`,
    };
  }

  // 1st person statement: "I go to Paris." -> "Do you go to Paris?"
  const iVerb = noPunct.match(/^I\s+([a-z]+)(?:\s+(.+))?$/i);
  if (iVerb) {
    const rest = iVerb[2] ? `${iVerb[1]} ${iVerb[2]}` : iVerb[1];
    return {
      teacherQuestion: `Do you ${rest}?`,
      koreanGuide: `학생 본인의 이야기로 "${korean}"처럼 대답해 보게 하세요.`,
      sampleReply: `Yes, ${noPunct}.`,
    };
  }

  // 3rd person singular: "Maria knows you." -> "Does Maria know you?"
  const thirdS = noPunct.match(/^([A-Za-z]+)\s+([a-z]+s)(?:\s+(.+))?$/);
  if (thirdS && !/^(is|was|has|does)$/i.test(thirdS[2])) {
    const subj = /^(he|she|it)$/i.test(thirdS[1]) ? thirdS[1].toLowerCase() : thirdS[1];
    const v = thirdS[2];
    const base = v.endsWith('ies')
      ? `${v.slice(0, -3)}y`
      : v.endsWith('oes') || v.endsWith('ches') || v.endsWith('shes')
        ? v.slice(0, -2)
        : v.slice(0, -1);
    const tail = thirdS[3] ? ` ${thirdS[3]}` : '';
    return {
      teacherQuestion: `Does ${subj} ${base}${tail}?`,
      koreanGuide: `질문을 듣고 "${korean}" 표현으로 대답해 보게 하세요.`,
      sampleReply: `Yes, ${noPunct}.`,
    };
  }

  // Plural statement: "They go to work." -> "Do they go to work?"
  const plural = noPunct.match(/^(We|They|You)\s+([a-z]+)(?:\s+(.+))?$/i);
  if (plural) {
    const qSubj = plural[1].toLowerCase() === 'they' ? 'they' : 'you';
    const tail = plural[3] ? ` ${plural[3]}` : '';
    return {
      teacherQuestion: `Do ${qSubj} ${plural[2]}${tail}?`,
      koreanGuide: `질문을 듣고 "${korean}" 표현으로 대답해 보게 하세요.`,
      sampleReply: `Yes, ${noPunct}.`,
    };
  }

  return {
    teacherQuestion: `Really? Do you say "${noPunct}" in daily life?`,
    koreanGuide: `"${korean}" 상황에 맞게 자연스럽게 대답해 보게 하세요.`,
    sampleReply: `${noPunct}.`,
  };
}

async function callGeminiJson<T>(apiKey: string, prompt: string): Promise<T | null> {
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
            maxOutputTokens: 8192,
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
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function generateMainAndReviewWithGemini(
  apiKey: string,
  book: number,
  chapterTitle: string,
  pattern: string,
  units: { unitNum: number; pattern: string; sentences: string[] }[],
  prevSentences: string[],
): Promise<RawMainGemini | null> {
  const unitBreakdown = units
    .map(
      (u) =>
        `Unit ${u.unitNum} (${u.pattern}) — ${u.sentences.length}문장:\n` +
        u.sentences.map((s, i) => `  ${i + 1}. ${s}`).join('\n'),
    )
    .join('\n\n');

  const prompt = `당신은 초·중등 영어 회화 학원의 25분 패턴 말하기 수업 커리큘럼 디자이너입니다.

[오늘 진도 — 본수업 18분]
교재: ${book}권 / ${chapterTitle} / ${pattern}
${unitBreakdown}

[지난 시간 복습용 문장 — 총 ${prevSentences.length}문장 전체]
${prevSentences.length > 0 ? prevSentences.map((s, i) => `${i + 1}. ${s}`).join('\n') : '(첫 수업이므로 오늘 교재 기초 문장 5개로 워밍업)'}

반드시 아래 JSON 형식으로만 응답하세요:
{
  "review5Min": [
    { "koreanPrompt": "선생님이 한글로 불러줄 문장", "englishAnswer": "학생이 말해야 할 영어 정답" }
  ],
  "unitScripts": [
    {
      "unitNum": 1,
      "teachingTip": "초보 선생님이 아이에게 이 패턴을 10초 만에 쉽게 설명해 줄 수 있는 팁 (어려운 문법 용어 금지! 초등학생도 바로 이해하는 쉬운 비유·말투로 1~2문장)",
      "teacherLead": "선생님이 아이에게 친근하게 읽어주는 도입 멘트",
      "items": [
        {
          "english": "교재 문장 원문 그대로",
          "korean": "교재 문장 한글 뜻",
          "wordSwaps": [
            { "teacherCue": "쉬운 단어 1개만 바꿔서 던져주는 짧은 멘트", "targetEnglish": "바뀐 영어 문장 1", "korean": "바뀐 문장 1 한글 뜻" },
            { "teacherCue": "또 다른 쉬운 단어로 바꾸는 짧은 멘트", "targetEnglish": "바뀐 영어 문장 2", "korean": "바뀐 문장 2 한글 뜻" }
          ]
        }
      ]
    }
  ]
}

규칙:
- review5Min: 지난 시간 복습용 문장 전체(${prevSentences.length > 0 ? prevSentences.length : 5}개)를 빠짐없이 모두 포함
- unitScripts: 위 ${units.length}개 유닛의 모든 교재 문장을 빠짐없이 포함하고, **각 교재 문장마다 wordSwaps를 정확히 2개씩** 작성`;

  const parsed = await callGeminiJson<Partial<RawMainGemini>>(apiKey, prompt);
  if (parsed && Array.isArray(parsed.review5Min) && Array.isArray(parsed.unitScripts)) {
    return parsed as RawMainGemini;
  }
  return null;
}

async function generatePersonalWithGemini(
  apiKey: string,
  book: number,
  chapterTitle: string,
  pattern: string,
  todaySentences: string[],
): Promise<RawPersonalGemini | null> {
  const prompt = `당신은 초·중등 영어 회화 학원의 원어민 스타일 선생님입니다.
오늘 수업에서 학생이 배운 패턴으로 **학생 본인의 진짜 일상·가족·친구·학교 이야기를 대답할 수 있도록** 선생님이 직접 묻는 실전회화 질문 15개를 만들어 주세요.

[오늘 배운 교재 문장 (${book}권 / ${chapterTitle} / ${pattern})]
${todaySentences.map((s, i) => `${i + 1}. ${s}`).join('\n')}

반드시 아래 JSON 형식으로만 응답하세요:
{
  "personal5Min": [
    {
      "teacherQuestion": "선생님이 영어로 묻는 구체적이고 자연스러운 일상 질문 (매번 다른 질문! 'How about you? Can you say this about yourself?' 같은 기계적 질문 절대 금지!)",
      "koreanGuide": "질문의 자연스러운 한글 뜻",
      "sampleReply": "학생이 오늘 배운 패턴을 써서 대답할 수 있는 자연스러운 영어 예시"
    }
  ]
}

규칙:
- 반드시 **정확히 15개**의 서로 다른 자연스러운 일상 영어 질문을 작성하세요.
- 모든 질문은 학생이 **오늘 배운 문장 패턴(동사·부정문·의문문 구조)**을 그대로 써서 자기 이야기로 답할 수 있는 구체적인 질문이어야 합니다.
- 예: 오늘 "She doesn't know me / I don't understand / I go to school"을 배웠다면
  - "Do you know your best friend's birthday?" → "Yes, I know my best friend's birthday."
  - "Does your English teacher know your favorite food?" → "No, she doesn't know my favorite food."
  - "Do you understand English movies without subtitles?" → "No, I don't understand."
  - "Where do you usually go on weekends?" → "I go to the park on weekends."`;

  const parsed = await callGeminiJson<Partial<RawPersonalGemini>>(apiKey, prompt);
  if (parsed && Array.isArray(parsed.personal5Min) && parsed.personal5Min.length > 0) {
    return parsed as RawPersonalGemini;
  }
  return null;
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

  const apiKey = process.env.GEMINI_API_KEY;
  const [mainAi, personalAi] = apiKey
    ? await Promise.all([
        generateMainAndReviewWithGemini(
          apiKey,
          current.book,
          current.chapterTitle,
          current.pattern,
          units,
          prevSentences,
        ),
        generatePersonalWithGemini(
          apiKey,
          current.book,
          current.chapterTitle,
          current.pattern,
          current.sentences,
        ),
      ])
    : [null, null];

  // Guarantee 100% of textbook sentences AND exactly 2 wordSwaps per textbook sentence
  const main15Min: LessonScriptResponse['main15Min'] = [];
  const homeworkSentences: { english: string; korean: string }[] = [];

  for (let uIdx = 0; uIdx < units.length; uIdx++) {
    const u = units[uIdx];
    const aiUnit =
      mainAi?.unitScripts.find((x) => x.unitNum === u.unitNum) || mainAi?.unitScripts[uIdx];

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

      if (validSwaps.length < 2) {
        const fallbacks = buildFallbackSwaps(eng);
        for (const fb of fallbacks) {
          if (validSwaps.length >= 2) break;
          if (
            !validSwaps.some(
              (v) => v.targetEnglish.toLowerCase() === fb.targetEnglish.toLowerCase(),
            )
          ) {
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
  if (mainAi && mainAi.review5Min.length >= Math.min(prevSentences.length, 1)) {
    review5Min = mainAi.review5Min;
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
    personalAi && personalAi.personal5Min.length > 0
      ? personalAi.personal5Min
      : homeworkSentences
          .slice(0, 15)
          .map((item) => buildSmartPersonalQuestion(item.english, item.korean));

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
