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

function normalizeApostrophes(s: string): string {
  return s.replace(/[’‘`]/g, "'");
}

function isLazyTimeAppendSwap(original: string, swapped: string): boolean {
  const orig = normalizeApostrophes(original).trim().toLowerCase().replace(/[.!?]+$/, '');
  const sw = normalizeApostrophes(swapped).trim().toLowerCase().replace(/[.!?]+$/, '');
  if (!sw || sw === orig) return true;
  // Reject if swap simply appends today / every day / everyday to the original
  const bannedSuffixes = [' today', ' every day', ' everyday'];
  for (const suffix of bannedSuffixes) {
    if (!orig.endsWith(suffix) && sw.endsWith(suffix)) {
      const stripped = sw.slice(0, -suffix.length).trim();
      if (stripped === orig) return true;
    }
  }
  // Reject any swap that introduces today / everyday / every day when original didn't have it
  if (
    !/\b(today|everyday|every day)\b/i.test(orig) &&
    /\b(today|everyday|every day)\b/i.test(sw)
  ) {
    return true;
  }
  return false;
}

const VOCAB_SWAPS: [RegExp, [string, string, string], [string, string, string]][] = [
  [/\bcold\b/i, ['warm', '따뜻한', "'cold(추운)' 대신 'warm(따뜻한)'으로 바꿔볼까?"], ['hot', '더운', "'cold(추운)' 대신 'hot(더운)'으로 바꿔볼까?"]],
  [/\bhot\b/i, ['cold', '추운', "'hot(더운)' 대신 'cold(추운)'으로 바꿔볼까?"], ['warm', '따뜻한', "'hot(더운)' 대신 'warm(따뜻한)'으로 바꿔볼까?"]],
  [/\bwarm\b/i, ['cool', '시원한', "'warm(따뜻한)' 대신 'cool(시원한)'으로 바꿔볼까?"], ['cold', '추운', "'warm(따뜻한)' 대신 'cold(추운)'으로 바꿔볼까?"]],
  [/\bcool\b/i, ['warm', '따뜻한', "'cool(시원한)' 대신 'warm(따뜻한)'으로 바꿔볼까?"], ['cold', '추운', "'cool(시원한)' 대신 'cold(추운)'으로 바꿔볼까?"]],
  [/\bbig\b/i, ['small', '작은', "'big(큰)' 대신 'small(작은)'으로 바꿔볼까?"], ['tall', '키가 큰', "'big(큰)' 대신 'tall(키가 큰)'으로 바꿔볼까?"]],
  [/\bsmall\b/i, ['big', '큰', "'small(작은)' 대신 'big(큰)'으로 바꿔볼까?"], ['cute', '귀여운', "'small(작은)' 대신 'cute(귀여운)'으로 바꿔볼까?"]],
  [/\btall\b/i, ['short', '키가 작은', "'tall(키가 큰)' 대신 'short(키가 작은)'으로 바꿔볼까?"], ['strong', '힘이 센', "'tall(키가 큰)' 대신 'strong(힘이 센)'으로 바꿔볼까?"]],
  [/\bfast\b/i, ['slow', '느린', "'fast(빠른)' 대신 'slow(느린)'으로 바꿔볼까?"], ['quick', '재빠른', "'fast(빠른)' 대신 'quick(재빠른)'으로 바꿔볼까?"]],
  [/\bslow\b/i, ['fast', '빠른', "'slow(느린)' 대신 'fast(빠른)'으로 바꿔볼까?"], ['late', '늦은', "'slow(느린)' 대신 'late(늦은)'으로 바꿔볼까?"]],
  [/\bgood\b/i, ['nice', '좋은', "'good(좋은)' 대신 'nice(멋진)'로 바꿔볼까?"], ['great', '훌륭한', "'good(좋은)' 대신 'great(훌륭한)'으로 바꿔볼까?"]],
  [/\bbad\b/i, ['sad', '슬픈', "'bad(나쁜)' 대신 'sad(슬픈)'으로 바꿔볼까?"], ['hard', '어려운', "'bad(나쁜)' 대신 'hard(어려운)'으로 바꿔볼까?"]],
  [/\beasy\b/i, ['hard', '어려운', "'easy(쉬운)' 대신 'hard(어려운)'으로 바꿔볼까?"], ['fun', '재미있는', "'easy(쉬운)' 대신 'fun(재미있는)'으로 바꿔볼까?"]],
  [/\bhard\b/i, ['easy', '쉬운', "'hard(어려운)' 대신 'easy(쉬운)'으로 바꿔볼까?"], ['simple', '간단한', "'hard(어려운)' 대신 'simple(간단한)'으로 바꿔볼까?"]],
  [/\bnew\b/i, ['old', '오래된', "'new(새로운)' 대신 'old(오래된)'으로 바꿔볼까?"], ['nice', '멋진', "'new(새로운)' 대신 'nice(멋진)'으로 바꿔볼까?"]],
  [/\bold\b/i, ['new', '새로운', "'old(오래된)' 대신 'new(새로운)'으로 바꿔볼까?"], ['clean', '깨끗한', "'old(오래된)' 대신 'clean(깨끗한)'으로 바꿔볼까?"]],
  [/\bclean\b/i, ['dirty', '더러운', "'clean(깨끗한)' 대신 'dirty(더러운)'으로 바꿔볼까?"], ['bright', '밝은', "'clean(깨끗한)' 대신 'bright(밝은)'으로 바꿔볼까?"]],
  [/\bquiet\b/i, ['loud', '시끄러운', "'quiet(조용한)' 대신 'loud(시끄러운)'으로 바꿔볼까?"], ['calm', '차분한', "'quiet(조용한)' 대신 'calm(차분한)'으로 바꿔볼까?"]],
  [/\bkind\b/i, ['nice', '착한', "'kind(친절한)' 대신 'nice(착한)'으로 바꿔볼까?"], ['smart', '똑똑한', "'kind(친절한)' 대신 'smart(똑똑한)'으로 바꿔볼까?"]],
  [/\bfunny\b/i, ['kind', '친절한', "'funny(웃긴)' 대신 'kind(친절한)'으로 바꿔볼까?"], ['smart', '똑똑한', "'funny(웃긴)' 대신 'smart(똑똑한)'으로 바꿔볼까?"]],
  [/\bhungry\b/i, ['thirsty', '목마른', "'hungry' 대신 'thirsty(목마른)'로 바꿔볼까?"], ['full', '배부른', "'hungry' 대신 'full(배부른)'로 바꿔볼까?"]],
  [/\btired\b/i, ['sleepy', '졸린', "'tired' 대신 'sleepy(졸린)'로 바꿔볼까?"], ['busy', '바쁜', "'tired' 대신 'busy(바쁜)'로 바꿔볼까?"]],
  [/\bhappy\b/i, ['excited', '신난', "'happy' 대신 'excited(신난)'로 바꿔볼까?"], ['glad', '기쁜', "'happy' 대신 'glad(기쁜)'로 바꿔볼까?"]],
  [/\bready\b/i, ['done', '끝난', "'ready' 대신 'done(다 끝난)'으로 바꿔볼까?"], ['here', '여기 있는', "'ready' 대신 'here(여기 있는)'로 바꿔볼까?"]],
  [/\bsleepy\b/i, ['tired', '피곤한', "'sleepy' 대신 'tired(피곤한)'로 바꿔볼까?"], ['bored', '심심한', "'sleepy' 대신 'bored(심심한)'로 바꿔볼까?"]],
  [/\bbusy\b/i, ['free', '한가한', "'busy' 대신 'free(한가한)'로 바꿔볼까?"], ['tired', '피곤한', "'busy' 대신 'tired(피곤한)'로 바꿔볼까?"]],
  [/\bangry\b/i, ['upset', '속상한', "'angry' 대신 'upset(속상한)'로 바꿔볼까?"], ['sad', '슬픈', "'angry' 대신 'sad(슬픈)'로 바꿔볼까?"]],
  [/\bschool\b/i, ['work', '직장', "'school' 대신 'work(직장)'로 바꿔볼까?"], ['the library', '도서관', "'school' 대신 'the library(도서관)'로 바꿔볼까?"]],
  [/\bhome\b/i, ['school', '학교', "'home' 대신 'school(학교)'로 바꿔볼까?"], ['the park', '공원', "'home' 대신 'the park(공원)'로 바꿔볼까?"]],
  [/\bpark\b/i, ['library', '도서관', "'park' 대신 'library(도서관)'로 바꿔볼까?"], ['cafe', '카페', "'park' 대신 'cafe(카페)'로 바꿔볼까?"]],
  [/\bbrother\b/i, ['cousin', '사촌', "'brother' 대신 'cousin(사촌)'로 바꿔볼까?"], ['friend', '친구', "'brother' 대신 'friend(친구)'로 바꿔볼까?"]],
  [/\bteacher\b/i, ['coach', '코치', "'teacher' 대신 'coach(코치)'로 바꿔볼까?"], ['neighbor', '이웃', "'teacher' 대신 'neighbor(이웃)'로 바꿔볼까?"]],
  [/\bfriends\b/i, ['classmates', '반 친구들', "'friends' 대신 'classmates(반 친구들)'로 바꿔볼까?"], ['teammates', '팀원들', "'friends' 대신 'teammates(팀원들)'로 바꿔볼까?"]],
  [/\bwater\b/i, ['juice', '주스', "'water' 대신 'juice(주스)'로 바꿔볼까?"], ['milk', '우유', "'water' 대신 'milk(우유)'로 바꿔볼까?"]],
  [/\bcoffee\b/i, ['tea', '차', "'coffee' 대신 'tea(차)'로 바꿔볼까?"], ['juice', '주스', "'coffee' 대신 'juice(주스)'로 바꿔볼까?"]],
];

function buildFallbackSwaps(english: string): WordSwapItem[] {
  const clean = normalizeApostrophes(english).trim();
  const swaps: WordSwapItem[] = [];

  // 1) Try natural vocabulary substitution first (preserves grammar 100%)
  for (const [regex, opt1, opt2] of VOCAB_SWAPS) {
    if (regex.test(clean)) {
      swaps.push({
        teacherCue: opt1[2],
        targetEnglish: clean.replace(regex, opt1[0]),
        korean: `${opt1[1]}(으)로 바꿔 말하기`,
      });
      swaps.push({
        teacherCue: opt2[2],
        targetEnglish: clean.replace(regex, opt2[0]),
        korean: `${opt2[1]}(으)로 바꿔 말하기`,
      });
      return swaps.slice(0, 2);
    }
  }

  // 2) Grammar-safe contraction & pronoun swaps (NEVER produce broken contractions like We'm!)
  if (/^I'm not\b/i.test(clean)) {
    swaps.push({
      teacherCue: "'나(I'm)' 대신 '우리(We're)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^I'm not\b/i, "We're not"),
      korean: '우리는 ~가 아니라고 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'나(I'm)' 대신 '그들(They're)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^I'm not\b/i, "They're not"),
      korean: '그들은 ~가 아니라고 바꿔 말하기',
    });
  } else if (/^I'm\b/i.test(clean)) {
    swaps.push({
      teacherCue: "'나(I'm)' 대신 '우리(We're)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^I'm\b/i, "We're"),
      korean: '우리로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'나(I'm)' 대신 '그들(They're)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^I'm\b/i, "They're"),
      korean: '그들로 바꿔 말하기',
    });
  } else if (/^You're\b/i.test(clean)) {
    swaps.push({
      teacherCue: "'너(You're)' 대신 '우리(We're)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^You're\b/i, "We're"),
      korean: '우리로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'너(You're)' 대신 '그들(They're)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^You're\b/i, "They're"),
      korean: '그들로 바꿔 말하기',
    });
  } else if (/^He's\b/i.test(clean)) {
    swaps.push({
      teacherCue: "'그(He's)' 대신 '그녀(She's)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^He's\b/i, "She's"),
      korean: '그녀로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'그(He's)' 대신 '내 친구(My friend is)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^He's\b/i, 'My friend is'),
      korean: '내 친구로 바꿔 말하기',
    });
  } else if (/^She's\b/i.test(clean)) {
    swaps.push({
      teacherCue: "'그녀(She's)' 대신 '그(He's)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^She's\b/i, "He's"),
      korean: '그로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'그녀(She's)' 대신 '내 친구(My friend is)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^She's\b/i, 'My friend is'),
      korean: '내 친구로 바꿔 말하기',
    });
  } else if (/^We're\b/i.test(clean)) {
    swaps.push({
      teacherCue: "'우리(We're)' 대신 '그들(They're)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^We're\b/i, "They're"),
      korean: '그들로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'우리(We're)' 대신 '너희(You're)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^We're\b/i, "You're"),
      korean: '너희로 바꿔 말하기',
    });
  } else if (/^Are you\b/i.test(clean)) {
    swaps.push({
      teacherCue: "'너(you)' 대신 '그들(they)'로 물어볼까?",
      targetEnglish: clean.replace(/^Are you\b/i, 'Are they'),
      korean: '그들에게 묻는 말로 바꾸기',
    });
    swaps.push({
      teacherCue: "'너(Are you)' 대신 '네 친구(Is your friend)'로 물어볼까?",
      targetEnglish: clean.replace(/^Are you\b/i, 'Is your friend'),
      korean: '네 친구에 대해 묻기',
    });
  } else if (/^Do you\b/i.test(clean)) {
    swaps.push({
      teacherCue: "'너(you)' 대신 '그들(they)'로 물어볼까?",
      targetEnglish: clean.replace(/^Do you\b/i, 'Do they'),
      korean: '그들에 대해 묻기',
    });
    swaps.push({
      teacherCue: "'너(you)' 대신 '네 친구들(your friends)'로 물어볼까?",
      targetEnglish: clean.replace(/^Do you\b/i, 'Do your friends'),
      korean: '네 친구들에 대해 묻기',
    });
  } else if (/^I\s+(?!am\b|was\b)/i.test(clean)) {
    swaps.push({
      teacherCue: "'나(I)' 대신 '우리(We)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^I\b/, 'We'),
      korean: '우리로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'나(I)' 대신 '그들(They)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^I\b/, 'They'),
      korean: '그들로 바꿔 말하기',
    });
  } else if (/^She\s+/i.test(clean)) {
    swaps.push({
      teacherCue: "'그녀(She)' 대신 '그(He)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^She\b/, 'He'),
      korean: '그로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'그녀(She)' 대신 '내 친구(My friend)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^She\b/, 'My friend'),
      korean: '내 친구로 바꿔 말하기',
    });
  } else if (/^He\s+/i.test(clean)) {
    swaps.push({
      teacherCue: "'그(He)' 대신 '그녀(She)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^He\b/, 'She'),
      korean: '그녀로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'그(He)' 대신 '내 친구(My friend)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^He\b/, 'My friend'),
      korean: '내 친구로 바꿔 말하기',
    });
  } else if (/^You\s+(?!are\b|were\b)/i.test(clean)) {
    swaps.push({
      teacherCue: "'너(You)' 대신 '우리(We)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^You\b/, 'We'),
      korean: '우리로 바꿔 말하기',
    });
    swaps.push({
      teacherCue: "'너(You)' 대신 '그들(They)'로 바꿔볼까?",
      targetEnglish: clean.replace(/^You\b/, 'They'),
      korean: '그들로 바꿔 말하기',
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
  const clean = normalizeApostrophes(english).trim().replace(/\s+/g, ' ');
  const noPunct = clean.replace(/[.!?]+$/, '').trim();

  // Already a question in textbook -> ask it directly as a real conversation question!
  if (clean.endsWith('?')) {
    const areYou = noPunct.match(/^are you (.+)$/i);
    if (areYou) {
      return {
        teacherQuestion: clean,
        koreanGuide: `${korean} (본인 상태에 맞게 대답해 보게 하세요)`,
        sampleReply: `Yes, I'm ${areYou[1]}.`,
      };
    }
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
      const isPronoun = /^(he|she|it)$/i.test(subj);
      const askSubj = isPronoun ? (subj.toLowerCase() === 'he' ? 'your dad' : subj.toLowerCase() === 'she' ? 'your mom' : 'it') : 'your best friend';
      const replySubj = isPronoun ? subj.toLowerCase() : 'he';
      return {
        teacherQuestion: `Does ${askSubj} ${doesMatch[2]}?`,
        koreanGuide: `실제 가족이나 친구 이야기로 대답해 보게 하세요.`,
        sampleReply: `No, ${replySubj} doesn't ${doesMatch[2]}.`,
      };
    }
    return {
      teacherQuestion: clean,
      koreanGuide: `${korean}`,
      sampleReply: 'Yes, I do.',
    };
  }

  // "It is not ..." / "It's not ..." / "It isn't ..."
  const itNot = noPunct.match(/^(?:It is not|It's not|It isn't)\s+(.+)$/i);
  if (itNot) {
    return {
      teacherQuestion: `Is it ${itNot[1]} right now?`,
      koreanGuide: `지금 정말 그런지 물어보고 "${korean}" 패턴으로 대답하게 하세요.`,
      sampleReply: `No, ${noPunct.charAt(0).toLowerCase()}${noPunct.slice(1)}.`,
    };
  }

  // "It is ..." / "It's ..."
  const itIs = noPunct.match(/^(?:It is|It's)\s+(.+)$/i);
  if (itIs) {
    return {
      teacherQuestion: `Is it ${itIs[1]} today?`,
      koreanGuide: `주변 상황이나 날씨를 물어보고 "${korean}" 패턴으로 대답하게 하세요.`,
      sampleReply: `Yes, ${noPunct.charAt(0).toLowerCase()}${noPunct.slice(1)}.`,
    };
  }

  // "I'm not ..." / "I am not ..."
  const imNot = noPunct.match(/^(?:I'm not|I am not)\s+(.+)$/i);
  if (imNot) {
    return {
      teacherQuestion: `Are you ${imNot[1]} right now?`,
      koreanGuide: `학생의 지금 상태를 물어보고 "${korean}" 표현으로 대답하게 하세요.`,
      sampleReply: `No, ${noPunct}.`,
    };
  }

  // "I'm ..." / "I am ..."
  const imPos = noPunct.match(/^(?:I'm|I am)\s+(.+)$/i);
  if (imPos) {
    return {
      teacherQuestion: `Are you ${imPos[1]} right now?`,
      koreanGuide: `학생의 지금 기분·상태를 물어보고 "${korean}" 표현으로 대답하게 하세요.`,
      sampleReply: `Yes, ${noPunct}.`,
    };
  }

  // "He's ..." / "He is ..." / "She's ..." / "She is ..."
  const heSheIs = noPunct.match(/^(He|She)(?:'s| is)\s+(not\s+)?(.+)$/i);
  if (heSheIs) {
    const isHe = heSheIs[1].toLowerCase() === 'he';
    const isNeg = Boolean(heSheIs[2]);
    const rest = heSheIs[3];
    const person = isHe ? 'your dad or best friend' : 'your mom or best friend';
    return {
      teacherQuestion: `Is ${person} ${rest}?`,
      koreanGuide: `가족이나 친구 이야기를 물어보고 "${korean}" 패턴으로 대답하게 하세요.`,
      sampleReply: `${isNeg ? 'No' : 'Yes'}, ${noPunct.charAt(0).toLowerCase()}${noPunct.slice(1)}.`,
    };
  }

  // "We're ..." / "We are ..."
  const weAre = noPunct.match(/^(?:We're|We are)\s+(not\s+)?(.+)$/i);
  if (weAre) {
    const isNeg = Boolean(weAre[1]);
    return {
      teacherQuestion: `Are you and your friends ${weAre[2]}?`,
      koreanGuide: `친구들과의 이야기를 물어보고 "${korean}" 패턴으로 대답하게 하세요.`,
      sampleReply: `${isNeg ? 'No' : 'Yes'}, ${noPunct.charAt(0).toLowerCase()}${noPunct.slice(1)}.`,
    };
  }

  // "You're ..." / "You are ..."
  const youAre = noPunct.match(/^(?:You're|You are)\s+(.+)$/i);
  if (youAre) {
    return {
      teacherQuestion: `Who in your class is ${youAre[1]}?`,
      koreanGuide: `반 친구 중 누가 그런지 물어보고 "${korean}" 패턴으로 대답하게 하세요.`,
      sampleReply: `My best friend is ${youAre[1]}.`,
    };
  }

  // Negative 3rd person: "Liam doesn't know us." -> ask about student's real friend/family
  const doesnt = noPunct.match(/^([A-Za-z]+)\s+(?:doesn't|does not)\s+(.+)$/i);
  if (doesnt) {
    const subj = doesnt[1];
    const isPronoun = /^(he|she|it)$/i.test(subj);
    const askSubj = isPronoun
      ? subj.toLowerCase() === 'he'
        ? 'your dad'
        : subj.toLowerCase() === 'she'
          ? 'your mom'
          : 'it'
      : 'your best friend';
    const replySubj = isPronoun ? subj.toLowerCase() : 'he';
    return {
      teacherQuestion: `Does ${askSubj} ${doesnt[2]}?`,
      koreanGuide: `실제 가족이나 친구 이야기로 아니라고 대답해 보게 하세요.`,
      sampleReply: `No, ${replySubj} doesn't ${doesnt[2]}.`,
    };
  }

  // Negative 1st/plural: "I don't understand." -> "Do you understand?"
  const dont = noPunct.match(/^(I|We|They)\s+(?:don't|do not)\s+(.+)$/i);
  if (dont) {
    const qSubj = dont[1].toLowerCase() === 'they' ? 'your friends' : 'you';
    return {
      teacherQuestion: `Do ${qSubj} ${dont[2]}?`,
      koreanGuide: `질문을 듣고 "${korean}" 표현으로 대답해 보게 하세요.`,
      sampleReply: `No, ${noPunct}.`,
    };
  }

  // 1st person statement: "I go to school." -> "Do you go to school?"
  const iVerb = noPunct.match(/^I\s+([a-z]+)(?:\s+(.+))?$/i);
  if (iVerb) {
    const rest = iVerb[2] ? `${iVerb[1]} ${iVerb[2]}` : iVerb[1];
    return {
      teacherQuestion: `Do you ${rest}?`,
      koreanGuide: `학생 본인의 이야기로 "${korean}"처럼 대답해 보게 하세요.`,
      sampleReply: `Yes, ${noPunct}.`,
    };
  }

  // 3rd person singular: "Maria knows you." -> ask about student's friend
  const thirdS = noPunct.match(/^([A-Za-z]+)\s+([a-z]+s)(?:\s+(.+))?$/);
  if (thirdS && !/^(is|was|has|does)$/i.test(thirdS[2])) {
    const subj = thirdS[1];
    const isPronoun = /^(he|she|it)$/i.test(subj);
    const askSubj = isPronoun
      ? subj.toLowerCase() === 'he'
        ? 'your dad'
        : subj.toLowerCase() === 'she'
          ? 'your mom'
          : 'it'
      : 'your best friend';
    const v = thirdS[2];
    const base = v.endsWith('ies')
      ? `${v.slice(0, -3)}y`
      : v.endsWith('oes') || v.endsWith('ches') || v.endsWith('shes')
        ? v.slice(0, -2)
        : v.slice(0, -1);
    const tail = thirdS[3] ? ` ${thirdS[3]}` : '';
    const replySubj = isPronoun ? subj.toLowerCase() : 'my best friend';
    return {
      teacherQuestion: `Does ${askSubj} ${base}${tail}?`,
      koreanGuide: `실제 가족·친구 이야기로 "${korean}" 패턴을 써서 대답하게 하세요.`,
      sampleReply: `Yes, ${replySubj} ${v}${tail}.`,
    };
  }

  // Plural statement: "They go to work." -> "Do your parents go to work?"
  const plural = noPunct.match(/^(We|They|You)\s+([a-z]+)(?:\s+(.+))?$/i);
  if (plural) {
    const qSubj = plural[1].toLowerCase() === 'they' ? 'your friends' : 'you';
    const tail = plural[3] ? ` ${plural[3]}` : '';
    return {
      teacherQuestion: `Do ${qSubj} ${plural[2]}${tail}?`,
      koreanGuide: `질문을 듣고 "${korean}" 표현으로 대답해 보게 하세요.`,
      sampleReply: `Yes, ${noPunct.charAt(0).toLowerCase()}${noPunct.slice(1)}.`,
    };
  }

  return {
    teacherQuestion: `Tell me about your day! Can you use "${noPunct}"?`,
    koreanGuide: `"${korean}" 상황에 맞게 본인 이야기로 자연스럽게 말해 보게 하세요.`,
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
            temperature: 0.45,
            maxOutputTokens: 16384,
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
    return JSON.parse(cleaned) as T;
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
- unitScripts: 위 ${units.length}개 유닛의 모든 교재 문장을 빠짐없이 포함하고, **각 교재 문장마다 wordSwaps를 정확히 2개씩** 작성
- **[패턴 빈칸 단어 교체 방식 — 매우 중요!]**: 문장의 패턴 뼈대는 그대로 유지하면서, 그 안의 쉬운 핵심 단어(형용사·명사·장소·목적어·동사)만 다른 쉬운 단어로 1개씩 바꿔서 패턴을 입에 붙게 연습시키세요.
  - 좋은 예 1: "It is not cold." → "It is not warm." ('cold' 대신 'warm(따뜻한)'으로 바꿔볼까?) / "It is not hot." ('cold' 대신 'hot(더운)'으로 바꿔볼까?)
  - 좋은 예 2: "I go to school." → "I go to work." ('school' 대신 'work(직장)'로 바꿔볼까?) / "I go to the park." ('school' 대신 'the park(공원)'로 바꿔볼까?)
  - 좋은 예 3: "She likes apples." → "She likes bananas." / "She likes music."
  - 나쁜 예(절대 금지!): "It is not cold today.", "It is not cold every day." 처럼 문장 끝에 시간 부사(today, every day, everyday, now 등)만 덧붙이는 방식은 절대 금지!
- **[자연스러운 원어민 영어]**: 주어-동사 수일치·관사(a/an/the)·전치사·축약형에 문법적 오류가 전혀 없고 원어민이 일상에서 실제로 쓰는 자연스러운 영어 문장만 작성하세요.`;

  const parsed = await callGeminiJson<Partial<RawMainGemini>>(apiKey, prompt);
  if (parsed && Array.isArray(parsed.review5Min) && Array.isArray(parsed.unitScripts)) {
    return parsed as RawMainGemini;
  }
  return null;
}

function isGoodRealTalkQuestion(q: {
  teacherQuestion?: string;
  koreanGuide?: string;
  sampleReply?: string;
}): boolean {
  const text = (q.teacherQuestion || '').trim();
  if (!text || !text.endsWith('?')) return false;
  if (/^(do i know you|does she know me|does he know me|how about you\?)/i.test(text)) {
    return false;
  }
  if (/\bdo you say\b.+\bin daily life\b/i.test(text)) return false;
  if (/^(does (he|she)\b|is (he|she)\b)/i.test(text)) return false;
  return Boolean(q.sampleReply && q.sampleReply.trim());
}

async function generatePersonalWithGemini(
  apiKey: string,
  book: number,
  chapterTitle: string,
  pattern: string,
  todaySentences: string[],
  series?: string,
): Promise<RawPersonalGemini | null> {
  const contextGuide =
    series === 'travel'
      ? `당신은 해외 여행지(공항 직원, 입국심사관, 호텔 프런트, 식당 직원, 상점 점원, 투어 가이드, 약사) 역할을 맡아 학생과 실전 롤플레이를 하는 친절한 원어민 선생님입니다.
오늘 배운 여행영어 패턴을 **학생이 실제 해외 여행 상황에서 바로 대답으로 써먹을 수 있도록**, 직원/현지인이 여행객에게 실제로 건네는 자연스러운 질문 15개를 만들어 주세요.`
      : series === 'toeic_speaking'
        ? `당신은 토익스피킹(TOEIC Speaking) 실전 시험관 역할을 맡은 친절한 원어민 코치입니다.
오늘 배운 토익스피킹 핵심 패턴과 템플릿을 **학습자가 바로 입 밖으로 꺼내 답할 수 있도록**, 실제 시험(Part 1~5) 및 일상·비즈니스 인터뷰에서 나오는 자연스러운 실전 질문 15개를 만들어 주세요.`
        : `당신은 한국 초·중·고등학생과 재미있게 영어 수다를 떠는 친절한 원어민 선생님입니다.
오늘 수업에서 배운 핵심 동사·표현을 **학생들이 실제로 관심 있어 하고 대답하고 싶어지는 주제**에 녹여서, 선생님이 눈앞의 학생에게 자연스럽게 물어보는 **진짜 영어 질문 15개**를 만들어 주세요.`;

  const topicGuide =
    series === 'travel'
      ? `2. **실제 해외여행 상황 롤플레이**: 오늘 주제(${chapterTitle})에 맞춰 공항·호텔·식당·쇼핑·관광·긴급 상황의 현지 직원/가이드가 묻는 생생한 질문을 만드세요.
   - 예) 체크인/입국심사 → Q: "What is the purpose of your visit?" → A: "I'm here for vacation."
   - 예) 식당/카페 → Q: "Are you ready to order?" → A: "Yes, I'd like to order an iced Americano."`
      : series === 'toeic_speaking'
        ? `2. **토익스피킹 실전 인터뷰·의견 질문**: 오늘 주제(${chapterTitle})에 맞춰 학습자가 오늘 배운 템플릿 문장으로 바로 대답할 수 있는 명확한 질문을 만드세요.
   - 예) 빈도/선호 → Q: "How often do you go shopping?" → A: "I usually go shopping once a week."
   - 예) 의견 제시 → Q: "Do you prefer working from home or in an office?" → A: "I strongly agree that remote work is effective."`
        : `2. **학생 니즈·관심사 중심의 생생한 대화 주제**를 적극 활용하세요:
   - 영화/애니(Marvel movie series, Spider-Man, Disney, Pixar), K-POP(BTS, NewJeans, IVE), 게임(Minecraft, Roblox), 유튜브, 학교 수업(today's class, English/math class), 좋아하는 음식(pizza, chicken, tteokbokki), 방과 후, 주말, 반려동물, 날씨, 반 친구, 엄마·아빠!`;

  const prompt = `${contextGuide}

[오늘 배운 교재 문장 (${book}권 / ${chapterTitle} / ${pattern})]
${todaySentences.map((s, i) => `${i + 1}. ${s}`).join('\n')}

반드시 아래 JSON 형식으로만 응답하세요:
{
  "personal5Min": [
    {
      "teacherQuestion": "반드시 물음표(?)로 끝나는, 선생님이 학생에게 직접 묻는 자연스럽고 재미있는 영어 질문",
      "koreanGuide": "질문의 자연스러운 한글 뜻",
      "sampleReply": "학생이 오늘 배운 동사·패턴을 그대로 써서 대답할 수 있는 자연스러운 영어 답변 1문장"
    }
  ]
}

절대 규칙 (하나라도 어기면 안 됩니다):
1. **모든 teacherQuestion은 반드시 물음표(?)로 끝나는 진짜 의문문**이어야 합니다. 평서문("She knows ...", "He is ...")은 절대 넣지 마세요!
${topicGuide}
3. **오늘 배운 핵심 동사·패턴으로 대답이 자연스럽게 이어지는 질문**을 만드세요.
4. **어색한 질문 절대 금지**:
   - 지칭 대상이 없는 "Does she ...?", "Does he ...?", "Do I know you?" 금지!
   - 교재 속 가상 인물 이름(Liam, Maria, Tom 등) 금지!
5. 반드시 **정확히 15개**의 서로 다른 자연스러운 원어민 영어 질문을 작성하세요.`;

  const parsed = await callGeminiJson<Partial<RawPersonalGemini>>(apiKey, prompt);
  if (parsed && Array.isArray(parsed.personal5Min)) {
    const filtered = parsed.personal5Min.filter(isGoodRealTalkQuestion);
    if (filtered.length > 0) {
      return { personal5Min: filtered.slice(0, 15) };
    }
  }
  return null;
}

interface RawChatterChunkGemini {
  unitScripts: {
    unitNum: number;
    teacherLead?: string;
    items: {
      english: string;
      wordSwaps: WordSwapItem[];
    }[];
  }[];
}

async function generateChatterSwapsChunkWithGemini(
  apiKey: string,
  book: number,
  chapterTitle: string,
  unitsChunk: { unitNum: number; pattern: string; sentences: string[] }[],
  series?: string,
): Promise<RawChatterChunkGemini['unitScripts']> {
  const unitBreakdown = unitsChunk
    .map(
      (u) =>
        `Pattern ${u.unitNum} (${u.pattern}):\n` +
        u.sentences.map((s, i) => `  ${i + 1}. ${s}`).join('\n'),
    )
    .join('\n\n');

  const bookTitle =
    series === 'travel'
      ? '여행영어 핵심패턴 128'
      : series === 'toeic_speaking'
        ? '토익스피킹 핵심패턴 128'
        : `채터시리즈 ${book}권(${book === 1 ? '초등·기초' : book === 2 ? '중등·중급' : '고등·고급'})`;
  const levelLabel =
    series === 'travel'
      ? '해외여행 실전'
      : series === 'toeic_speaking'
        ? '토익스피킹 실전'
        : book === 1
          ? '초등·기초'
          : book === 2
            ? '중등·중급'
            : '고등·고급';
  const prompt = `당신은 영어 회화 학원의 25분 패턴 말하기 수업 코치입니다.
교재: ${bookTitle} / ${chapterTitle}

아래 각 패턴의 교재 문장마다 **쉬운 단어 1~2개만 바꿔서 따라 말하기 연습하는 wordSwaps를 정확히 2개씩** 만들어 주세요.

${unitBreakdown}

반드시 아래 JSON 형식으로만 응답하세요:
{
  "unitScripts": [
    {
      "unitNum": 1,
      "teacherLead": "선생님이 아이에게 친근하게 읽어주는 짧은 도입 멘트 (1문장)",
      "items": [
        {
          "english": "교재 문장 원문 그대로",
          "wordSwaps": [
            { "teacherCue": "짧은 교체 지시 (예: 'hungry' 대신 'thirsty'로 바꿔볼까?)", "targetEnglish": "바뀐 영어 문장 1", "korean": "바뀐 문장 1 한글 뜻" },
            { "teacherCue": "짧은 교체 지시 2", "targetEnglish": "바뀐 영어 문장 2", "korean": "바뀐 문장 2 한글 뜻" }
          ]
        }
      ]
    }
  ]
}

규칙:
- 위 ${unitsChunk.length}개 패턴의 모든 문장을 빠짐없이 포함하고, 문장당 wordSwaps를 정확히 2개씩 작성하세요.
- **[패턴 빈칸 단어 교체 방식 — 매우 중요!]**: 문장의 패턴 뼈대는 그대로 유지하면서, 그 안의 쉬운 핵심 단어(형용사·명사·장소·목적어·동사)만 ${levelLabel} 수준의 쉬운 단어로 교체해 패턴을 반복 연습시키세요.
  - 좋은 예: "It is not cold." → "It is not warm." / "It is not hot."
  - 좋은 예: "I'm hungry." → "I'm thirsty." / "I'm full."
  - 나쁜 예(절대 금지!): "It is not cold today.", "It is not cold every day." 처럼 문장 끝에 시간 부사(today, every day, everyday, now 등)만 덧붙이는 방식은 절대 금지!
- **[자연스러운 원어민 영어]**: 원어민이 일상에서 실제로 쓰는 자연스러운 표현만 만들고, 주어-동사 수일치·관사(a/an/the)·전치사·축약형·시제 등 영어적으로 어색하거나 틀린 문장은 절대 만들지 마세요.`;

  const parsed = await callGeminiJson<Partial<RawChatterChunkGemini>>(apiKey, prompt);
  if (parsed && Array.isArray(parsed.unitScripts)) {
    return parsed.unitScripts;
  }
  return [];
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
      : [
          {
            unitNum: current.unitNum,
            pattern: current.pattern,
            sentences: current.sentences,
            koreanSentences: current.koreanSentences,
          },
        ];

  const isChatter =
    current.series === 'chatter' ||
    current.series === 'travel' ||
    current.series === 'toeic_speaking';

  let prevSentences = prev ? prev.sentences : [];
  let prevKoreans = prev?.koreanSentences || [];
  if (prevSentences.length === 0 && body.studentId && !isChatter) {
    const db = await readDbAsync();
    const latestHw = db.assignments
      .filter((a) => a.studentId === body.studentId && a.sentences.length > 0)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    if (latestHw) {
      prevSentences = latestHw.sentences.map((s) => s.english);
      prevKoreans = latestHw.sentences.map((s) => s.korean);
    }
  }

  const apiKey = process.env.GEMINI_API_KEY;
  let mainAi: RawMainGemini | null = null;
  let personalAi: RawPersonalGemini | null = null;

  if (apiKey) {
    if (isChatter) {
      const chunks: typeof units[] = [];
      for (let i = 0; i < units.length; i += 2) {
        chunks.push(units.slice(i, i + 2));
      }
      const [chunkResults, pAi] = await Promise.all([
        Promise.all(
          chunks.map((ch) =>
            generateChatterSwapsChunkWithGemini(
              apiKey,
              current.book,
              current.chapterTitle,
              ch,
              current.series,
            ),
          ),
        ),
        generatePersonalWithGemini(
          apiKey,
          current.book,
          current.chapterTitle,
          current.pattern,
          current.sentences,
          current.series,
        ),
      ]);
      personalAi = pAi;
      mainAi = {
        review5Min: [],
        unitScripts: chunkResults.flat().map((us) => ({
          unitNum: us.unitNum,
          teachingTip: '',
          teacherLead: us.teacherLead || '',
          items: (us.items || []).map((it) => ({
            english: it.english,
            korean: '',
            wordSwaps: it.wordSwaps || [],
          })),
        })),
      };
    } else {
      const [mAi, pAi] = await Promise.all([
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
      ]);
      mainAi = mAi;
      personalAi = pAi;
    }
  }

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
      const normEng = normalizeApostrophes(eng).trim().toLowerCase();
      const aiItem =
        aiUnit?.items?.find(
          (it) => normalizeApostrophes(it.english || '').trim().toLowerCase() === normEng,
        ) || aiUnit?.items?.[sIdx];

      let ko = u.koreanSentences?.[sIdx]?.trim() || aiItem?.korean?.trim() || '';
      if (!ko) {
        ko = await translateEnToKo(eng);
      }

      const validSwaps: WordSwapItem[] = (aiItem?.wordSwaps || [])
        .filter((sw) => {
          if (!sw || !sw.targetEnglish || !sw.targetEnglish.trim()) return false;
          const target = normalizeApostrophes(sw.targetEnglish).trim();
          if (isLazyTimeAppendSwap(eng, target)) return false;
          if (/\b(we|they|you)'m\b/i.test(target)) return false;
          if (/\b(we|they|you)\s+am\b/i.test(target)) return false;
          return true;
        })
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
      unitLabel: isChatter ? `패턴 ${u.unitNum}. ${u.pattern}` : `${u.unitNum}) ${u.pattern}`,
      teachingTip:
        u.tip?.trim() ||
        aiUnit?.teachingTip?.trim() ||
        `어려운 문법 설명은 빼고, "${u.pattern}" 표현을 몸짓이나 일상 상황으로 먼저 보여준 뒤 리듬대로 따라 말하게 해주세요.`,
      teacherLead:
        aiUnit?.teacherLead?.trim() ||
        `[${isChatter ? `패턴 ${u.unitNum}` : `${u.unitNum})`} ${u.pattern}] 선생님 목소리를 듣고 리듬대로 따라 말해볼까?`,
      bookSentences,
    });
  }

  let review5Min: { koreanPrompt: string; englishAnswer: string }[];
  if (!isChatter && mainAi && mainAi.review5Min.length >= Math.min(prevSentences.length, 1)) {
    review5Min = mainAi.review5Min;
  } else if (prevSentences.length > 0 && prevKoreans.length === prevSentences.length) {
    review5Min = prevSentences.map((eng, i) => ({
      koreanPrompt: prevKoreans[i] || eng,
      englishAnswer: eng,
    }));
  } else if (prevSentences.length === 0 && isChatter && current.koreanSentences?.length) {
    review5Min = current.sentences.slice(0, 8).map((eng, i) => ({
      koreanPrompt: current.koreanSentences?.[i] || eng,
      englishAnswer: eng,
    }));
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
