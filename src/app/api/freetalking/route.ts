import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { readDbAsync } from '@/lib/db';

type Difficulty = 'easy' | 'normal' | 'hard';

interface ConversationTurn {
  question: string;
  sampleAnswer: string;
  wordHints: string[];
}

interface HistoryMessage {
  sender: 'ai' | 'student';
  text: string;
}

const STOP_WORDS = new Set([
  'i', 'you', 'he', 'she', 'it', 'we', 'they', 'a', 'an', 'the',
  'is', 'am', 'are', 'was', 'were', 'to', 'of', 'in', 'on', 'at',
  'for', 'with', 'yes', 'no', 'oh', 'well', 'usually', 'very',
]);

const FALLBACK_CONVERSATIONS: ConversationTurn[] = [
  {
    question: 'Hey! How is your day going so far?',
    sampleAnswer: 'My day is going really well.',
    wordHints: ['day', 'going', 'well'],
  },
  {
    question: 'What do you usually do after school?',
    sampleAnswer: 'I usually play with my friends after school.',
    wordHints: ['play', 'friends', 'after school'],
  },
  {
    question: 'How do you usually get to school in the morning?',
    sampleAnswer: 'I usually walk to school in the morning.',
    wordHints: ['walk', 'school', 'morning'],
  },
  {
    question: 'What is your favorite food for dinner?',
    sampleAnswer: 'My favorite food for dinner is pizza.',
    wordHints: ['favorite', 'food', 'pizza'],
  },
  {
    question: 'Do you like listening to music or watching movies?',
    sampleAnswer: 'I like listening to music.',
    wordHints: ['like', 'listening', 'music'],
  },
];

function extractWordHints(sentence: string): string[] {
  const tokens = sentence
    .replace(/[^\w\s']/g, '')
    .split(/\s+/)
    .filter(Boolean);

  const meaningful = tokens.filter((w) => !STOP_WORDS.has(w.toLowerCase()));
  const source = meaningful.length >= 2 ? meaningful : tokens;

  const unique: string[] = [];
  for (const w of source) {
    if (!unique.some((u) => u.toLowerCase() === w.toLowerCase())) {
      unique.push(w);
    }
    if (unique.length >= 4) break;
  }
  return unique.length > 0 ? unique : tokens.slice(0, 3);
}

/**
 * Parses a shadowing sentence's grammatical structure and turns it into
 * a natural, everyday conversational question + matching sample answer.
 */
function sentenceToNaturalTurn(rawSentence: string, turnIndex: number): ConversationTurn {
  const clean = rawSentence.trim().replace(/\s+/g, ' ');
  const noEndPunct = clean.replace(/[.!?]+$/, '').trim();
  const lower = noEndPunct.toLowerCase();

  // 1. Already a Yes/No or Wh- question in the homework
  if (clean.endsWith('?')) {
    const doYouMatch = noEndPunct.match(/^do you (.+)$/i);
    if (doYouMatch) {
      const rest = doYouMatch[1];
      const sampleAnswer = `Yes, I ${rest}.`;
      return {
        question: turnIndex === 0 ? `Hey! ${clean}` : `By the way, ${clean.charAt(0).toLowerCase()}${clean.slice(1)}`,
        sampleAnswer,
        wordHints: extractWordHints(sampleAnswer),
      };
    }

    const doesMatch = noEndPunct.match(/^does (he|she|[A-Z][a-z]+) (.+)$/i);
    if (doesMatch) {
      const subj = doesMatch[1];
      const rest = doesMatch[2];
      const sampleAnswer = `Yes, ${subj.toLowerCase() === 'he' || subj.toLowerCase() === 'she' ? subj.toLowerCase() : subj} ${rest.replace(/^(\w+)/, (v) => (v.endsWith('s') ? v : `${v}s`))}.`;
      return {
        question: clean,
        sampleAnswer,
        wordHints: extractWordHints(sampleAnswer),
      };
    }

    const canYouMatch = noEndPunct.match(/^can you (.+)$/i);
    if (canYouMatch) {
      const sampleAnswer = `Yes, I can ${canYouMatch[1]}.`;
      return {
        question: clean,
        sampleAnswer,
        wordHints: extractWordHints(sampleAnswer),
      };
    }

    const areYouMatch = noEndPunct.match(/^are you (.+)$/i);
    if (areYouMatch) {
      const sampleAnswer = `Yes, I am ${areYouMatch[1]}.`;
      return {
        question: clean,
        sampleAnswer,
        wordHints: extractWordHints(sampleAnswer),
      };
    }

    return {
      question: clean,
      sampleAnswer: 'Yes, I do.',
      wordHints: extractWordHints(noEndPunct),
    };
  }

  // 2. Negative 3rd-person singular: "Liam doesn't walk to work" / "She does not like milk"
  const doesntMatch = noEndPunct.match(/^([A-Za-z]+)\s+(?:doesn't|does not)\s+(.+)$/i);
  if (doesntMatch) {
    const subj = doesntMatch[1];
    const rest = doesntMatch[2];
    const displaySubj = /^(he|she|it)$/i.test(subj) ? subj.toLowerCase() : subj;
    const question = `Does ${displaySubj} usually ${rest}?`;
    const sampleAnswer = `No, ${displaySubj} doesn't ${rest}.`;
    return {
      question,
      sampleAnswer,
      wordHints: extractWordHints(sampleAnswer),
    };
  }

  // 3. Negative 1st/plural: "I don't ..." / "They don't ..."
  const dontMatch = noEndPunct.match(/^(I|We|They)\s+(?:don't|do not)\s+(.+)$/i);
  if (dontMatch) {
    const subj = dontMatch[1].toLowerCase();
    const rest = dontMatch[2];
    const qSubj = subj === 'i' || subj === 'we' ? 'you' : 'they';
    const aSubj = subj === 'they' ? 'they' : 'I';
    const question = `Do ${qSubj} usually ${rest}?`;
    const sampleAnswer = `No, ${aSubj} don't ${rest}.`;
    return {
      question,
      sampleAnswer,
      wordHints: extractWordHints(sampleAnswer),
    };
  }

  // 4. "I like ..." / "I love ..." / "I want ..." / "I have ..."
  const iPreferenceMatch = noEndPunct.match(/^I\s+(like|love|want|need|have|enjoy)\s+(.+)$/i);
  if (iPreferenceMatch) {
    const verb = iPreferenceMatch[1].toLowerCase();
    const rest = iPreferenceMatch[2];
    const question =
      verb === 'like' || verb === 'love' || verb === 'enjoy'
        ? `What do you ${verb} doing in your free time?`
        : verb === 'have'
          ? `Do you have ${rest}?`
          : `What do you ${verb} today?`;
    const sampleAnswer = `${noEndPunct}.`;
    return {
      question: turnIndex === 0 ? `Hey! ${question}` : question,
      sampleAnswer,
      wordHints: extractWordHints(sampleAnswer),
    };
  }

  // 5. "It is (not) ..." / "It's (not) ..."
  const itBeMatch = noEndPunct.match(/^(?:It is|It's|It isn't)\s+(not\s+)?(.+)$/i);
  if (itBeMatch) {
    const isNeg = Boolean(itBeMatch[1]) || /^it isn't/i.test(noEndPunct);
    const rest = itBeMatch[2];
    const question = `Is it ${rest} outside right now?`;
    const sampleAnswer = isNeg
      ? `No, ${noEndPunct.charAt(0).toLowerCase()}${noEndPunct.slice(1)}.`
      : `Yes, ${noEndPunct.charAt(0).toLowerCase()}${noEndPunct.slice(1)}.`;
    return {
      question: turnIndex === 0 ? `Hey! ${question}` : question,
      sampleAnswer,
      wordHints: extractWordHints(sampleAnswer),
    };
  }

  // 5b. "I am ..." / "I'm ..." / "I'm not ..."
  const iAmMatch = noEndPunct.match(/^(?:I am|I'm)\s+(not\s+)?(.+)$/i);
  if (iAmMatch) {
    const isNeg = Boolean(iAmMatch[1]);
    const rest = iAmMatch[2];
    const question = !isNeg && (lower.includes('happy') || lower.includes('tired') || lower.includes('excited') || lower.includes('good'))
      ? 'How are you feeling right now?'
      : `Are you ${rest} right now?`;
    const sampleAnswer = isNeg ? `No, ${noEndPunct}.` : `${noEndPunct}.`;
    return {
      question: turnIndex === 0 ? `Hey! ${question}` : question,
      sampleAnswer,
      wordHints: extractWordHints(sampleAnswer),
    };
  }

  // 5c. "He's ..." / "She's ..." / "We're ..."
  const heSheBeMatch = noEndPunct.match(/^(He|She)(?:'s| is)\s+(not\s+)?(.+)$/i);
  if (heSheBeMatch) {
    const isHe = heSheBeMatch[1].toLowerCase() === 'he';
    const isNeg = Boolean(heSheBeMatch[2]);
    const rest = heSheBeMatch[3];
    const person = isHe ? 'your dad or best friend' : 'your mom or best friend';
    const question = `Is ${person} ${rest}?`;
    const sampleAnswer = `${isNeg ? 'No' : 'Yes'}, ${noEndPunct.charAt(0).toLowerCase()}${noEndPunct.slice(1)}.`;
    return {
      question: turnIndex === 0 ? `Hey! ${question}` : question,
      sampleAnswer,
      wordHints: extractWordHints(sampleAnswer),
    };
  }

  // 6. "I can ..."
  const iCanMatch = noEndPunct.match(/^I can\s+(.+)$/i);
  if (iCanMatch) {
    const rest = iCanMatch[1];
    const question = `Can you ${rest}?`;
    const sampleAnswer = `Yes, I can ${rest}.`;
    return {
      question,
      sampleAnswer,
      wordHints: extractWordHints(sampleAnswer),
    };
  }

  // 7. "I [verb] ..." (e.g., "I go to school", "I walk to school", "I play soccer")
  const iVerbMatch = noEndPunct.match(/^I\s+([a-z]+)\s+(.+)$/i);
  if (iVerbMatch) {
    const verb = iVerbMatch[1].toLowerCase();
    const rest = iVerbMatch[2];
    const isMotion = ['go', 'walk', 'run', 'ride', 'take', 'come'].includes(verb);
    const question = isMotion && rest.toLowerCase().includes('school')
      ? 'How do you usually get to school?'
      : isMotion
        ? `Do you usually ${verb} ${rest}?`
        : `Do you often ${verb} ${rest}?`;
    const sampleAnswer = `${noEndPunct}.`;
    return {
      question: turnIndex === 0 ? `Hey! ${question}` : question,
      sampleAnswer,
      wordHints: extractWordHints(sampleAnswer),
    };
  }

  // 8. 3rd-person singular statement: "She walks to school", "He plays soccer", "Liam goes home"
  const thirdPersonMatch = noEndPunct.match(/^([A-Za-z]+)\s+([a-z]+s)\s+(.+)$/);
  if (thirdPersonMatch && !/^(is|was|has|does)$/i.test(thirdPersonMatch[2])) {
    const subj = thirdPersonMatch[1];
    const verbS = thirdPersonMatch[2];
    const rest = thirdPersonMatch[3];
    const baseVerb = verbS.endsWith('ies')
      ? `${verbS.slice(0, -3)}y`
      : verbS.endsWith('oes') || verbS.endsWith('ches') || verbS.endsWith('shes')
        ? verbS.slice(0, -2)
        : verbS.slice(0, -1);
    const displaySubj = /^(he|she|it)$/i.test(subj) ? subj.toLowerCase() : subj;
    const question = `What about ${displaySubj === 'she' ? 'your friend' : displaySubj}? Does ${displaySubj} ${baseVerb} ${rest}?`;
    const sampleAnswer = `Yes, ${noEndPunct.charAt(0).toLowerCase()}${noEndPunct.slice(1)}.`;
    return {
      question,
      sampleAnswer,
      wordHints: extractWordHints(sampleAnswer),
    };
  }

  // 9. Plural statement: "They walk to you", "We study English"
  const pluralMatch = noEndPunct.match(/^(We|They)\s+([a-z]+)\s+(.+)$/i);
  if (pluralMatch) {
    const subj = pluralMatch[1].toLowerCase();
    const verb = pluralMatch[2];
    const rest = pluralMatch[3];
    const qSubj = subj === 'we' ? 'you guys' : 'they';
    const question = `Do ${qSubj} usually ${verb} ${rest}?`;
    const sampleAnswer = `Yes, ${subj} ${verb} ${rest}.`;
    return {
      question,
      sampleAnswer,
      wordHints: extractWordHints(sampleAnswer),
    };
  }

  // 10. General fallback for any other sentence structure
  const question =
    turnIndex === 0
      ? `Hey! Tell me about your day. What do you usually do?`
      : `That's cool! What else happens in your daily routine?`;
  return {
    question,
    sampleAnswer: `${noEndPunct}.`,
    wordHints: extractWordHints(noEndPunct),
  };
}

function buildNaturalReaction(userMsg: string, turnIndex: number): string {
  const lower = userMsg.toLowerCase().trim();
  if (!lower) return '';

  if (/^(no|nope|not really|i don't|she doesn't|he doesn't|they don't)/.test(lower)) {
    const negReactions = ['Oh, I see!', 'Aha, got it!', 'Really? Okay!'];
    return negReactions[turnIndex % negReactions.length];
  }
  if (/^(yes|yeah|yep|sure|of course)/.test(lower)) {
    const posReactions = ['Oh, nice!', 'That sounds great!', 'Cool!'];
    return posReactions[turnIndex % posReactions.length];
  }

  const reactions = [
    'Oh, really?',
    'That sounds nice!',
    'I see!',
    'Cool!',
    'Nice!',
  ];
  return reactions[turnIndex % reactions.length];
}

function formatHint(difficulty: Difficulty, turn: ConversationTurn): string | null {
  if (difficulty === 'hard') return null;
  if (difficulty === 'easy') return turn.sampleAnswer;
  return turn.wordHints.join(' · ');
}

/**
 * Selects a balanced pool of up to maxCount sentences covering BOTH recent
 * and older accumulated homework so previous lessons are actively reviewed.
 */
function selectAccumulatedReviewPool(sentences: string[], maxCount = 45): string[] {
  if (sentences.length <= maxCount) return sentences;
  const recentCount = Math.ceil(maxCount * 0.5);
  const olderCount = maxCount - recentCount;
  const recent = sentences.slice(0, recentCount);
  const olderPool = sentences.slice(recentCount);
  const step = Math.max(1, Math.floor(olderPool.length / olderCount));
  const older: string[] = [];
  for (let i = 0; i < olderPool.length && older.length < olderCount; i += step) {
    older.push(olderPool[i]);
  }
  return [...recent, ...older];
}

/**
 * Gemini-powered natural conversation that reviews accumulated homework patterns
 * with proactive, clear questions and strict difficulty level control.
 */
async function tryGeminiConversation(
  sentences: string[],
  difficulty: Difficulty,
  history: HistoryMessage[],
  userMsg: string | null,
  turnIndex: number,
): Promise<ConversationTurn | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || sentences.length === 0) return null;

  const reviewPool = selectAccumulatedReviewPool(sentences, 45);
  const focusSentence = reviewPool[turnIndex % reviewPool.length];

  const levelInstruction =
    difficulty === 'easy'
      ? `DIFFICULTY LEVEL: BEGINNER (초급)
- STRICTLY stay within the vocabulary and grammar level of the accumulated homework sentences above. Do NOT use harder grammar, idioms, or unfamiliar words beyond the homework level.
- Ask ONE very clear, short, easy-to-answer question (such as a clear Yes/No or A-or-B choice question) so the student immediately knows how to answer.
- Use the exact same sentence pattern as the homework and swap only 1 simple, familiar word (e.g., school/park/home, I/she/he/my friend, morning/after school) to create a natural daily situation.
- "sampleAnswer" MUST be a short, simple 1-sentence answer matching the homework pattern.`
      : difficulty === 'normal'
        ? `DIFFICULTY LEVEL: INTERMEDIATE (중급)
- STRICTLY stay within the grammar level of the accumulated homework sentences above. Do NOT jump above the homework's grammar structures or use advanced vocabulary.
- Proactively lead with a clear, natural daily-life question that uses the SAME sentence patterns from the accumulated homework while naturally swapping words (subject, place, food, activity, time) to create varied everyday situations.
- "sampleAnswer" MUST be a natural 1-sentence reply using that homework pattern.`
        : `DIFFICULTY LEVEL: ADVANCED (고급)
- Use the accumulated homework patterns as a natural foundation for a lively, realistic everyday conversation.
- Proactively ask a clear, engaging follow-up question that encourages the student to answer in full sentences.`;

  const systemPrompt = `You are a warm, friendly native English speaker having a natural everyday conversation with a student to review their accumulated shadowing homework.

Accumulated shadowing homework sentences (includes BOTH today's and past homework):
${reviewPool.map((s, i) => `${i + 1}. ${s}`).join('\n')}

Suggested pattern to weave naturally into this turn (rotate across different accumulated patterns, not just one):
"${focusSentence}"

${levelInstruction}

Core Rules:
- NEVER call the student by name.
- NEVER explain grammar, NEVER say "Let's practice", "Let's remix your homework", "Good try", or "Can you say...".
- Your "question" MUST end with a real question mark (?) directed at the student. NEVER output a plain statement without asking a question.
- NEVER ask about fictional textbook character names (Liam, Maria, Tom, Jane) or vague pronouns without context ("Do I know you?", "Does she know me?"). Always use real, engaging topics Korean students love and relate to: Marvel movies, Disney/anime, K-POP, games (Minecraft, Roblox), YouTube, school classes (today's class, English/math class), favorite foods, best friends, mom/dad, pets, weekends, weather.
- ALWAYS lead proactively with a CLEAR, natural, fun student-centered question that directly lets the student answer using the learned verb/pattern:
  - e.g., if homework has "understand": "Do you understand today's class?" -> "Yes, I understand today's class."
  - e.g., if homework has "know": "Do you know the Marvel movie series?" -> "Yes, I know the Marvel movie series."
  - e.g., if homework has "It is not cold": "Is it cold outside right now?" -> "No, it is not cold."
- Keep your response concise (1 short natural reaction + 1 clear question) and 100% natural native English.
- Do NOT repeat a question already asked in the conversation history.
- Return ONLY valid JSON with keys:
  - "question": your natural reaction (if replying) + 1 clear conversational question in English (MUST end with ?)
  - "sampleAnswer": 1 natural, complete English sentence the student can reply with (following the homework pattern)
  - "wordHints": array of 2 to 4 key English words from sampleAnswer`;

  const conversationContext = history
    .slice(-10)
    .map((m) => `${m.sender === 'ai' ? 'Speaker' : 'Student'}: ${m.text}`)
    .join('\n');

  const prompt = userMsg
    ? `${systemPrompt}\n\nConversation so far:\n${conversationContext}\nStudent: ${userMsg}\n\nReact naturally in a few words, then proactively ask the next clear question using a pattern from the accumulated homework (swapping words naturally for a new everyday situation).`
    : `${systemPrompt}\n\nStart the conversation naturally with a friendly greeting and ONE clear, easy-to-answer everyday question based on the accumulated homework patterns.`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: difficulty === 'hard' ? 0.75 : 0.55,
            responseMimeType: 'application/json',
          },
        }),
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    const cleaned = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as Partial<ConversationTurn>;
    if (typeof parsed.question === 'string' && typeof parsed.sampleAnswer === 'string') {
      const wordHints = Array.isArray(parsed.wordHints)
        ? parsed.wordHints.filter((w): w is string => typeof w === 'string').slice(0, 4)
        : extractWordHints(parsed.sampleAnswer);
      return {
        question: parsed.question.trim(),
        sampleAnswer: parsed.sampleAnswer.trim(),
        wordHints,
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function getStudentHomeworkSentences(studentId: string): Promise<string[]> {
  const db = await readDbAsync();
  const assignments = db.assignments
    .filter((a) => a.studentId === studentId)
    .sort((a, b) => b.date.localeCompare(a.date));

  const learned = assignments
    .flatMap((a) => a.sentences)
    .map((s) => s.english.trim())
    .filter(Boolean);
  return Array.from(new Set(learned));
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== 'student') {
    return NextResponse.json({ error: '학생 계정으로 로그인해 주세요.' }, { status: 401 });
  }

  const difficulty = (req.nextUrl.searchParams.get('difficulty') || 'easy') as Difficulty;
  const uniqueEnglish = await getStudentHomeworkSentences(user.id);

  const geminiTurn = await tryGeminiConversation(uniqueEnglish, difficulty, [], null, 0);
  const firstTurn =
    geminiTurn ||
    (uniqueEnglish.length > 0
      ? sentenceToNaturalTurn(uniqueEnglish[0], 0)
      : FALLBACK_CONVERSATIONS[0]);

  return NextResponse.json({
    learnedCount: uniqueEnglish.length,
    aiMessage: firstTurn.question,
    hint: formatHint(difficulty, firstTurn),
    wordHints: difficulty === 'normal' ? firstTurn.wordHints : undefined,
    turnIndex: 0,
  });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== 'student') {
    return NextResponse.json({ error: '학생 계정으로 로그인해 주세요.' }, { status: 401 });
  }

  const body = (await req.json()) as {
    message?: string;
    difficulty?: Difficulty;
    turnIndex?: number;
    history?: HistoryMessage[];
  };

  const userMsg = (body.message || '').trim();
  const difficulty: Difficulty = body.difficulty || 'easy';
  const nextTurnIndex = (body.turnIndex ?? 0) + 1;
  const history = Array.isArray(body.history) ? body.history : [];

  const uniqueEnglish = await getStudentHomeworkSentences(user.id);

  const geminiTurn = await tryGeminiConversation(
    uniqueEnglish,
    difficulty,
    history,
    userMsg,
    nextTurnIndex,
  );
  if (geminiTurn) {
    return NextResponse.json({
      aiMessage: geminiTurn.question,
      hint: formatHint(difficulty, geminiTurn),
      wordHints: difficulty === 'normal' ? geminiTurn.wordHints : undefined,
      turnIndex: nextTurnIndex,
    });
  }

  const nextTurn =
    uniqueEnglish.length > 0
      ? sentenceToNaturalTurn(
          uniqueEnglish[nextTurnIndex % uniqueEnglish.length],
          nextTurnIndex,
        )
      : FALLBACK_CONVERSATIONS[nextTurnIndex % FALLBACK_CONVERSATIONS.length];

  const reaction = buildNaturalReaction(userMsg, nextTurnIndex);
  const aiMessage = reaction ? `${reaction} ${nextTurn.question}` : nextTurn.question;

  return NextResponse.json({
    aiMessage,
    hint: formatHint(difficulty, nextTurn),
    wordHints: difficulty === 'normal' ? nextTurn.wordHints : undefined,
    turnIndex: nextTurnIndex,
  });
}
