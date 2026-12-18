import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { readDb } from '@/lib/db';

type Difficulty = 'easy' | 'normal' | 'hard';

const EASY_STARTER_PATTERNS = [
  { question: 'Hi! How are you feeling today?', sampleAnswer: 'I am feeling happy today.' },
  { question: 'What do you like doing after school?', sampleAnswer: 'I like playing with my friends.' },
  { question: 'How do you usually go to school?', sampleAnswer: 'I usually walk to school.' },
  { question: 'What is your favorite food for lunch?', sampleAnswer: 'My favorite food is pizza.' },
];

const SUBJECT_SWAPS = ['I', 'My friend', 'We', 'She', 'He'];
const TIME_SWAPS = ['every morning', 'after school', 'on weekends', 'every day', 'today'];
const PLACE_SWAPS = ['school', 'the library', 'the park', 'home'];
const ACTIVITY_SWAPS = ['reading English books', 'listening to music', 'playing soccer', 'studying English'];

function extractKeywords(sentence: string): string[] {
  const words = sentence
    .replace(/[^\w\s']/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 1);
  if (words.length <= 3) return words;
  return [words[0], words[Math.floor(words.length / 2)], words[words.length - 1]];
}

function buildRecombinedVariation(
  studentName: string,
  baseSentence: string,
  turnIndex: number,
): { question: string; sampleAnswer: string } {
  const clean = baseSentence.replace(/\.+$/g, '').trim();
  const lower = clean.toLowerCase();

  const subj = SUBJECT_SWAPS[turnIndex % SUBJECT_SWAPS.length];
  const time = TIME_SWAPS[turnIndex % TIME_SWAPS.length];
  const place = PLACE_SWAPS[turnIndex % PLACE_SWAPS.length];
  const activity = ACTIVITY_SWAPS[turnIndex % ACTIVITY_SWAPS.length];

  // Recombine words/patterns from the homework sentence
  if (lower.includes('walk') || lower.includes('go') || lower.includes('bus') || lower.includes('school') || lower.includes('work')) {
    const verb = lower.includes('bus')
      ? subj === 'She' || subj === 'He' || subj === 'My friend'
        ? 'takes the bus to'
        : 'take the bus to'
      : subj === 'She' || subj === 'He' || subj === 'My friend'
        ? 'walks to'
        : 'walk to';
    const sampleAnswer = `${subj} ${verb} ${place} ${time}.`;
    const question =
      turnIndex === 0
        ? `Hi ${studentName}! Let's remix your homework! How about: Who ${verb.replace('takes', 'takes').replace('walks', 'walks')} ${place} ${time}?`
        : turnIndex % 2 === 0
          ? `Let's swap some words! Can you say "${subj}" goes to "${place}" "${time}"?`
          : `What about "${place}"? Do you or your friend go there ${time}?`;
    return { question, sampleAnswer };
  }

  if (lower.includes('like') || lower.includes('reading') || lower.includes('book') || lower.includes('play')) {
    const likeVerb = subj === 'She' || subj === 'He' || subj === 'My friend' ? 'likes' : 'like';
    const sampleAnswer = `${subj} ${likeVerb} ${activity} ${time}.`;
    const question =
      turnIndex === 0
        ? `Hi ${studentName}! Let's practice new sentences! What do you like doing ${time}?`
        : `Nice! Now try changing the words: Tell me about "${subj}" and "${activity}" ${time}!`;
    return { question, sampleAnswer };
  }

  if (lower.includes('practice') || lower.includes('english') || lower.includes('speak')) {
    const pracVerb = subj === 'She' || subj === 'He' || subj === 'My friend' ? 'practices' : 'practice';
    const sampleAnswer = `${subj} ${pracVerb} speaking English ${time}.`;
    const question = `Let's mix it up! When do you or your friend practice speaking English?`;
    return { question, sampleAnswer };
  }

  // General word-swapping remix for any sentence
  const words = clean.split(/\s+/);
  const rest = words.length > 2 ? words.slice(1).join(' ') : clean;
  const sampleAnswer = `${subj === 'I' ? 'I' : 'We'} ${rest} ${time}.`.replace(/\s+/g, ' ');
  const question =
    turnIndex === 0
      ? `Hello ${studentName}! Let's practice with your homework words. Can you make a sentence for "${time}"?`
      : `Great! Now let's swap the time to "${time}". How would you say it?`;
  return { question, sampleAnswer };
}

function buildHint(difficulty: Difficulty, sampleAnswer: string): string | null {
  if (difficulty === 'hard') return null;
  if (difficulty === 'easy') return sampleAnswer;
  return extractKeywords(sampleAnswer).join('  ·  ');
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== 'student') {
    return NextResponse.json({ error: '학생 계정으로 로그인해 주세요.' }, { status: 401 });
  }

  const difficulty = (req.nextUrl.searchParams.get('difficulty') || 'easy') as Difficulty;
  const db = readDb();
  const learned = db.assignments
    .filter((a) => a.studentId === user.id)
    .flatMap((a) => a.sentences)
    .map((s) => s.english);

  const uniqueEnglish = Array.from(new Set(learned));
  const firstItem =
    uniqueEnglish.length > 0
      ? buildRecombinedVariation(user.name, uniqueEnglish[0], 0)
      : EASY_STARTER_PATTERNS[0];

  return NextResponse.json({
    learnedCount: uniqueEnglish.length,
    aiMessage: firstItem.question,
    hint: buildHint(difficulty, firstItem.sampleAnswer),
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
  };

  const userMsg = (body.message || '').trim();
  const difficulty: Difficulty = body.difficulty || 'easy';
  const nextTurn = (body.turnIndex ?? 0) + 1;

  const db = readDb();
  const learned = db.assignments
    .filter((a) => a.studentId === user.id)
    .flatMap((a) => a.sentences)
    .map((s) => s.english);

  const uniqueEnglish = Array.from(new Set(learned));
  const nextItem =
    uniqueEnglish.length > 0
      ? buildRecombinedVariation(
          user.name,
          uniqueEnglish[nextTurn % uniqueEnglish.length],
          nextTurn,
        )
      : EASY_STARTER_PATTERNS[nextTurn % EASY_STARTER_PATTERNS.length];

  const wordCount = userMsg.split(/\s+/).filter(Boolean).length;
  const praise =
    wordCount >= 4
      ? `Awesome, ${user.name}!`
      : wordCount >= 1
        ? `Good try!`
        : `Let's keep going!`;

  return NextResponse.json({
    aiMessage: `${praise} ${nextItem.question}`,
    hint: buildHint(difficulty, nextItem.sampleAnswer),
    turnIndex: nextTurn,
  });
}
