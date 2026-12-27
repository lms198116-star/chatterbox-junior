import fs from 'fs';
import path from 'path';
import type { AppDatabase, Assignment, RewardCoupon, RewardTier, SentenceAnalysis } from './types';
import { getFirestoreDb } from './firebase-admin';

let memoryDb: AppDatabase | null = null;
let firestoreSynced = false;

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'chatterbox-junior-db.json');

export function getKstTodayString(offsetDays = 0): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000 + offsetDays * 24 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

function buildPastMonthDays(todayStr: string, count: number): string[] {
  const yearMonth = todayStr.slice(0, 7);
  const dayNum = parseInt(todayStr.slice(8, 10), 10);
  const days: string[] = [];
  for (let d = 1; d < dayNum && days.length < count; d++) {
    days.push(`${yearMonth}-${String(d).padStart(2, '0')}`);
  }
  // If today is early in the month (e.g. day 1..9), fill remaining from previous days of month or up to dayNum-1
  return days;
}

function createInitialDb(): AppDatabase {
  const today = getKstTodayString(0);
  const yesterday = getKstTodayString(-1);

  const minjunPrevDays = buildPastMonthDays(today, 9);
  const seoyeonPrevDays = buildPastMonthDays(today, 14);
  if (!seoyeonPrevDays.includes(today)) {
    seoyeonPrevDays.push(today);
  }

  const yesterdayStart = `${yesterday}T16:15:00+09:00`;
  const yesterdayEnd = `${yesterday}T16:28:00+09:00`;

  const todaySeoyeonStart = `${today}T15:42:00+09:00`;
  const todaySeoyeonEnd = `${today}T15:54:00+09:00`;

  return {
    users: [
      {
        id: 'acad-a',
        username: 'academy_a',
        password: '1234',
        name: 'A영어학원',
        role: 'academy',
        academyId: 'acad-a',
        academyName: 'A영어학원',
        createdAt: '2026-09-01T09:00:00+09:00',
      },
      {
        id: 'acad-b',
        username: 'academy_b',
        password: '1234',
        name: 'B주니어어학원',
        role: 'academy',
        academyId: 'acad-b',
        academyName: 'B주니어어학원',
        createdAt: '2026-09-01T09:00:00+09:00',
      },
      {
        id: 'stu-minjun',
        username: 'minjun',
        password: '1234',
        name: '김민준',
        role: 'student',
        academyId: 'acad-a',
        academyName: 'A영어학원',
        grade: '초등 5학년',
        createdAt: '2026-09-01T09:00:00+09:00',
      },
      {
        id: 'stu-seoyeon',
        username: 'seoyeon',
        password: '1234',
        name: '이서연',
        role: 'student',
        academyId: 'acad-a',
        academyName: 'A영어학원',
        grade: '초등 6학년',
        createdAt: '2026-09-01T09:00:00+09:00',
      },
      {
        id: 'stu-jihoon',
        username: 'jihoon',
        password: '1234',
        name: '박지훈',
        role: 'student',
        academyId: 'acad-b',
        academyName: 'B주니어어학원',
        grade: '초등 4학년',
        createdAt: '2026-09-01T09:00:00+09:00',
      },
      {
        id: 'admin-1',
        username: 'admin',
        password: '1234',
        name: '슈퍼 관리자',
        role: 'admin',
        createdAt: '2026-09-01T09:00:00+09:00',
      },
      {
        id: 'par-minjun',
        username: 'parent_minjun',
        password: '1234',
        name: '김민준 학부모',
        role: 'parent',
        academyId: 'acad-a',
        academyName: 'A영어학원',
        studentId: 'stu-minjun',
        createdAt: '2026-09-01T09:00:00+09:00',
      },
      {
        id: 'par-seoyeon',
        username: 'parent_seoyeon',
        password: '1234',
        name: '이서연 학부모',
        role: 'parent',
        academyId: 'acad-a',
        academyName: 'A영어학원',
        studentId: 'stu-seoyeon',
        createdAt: '2026-09-01T09:00:00+09:00',
      },
      {
        id: 'par-jihoon',
        username: 'parent_jihoon',
        password: '1234',
        name: '박지훈 학부모',
        role: 'parent',
        academyId: 'acad-b',
        academyName: 'B주니어어학원',
        studentId: 'stu-jihoon',
        createdAt: '2026-09-01T09:00:00+09:00',
      },
    ],
    assignments: [
      {
        id: 'hw-minjun-today',
        studentId: 'stu-minjun',
        date: today,
        title: `${parseInt(today.slice(5, 7), 10)}월 ${parseInt(today.slice(8, 10), 10)}일 수업 쉐도잉 과제`,
        targetRounds: 2,
        completedRounds: 0,
        status: 'pending',
        parentFeedbackSent: false,
        sentences: [
          {
            id: 's1',
            index: 1,
            english: 'I usually walk to school with my best friend.',
            korean: '나는 보통 가장 친한 친구와 함께 걸어서 학교에 간다.',
          },
          {
            id: 's2',
            index: 2,
            english: 'After class, we are going to practice English together.',
            korean: '수업이 끝난 후에 우리는 함께 영어를 연습할 것이다.',
          },
          {
            id: 's3',
            index: 3,
            english: 'Speaking out loud every day makes me feel confident.',
            korean: '매일 큰 소리로 말하는 것이 나를 자신감 있게 만든다.',
          },
        ],
      },
      {
        id: 'hw-minjun-yesterday',
        studentId: 'stu-minjun',
        date: yesterday,
        title: `${parseInt(yesterday.slice(5, 7), 10)}월 ${parseInt(yesterday.slice(8, 10), 10)}일 수업 쉐도잉 과제`,
        targetRounds: 2,
        completedRounds: 2,
        status: 'completed',
        startedAt: yesterdayStart,
        completedAt: yesterdayEnd,
        overallAccuracy: 89,
        overallFluency: 86,
        sentences: [
          {
            id: 'ys1',
            index: 1,
            english: 'What time do you usually eat breakfast?',
            korean: '너는 보통 몇 시에 아침을 먹니?',
          },
          {
            id: 'ys2',
            index: 2,
            english: 'I eat toast and drink a glass of milk.',
            korean: '나는 토스트를 먹고 우유 한 잔을 마셔.',
          },
          {
            id: 'ys3',
            index: 3,
            english: 'It gives me energy for the morning.',
            korean: '그것은 나에게 아침 동안의 에너지를 준다.',
          },
        ],
        sentenceAnalyses: [
          {
            sentenceId: 'ys1',
            english: 'What time do you usually eat breakfast?',
            korean: '너는 보통 몇 시에 아침을 먹니?',
            accuracy: 91,
            fluency: 88,
            recorded: true,
          },
          {
            sentenceId: 'ys2',
            english: 'I eat toast and drink a glass of milk.',
            korean: '나는 토스트를 먹고 우유 한 잔을 마셔.',
            accuracy: 88,
            fluency: 85,
            recorded: true,
          },
          {
            sentenceId: 'ys3',
            english: 'It gives me energy for the morning.',
            korean: '그것은 나에게 아침 동안의 에너지를 준다.',
            accuracy: 88,
            fluency: 85,
            recorded: true,
          },
        ],
        aiComment:
          '전체적으로 문장 강세와 끊어 읽기가 안정적입니다. "breakfast"와 "energy" 발음이 또렷하며, 2회차에서 말하기 속도가 한층 자연스러워졌습니다.',
        teacherComment:
          '민준이가 어제도 빠짐없이 2회차 쉐도잉을 완료했습니다! 특히 의문문 끝 억양이 아주 자연스러워졌어요.',
        parentFeedbackSent: true,
        parentFeedbackSentAt: `${yesterday}T17:10:00+09:00`,
      },
      {
        id: 'hw-seoyeon-today',
        studentId: 'stu-seoyeon',
        date: today,
        title: `${parseInt(today.slice(5, 7), 10)}월 ${parseInt(today.slice(8, 10), 10)}일 수업 쉐도잉 과제`,
        targetRounds: 2,
        completedRounds: 2,
        status: 'completed',
        startedAt: todaySeoyeonStart,
        completedAt: todaySeoyeonEnd,
        overallAccuracy: 94,
        overallFluency: 91,
        sentences: [
          {
            id: 'sy1',
            index: 1,
            english: 'Could you tell me where the library is?',
            korean: '도서관이 어디에 있는지 알려주실 수 있나요?',
          },
          {
            id: 'sy2',
            index: 2,
            english: 'Go straight two blocks and turn right.',
            korean: '두 블록 직진한 다음 오른쪽으로 도세요.',
          },
          {
            id: 'sy3',
            index: 3,
            english: 'Thank you so much for your kind help.',
            korean: '친절한 도움 정말 감사합니다.',
          },
        ],
        sentenceAnalyses: [
          {
            sentenceId: 'sy1',
            english: 'Could you tell me where the library is?',
            korean: '도서관이 어디에 있는지 알려주실 수 있나요?',
            accuracy: 95,
            fluency: 92,
            recorded: true,
          },
          {
            sentenceId: 'sy2',
            english: 'Go straight two blocks and turn right.',
            korean: '두 블록 직진한 다음 오른쪽으로 도세요.',
            accuracy: 92,
            fluency: 89,
            recorded: true,
          },
          {
            sentenceId: 'sy3',
            english: 'Thank you so much for your kind help.',
            korean: '친절한 도움 정말 감사합니다.',
            accuracy: 95,
            fluency: 92,
            recorded: true,
          },
        ],
        aiComment:
          '원어민 음성과 리듬 일치도가 매우 높습니다. "library"와 "straight"의 자음 발음이 정확하며, 문장 연결이 매끄럽습니다.',
        teacherComment: '',
        parentFeedbackSent: false,
      },
    ],
    missionDays: {
      'stu-minjun': minjunPrevDays,
      'stu-seoyeon': seoyeonPrevDays,
    },
    coupons: [
      {
        id: 'cpn-seoyeon-10',
        studentId: 'stu-seoyeon',
        tier: 10,
        discountPercent: 5,
        title: '10일 완성 5% 수강료 할인권',
        code: 'CBJ-10D-5PCT',
        monthKey: getMonthKey(today),
        issuedAt: `${yesterday}T18:00:00+09:00`,
        used: false,
      },
    ],
    progressNotes: [
      {
        id: 'note-1',
        studentId: 'stu-minjun',
        authorName: '이영지 원장님',
        content: '현재 시제와 빈도부사(usually, always) 문장 쉐도잉 집중 연습 중. 자신감이 많이 붙음.',
        createdAt: `${yesterday}T17:15:00+09:00`,
      },
      {
        id: 'note-2',
        studentId: 'stu-seoyeon',
        authorName: '이영지 원장님',
        content: '길 안내 표현 및 정중한 질문(Could you...) 억양 교정 완료.',
        createdAt: `${today}T16:00:00+09:00`,
      },
    ],
  };
}

export function readDb(): AppDatabase {
  if (memoryDb) {
    return memoryDb;
  }

  let loaded: AppDatabase | null = null;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      loaded = JSON.parse(raw) as AppDatabase;
    }
  } catch {}

  if (!loaded) {
    loaded = createInitialDb();
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(loaded, null, 2), 'utf-8');
    } catch {}
  }

  memoryDb = loaded;

  if (!firestoreSynced) {
    firestoreSynced = true;
    const fsDb = getFirestoreDb();
    if (fsDb) {
      fsDb
        .collection('chatterbox_junior')
        .doc('state')
        .get()
        .then((snap) => {
          if (snap.exists) {
            memoryDb = snap.data() as AppDatabase;
          } else {
            fsDb.collection('chatterbox_junior').doc('state').set(loaded!).catch(() => {});
          }
        })
        .catch(() => {});
    }
  }

  return memoryDb;
}

/**
 * Awaits Firestore so cold-start serverless instances always have the latest
 * users/assignments before verifying credentials or reading critical state.
 */
let pendingFirestoreWrite: Promise<void> | null = null;

function prepareForFirestore(db: AppDatabase): AppDatabase {
  const raw = JSON.stringify(db);
  if (raw.length <= 850_000) return db;

  // Clone and trim older audioDataUrls first so Firestore's 1MB doc limit is never exceeded
  const cloned = JSON.parse(raw) as AppDatabase;
  const latestIdByStudent = new Map<string, string>();
  const sorted = [...cloned.assignments].sort((a, b) => b.date.localeCompare(a.date));
  for (const a of sorted) {
    if (!latestIdByStudent.has(a.studentId) && a.sentenceAnalyses?.some((s) => s.audioDataUrl)) {
      latestIdByStudent.set(a.studentId, a.id);
    }
  }

  for (const a of cloned.assignments) {
    if (!a.sentenceAnalyses) continue;
    const isLatest = latestIdByStudent.get(a.studentId) === a.id;
    if (!isLatest) {
      for (const s of a.sentenceAnalyses) {
        delete s.audioDataUrl;
      }
    }
  }

  if (JSON.stringify(cloned).length <= 850_000) return cloned;

  // Still over 850KB: keep at most 3 audio samples on the latest assignment per student
  for (const a of cloned.assignments) {
    if (!a.sentenceAnalyses) continue;
    let kept = 0;
    for (const s of a.sentenceAnalyses) {
      if (s.audioDataUrl) {
        if (kept < 3) kept++;
        else delete s.audioDataUrl;
      }
    }
  }

  if (JSON.stringify(cloned).length <= 850_000) return cloned;

  // Final safety net: strip remaining audioDataUrl so core progress ALWAYS persists
  for (const a of cloned.assignments) {
    if (!a.sentenceAnalyses) continue;
    for (const s of a.sentenceAnalyses) {
      delete s.audioDataUrl;
    }
  }
  return cloned;
}

export async function readDbAsync(): Promise<AppDatabase> {
  if (pendingFirestoreWrite) {
    try {
      await pendingFirestoreWrite;
    } catch {}
  }
  const base = readDb();
  const fsDb = getFirestoreDb();
  if (!fsDb) return base;

  try {
    const snap = await fsDb.collection('chatterbox_junior').doc('state').get();
    if (snap.exists) {
      memoryDb = snap.data() as AppDatabase;
      firestoreSynced = true;
      return memoryDb;
    }
  } catch {}

  return base;
}

export async function writeDbAsync(db: AppDatabase): Promise<void> {
  memoryDb = db;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch {}

  const fsDb = getFirestoreDb();
  if (fsDb) {
    const safeDb = prepareForFirestore(db);
    const p = fsDb
      .collection('chatterbox_junior')
      .doc('state')
      .set(safeDb)
      .then(() => {})
      .catch(() => {});
    pendingFirestoreWrite = p;
    await p;
    if (pendingFirestoreWrite === p) {
      pendingFirestoreWrite = null;
    }
  }
}

export function writeDb(db: AppDatabase): void {
  void writeDbAsync(db);
}

export const REWARD_TIERS: { tier: RewardTier; discountPercent: 5 | 10 | 20; label: string }[] = [
  { tier: 10, discountPercent: 5, label: '10일 완성 5% 할인' },
  { tier: 20, discountPercent: 10, label: '20일 완성 10% 할인' },
  { tier: 30, discountPercent: 20, label: '30일 완성 20% 할인' },
];

export function generateAiShadowingComment(
  studentName: string,
  overallAccuracy: number,
  overallFluency: number,
  analyses: SentenceAnalysis[],
  overallAccent = Math.round((overallAccuracy + overallFluency) / 2),
  overallConfidence = Math.min(98, Math.round(overallFluency + 2)),
): string {
  const weakest = [...analyses].sort((a, b) => a.accuracy - b.accuracy)[0];
  const strongest = [...analyses].sort((a, b) => b.fluency - a.fluency)[0];

  const part1 = `${studentName} 학생의 오늘 쉐도잉 정밀 분석 결과, 발음 ${overallAccuracy}점, 엑센트 ${overallAccent}점, 유창성 ${overallFluency}점, 자신감 ${overallConfidence}점을 기록했습니다. `;
  const part2 =
    overallAccuracy >= 88
      ? `전반적으로 원어민의 강세와 리듬을 안정적으로 따라가며, 문장 끝까지 흔들림 없는 발성으로 자신감 있게 말했습니다. `
      : `핵심 단어의 강세(엑센트)와 자음 끝소리 처리에 조금 더 주의를 기울이면 발음과 유창성이 한층 자연스러워질 것입니다. `;
  const part3 = strongest
    ? `특히 "${strongest.english}" 문장에서는 호흡과 끊어 읽기가 매끄러워 가장 높은 유창성을 보여주었습니다. `
    : '';
  const part4 = weakest
    ? `반면 "${weakest.english}" 문장은 속도를 약간 늦추어 모음 길이와 강세를 또렷하게 살려 2~3회 추가 연습하면 완성도가 크게 올라갑니다.`
    : `오늘처럼 매일 큰 소리로 꾸준히 따라 말하면 영어 말하기 자신감이 빠르게 성장할 것입니다.`;

  return `${part1}${part2}${part3}${part4}`.trim();
}

export function getMergedMissionDays(db: AppDatabase, studentId: string): string[] {
  const fromRecord = db.missionDays?.[studentId] || [];
  const fromCompletedAssignments = (db.assignments || [])
    .filter((a) => a.studentId === studentId && (a.status === 'completed' || a.quizCompleted))
    .map((a) => a.date);
  return Array.from(new Set([...fromRecord, ...fromCompletedAssignments])).sort();
}

export function syncMonthCoupons(db: AppDatabase, studentId: string, monthKey: string): RewardCoupon[] {
  const days = getMergedMissionDays(db, studentId).filter((d) => d.startsWith(monthKey));
  const uniqueDaysCount = new Set(days).size;
  const newlyIssued: RewardCoupon[] = [];

  for (const r of REWARD_TIERS) {
    if (uniqueDaysCount >= r.tier) {
      const exists = db.coupons.some(
        (c) => c.studentId === studentId && c.monthKey === monthKey && c.tier === r.tier,
      );
      if (!exists) {
        const coupon: RewardCoupon = {
          id: `cpn-${studentId}-${monthKey}-${r.tier}-${Date.now()}`,
          studentId,
          tier: r.tier,
          discountPercent: r.discountPercent,
          title: `${r.tier}일 완성 ${r.discountPercent}% 수강료 할인권`,
          code: `CBJ-${r.tier}D-${r.discountPercent}PCT-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
          monthKey,
          issuedAt: new Date().toISOString(),
          used: false,
        };
        db.coupons.push(coupon);
        newlyIssued.push(coupon);
      }
    }
  }
  return newlyIssued;
}

export function ensureTodayAssignmentForStudent(
  db: AppDatabase,
  studentId: string,
  today: string,
): Assignment | null {
  const existing = db.assignments.find(
    (a) => a.studentId === studentId && a.date === today,
  );
  if (existing) return existing;

  const latest = db.assignments
    .filter((a) => a.studentId === studentId && a.sentences.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  if (!latest) return null;

  const month = parseInt(today.slice(5, 7), 10);
  const day = parseInt(today.slice(8, 10), 10);
  const cloned: Assignment = {
    id: `hw-${studentId}-${today}-${Date.now()}`,
    studentId,
    date: today,
    title: `${month}월 ${day}일 수업 쉐도잉 과제`,
    targetRounds: latest.targetRounds || 2,
    completedRounds: 0,
    puzzleCompletedRounds: 0,
    sentences: latest.sentences.map((s, idx) => ({
      ...s,
      id: `sen-${Date.now()}-${idx}`,
      index: idx + 1,
    })),
    status: 'pending',
    parentFeedbackSent: false,
  };

  db.assignments.push(cloned);
  writeDb(db);
  return cloned;
}

export async function translateEnToKo(english: string): Promise<string> {
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ko&dt=t&q=${encodeURIComponent(english)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return english;
    const data = (await res.json()) as unknown[][][];
    const translated = data?.[0]?.map((item) => item?.[0] || '').join('').trim();
    return translated || english;
  } catch {
    return english;
  }
}

export function computeUpdatedAssignmentStats(
  assignment: Assignment,
  analyses: SentenceAnalysis[],
): {
  overallAccuracy: number;
  overallFluency: number;
  overallAccent: number;
  overallConfidence: number;
} {
  if (analyses.length === 0) {
    return {
      overallAccuracy: 85,
      overallFluency: 85,
      overallAccent: 85,
      overallConfidence: 86,
    };
  }
  const acc = Math.round(analyses.reduce((s, a) => s + a.accuracy, 0) / analyses.length);
  const flu = Math.round(analyses.reduce((s, a) => s + a.fluency, 0) / analyses.length);
  const accent = Math.round(
    analyses.reduce((s, a) => s + (a.accent ?? Math.round((a.accuracy + a.fluency) / 2)), 0) /
      analyses.length,
  );
  const confidence = Math.round(
    analyses.reduce((s, a) => s + (a.confidence ?? Math.min(98, a.fluency + 2)), 0) /
      analyses.length,
  );
  return {
    overallAccuracy: acc,
    overallFluency: flu,
    overallAccent: accent,
    overallConfidence: confidence,
  };
}
