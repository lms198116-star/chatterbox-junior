import fs from 'fs';
import path from 'path';
import type {
  AppDatabase,
  Assignment,
  DailyMissionProgress,
  RewardCoupon,
  RewardTier,
  SentenceAnalysis,
  SentenceItem,
  WeakSentenceRecord,
} from './types';
import { getFirestoreDb } from './firebase-admin';

let memoryDb: AppDatabase | null = null;
let firestoreSynced = false;

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'chatterbox-junior-db.json');
const AUDIO_DIR = path.join(DATA_DIR, 'audio');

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
            firestoreSynced = true;
          } else {
            firestoreSynced = true;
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
  // Audio clips are stored separately per student (latest assignment only) in chatterbox_junior_audio,
  // so strip audioDataUrl from the main state document to keep it fast and well under 1MB.
  const cloned = JSON.parse(JSON.stringify(db)) as AppDatabase;
  for (const a of cloned.assignments || []) {
    if (!a.sentenceAnalyses) continue;
    for (const s of a.sentenceAnalyses) {
      if (s.audioDataUrl) {
        delete s.audioDataUrl;
      }
    }
  }
  return cloned;
}

/**
 * Stores ALL sentence audio clips for a student's LATEST submitted assignment only.
 * Overwrites (and removes any extra chunks from) previous submissions so storage stays
 * tiny (~0.3MB/student) and well within the free Firestore 1GB tier.
 */
export async function saveLatestStudentAudio(
  studentId: string,
  assignmentId: string,
  clips: Record<string, string>,
): Promise<void> {
  const entries = Object.entries(clips).filter(([, v]) => Boolean(v));
  if (entries.length === 0) return;

  const updatedAt = new Date().toISOString();

  // 1) Local file fallback (overwrites previous file for this student)
  try {
    if (!fs.existsSync(AUDIO_DIR)) {
      fs.mkdirSync(AUDIO_DIR, { recursive: true });
    }
    const safeFile = path.join(AUDIO_DIR, `${studentId.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`);
    fs.writeFileSync(
      safeFile,
      JSON.stringify({ assignmentId, updatedAt, clips: Object.fromEntries(entries) }),
      'utf-8',
    );
  } catch {}

  // 2) Firestore dedicated audio collection (chunked under 700KB per doc, overwrites previous assignment)
  const fsDb = getFirestoreDb();
  if (!fsDb) return;

  const MAX_CHUNK_BYTES = 700_000;
  const chunks: Record<string, string>[] = [];
  let currentChunk: Record<string, string> = {};
  let currentBytes = 0;

  for (const [senId, dataUrl] of entries) {
    const itemBytes = senId.length + dataUrl.length + 16;
    if (currentBytes > 0 && currentBytes + itemBytes > MAX_CHUNK_BYTES) {
      chunks.push(currentChunk);
      currentChunk = {};
      currentBytes = 0;
    }
    currentChunk[senId] = dataUrl;
    currentBytes += itemBytes;
  }
  if (Object.keys(currentChunk).length > 0) {
    chunks.push(currentChunk);
  }

  const col = fsDb.collection('chatterbox_junior_audio');
  const metaDocId = `student_${studentId}_meta`;

  try {
    const prevSnap = await col.doc(metaDocId).get();
    const prevChunkCount = prevSnap.exists
      ? Number((prevSnap.data() as { chunkCount?: number })?.chunkCount || 0)
      : 0;

    // Write new chunks
    await Promise.all(
      chunks.map((chunkClips, idx) =>
        col.doc(`student_${studentId}_c${idx}`).set({
          studentId,
          assignmentId,
          chunkIndex: idx,
          clips: chunkClips,
          updatedAt,
        }),
      ),
    );

    // Update meta doc
    await col.doc(metaDocId).set({
      studentId,
      assignmentId,
      chunkCount: chunks.length,
      clipCount: entries.length,
      updatedAt,
    });

    // Delete any leftover stale chunks if previous submission had more chunks
    if (prevChunkCount > chunks.length) {
      const deletes: Promise<unknown>[] = [];
      for (let i = chunks.length; i < prevChunkCount; i++) {
        deletes.push(col.doc(`student_${studentId}_c${i}`).delete().catch(() => {}));
      }
      await Promise.all(deletes);
    }
  } catch {}
}

export async function loadLatestStudentAudio(
  studentId: string,
  assignmentId: string,
): Promise<Record<string, string>> {
  const fsDb = getFirestoreDb();
  if (fsDb) {
    try {
      const col = fsDb.collection('chatterbox_junior_audio');
      const metaSnap = await col.doc(`student_${studentId}_meta`).get();
      if (metaSnap.exists) {
        const meta = metaSnap.data() as { assignmentId?: string; chunkCount?: number };
        if (meta.assignmentId === assignmentId && (meta.chunkCount ?? 0) > 0) {
          const chunkCount = meta.chunkCount || 0;
          const snaps = await Promise.all(
            Array.from({ length: chunkCount }, (_, i) =>
              col.doc(`student_${studentId}_c${i}`).get(),
            ),
          );
          const merged: Record<string, string> = {};
          for (const s of snaps) {
            if (s.exists) {
              const data = s.data() as { clips?: Record<string, string> };
              if (data.clips) Object.assign(merged, data.clips);
            }
          }
          return merged;
        }
        return {};
      }
    } catch {}
  }

  // Local file fallback
  try {
    const safeFile = path.join(AUDIO_DIR, `${studentId.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`);
    if (fs.existsSync(safeFile)) {
      const parsed = JSON.parse(fs.readFileSync(safeFile, 'utf-8')) as {
        assignmentId?: string;
        clips?: Record<string, string>;
      };
      if (parsed.assignmentId === assignmentId && parsed.clips) {
        return parsed.clips;
      }
    }
  } catch {}

  return {};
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
    // Safety guard: never overwrite Firestore with an unsynced local snapshot!
    if (!firestoreSynced) {
      console.warn('[db] Skipped Firestore write because Firestore has not synced yet.');
      return;
    }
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

export function normalizeSentenceKey(english: string): string {
  return english
    .trim()
    .toLowerCase()
    .replace(/^\d+[\.\)]\s*/, '')
    .replace(/[^a-z0-9\s']/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Updates a student's personalized focus-practice (weak) sentence bank.
 * - Scores below `weakThreshold` (or `forceWeak: true`) are added/updated.
 * - Scores at or above `masterThreshold` graduate out of the weak bank.
 */
export function updateStudentWeakSentences(
  db: AppDatabase,
  studentId: string,
  results: { english: string; korean?: string; score: number; forceWeak?: boolean }[],
  weakThreshold = 85,
  masterThreshold = 90,
): void {
  if (!db.weakSentences) db.weakSentences = {};
  const existing = db.weakSentences[studentId] || [];
  const byKey = new Map<string, WeakSentenceRecord>();

  for (const item of existing) {
    const key = normalizeSentenceKey(item.english);
    if (key) byKey.set(key, item);
  }

  const nowIso = new Date().toISOString();

  for (const res of results) {
    const cleanEn = res.english.trim();
    const key = normalizeSentenceKey(cleanEn);
    if (!key) continue;

    if (res.score >= masterThreshold && !res.forceWeak) {
      // Mastered! Graduate out of weak bank
      byKey.delete(key);
    } else if (res.forceWeak || res.score < weakThreshold) {
      const prev = byKey.get(key);
      byKey.set(key, {
        english: cleanEn,
        korean: (res.korean || prev?.korean || '').trim(),
        missCount: (prev?.missCount || 0) + 1,
        lastScore: Math.round(res.score),
        lastMissedAt: nowIso,
      });
    }
  }

  // Keep up to 40 most relevant weak sentences (most recent / lowest score first)
  const updatedList = Array.from(byKey.values())
    .sort((a, b) => b.lastMissedAt.localeCompare(a.lastMissedAt) || a.lastScore - b.lastScore)
    .slice(0, 40);

  db.weakSentences[studentId] = updatedList;
}

/**
 * Randomly picks up to `count` focus-practice sentences for a student,
 * excluding sentences already present in `existingEnglishList`.
 */
export function pickWeakSentencesForReview(
  db: AppDatabase,
  studentId: string,
  existingEnglishList: string[],
  count: number,
  startIndex = 1,
): SentenceItem[] {
  const bank = db.weakSentences?.[studentId] || [];
  if (bank.length === 0 || count <= 0) return [];

  const existingKeys = new Set(existingEnglishList.map((e) => normalizeSentenceKey(e)));
  const candidates = bank.filter((item) => {
    const key = normalizeSentenceKey(item.english);
    return key && !existingKeys.has(key);
  });

  if (candidates.length === 0) return [];

  // Fisher-Yates shuffle for genuine random appearance
  const shuffled = [...candidates];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled.slice(0, Math.min(count, shuffled.length)).map((item, idx) => ({
    id: `rev-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    index: startIndex + idx,
    english: item.english,
    korean: item.korean || item.english,
    isReview: true,
  }));
}

export function getMergedMissionDays(db: AppDatabase, studentId: string): string[] {
  const fromRecord = db.missionDays?.[studentId] || [];
  const fromFreePass = db.freePassUsedDays?.[studentId] || [];
  const fromCompletedAssignments = (db.assignments || [])
    .filter((a) => a.studentId === studentId && (a.status === 'completed' || a.quizCompleted))
    .map((a) => a.date);
  return Array.from(new Set([...fromRecord, ...fromFreePass, ...fromCompletedAssignments])).sort();
}

export function getStudentDailyProgressMap(
  db: AppDatabase,
  studentId: string,
): Record<string, DailyMissionProgress> {
  const map: Record<string, DailyMissionProgress> = {};
  const studentAssignments = (db.assignments || []).filter((a) => a.studentId === studentId);

  const mergedDoneSet = new Set(getMergedMissionDays(db, studentId));

  for (const a of studentAssignments) {
    const isCompleted =
      a.status === 'completed' ||
      Boolean(a.quizCompleted) ||
      Boolean(a.speakingQuiz) ||
      mergedDoneSet.has(a.date);
    const shadowingDone = isCompleted || a.completedRounds >= (a.targetRounds || 1);
    const puzzleDone = isCompleted || (a.puzzleCompletedRounds || 0) >= 1;
    const quizDone = isCompleted || Boolean(a.quizCompleted);

    let percent = 0;
    if (isCompleted) {
      percent = 100;
    } else {
      let shadowPts = 0;
      if (shadowingDone) {
        shadowPts = 34;
      } else if (a.sentenceAnalyses && a.sentenceAnalyses.length > 0 && a.sentences.length > 0) {
        shadowPts = Math.min(
          33,
          Math.round((a.sentenceAnalyses.length / a.sentences.length) * 34),
        );
      } else if (a.status === 'in_progress' || a.startedAt) {
        shadowPts = 5;
      }
      const puzzlePts = puzzleDone ? 33 : 0;
      const quizPts = quizDone ? 33 : 0;
      percent = Math.min(99, shadowPts + puzzlePts + quizPts);
    }

    const existing = map[a.date];
    if (!existing || percent >= existing.percent) {
      map[a.date] = {
        date: a.date,
        percent,
        shadowingDone,
        puzzleDone,
        quizDone,
      };
    }
  }

  return map;
}

/**
 * Weighted random draw for 10/20/30-day milestone random boxes (server-side only).
 * Probabilities are intentionally never exposed to the client.
 */
export function rollRandomBoxReward(tier: RewardTier): {
  rewardType: 'free_pass' | 'tuition_discount';
  value: number;
  label: string;
} {
  const r = Math.random() * 100;

  if (tier === 10) {
    // 1개: 70%, 2개: 20%, 3개: 10%
    const count = r < 70 ? 1 : r < 90 ? 2 : 3;
    return {
      rewardType: 'free_pass',
      value: count,
      label: `숙제 프리패스권 ${count}개`,
    };
  }

  if (tier === 20) {
    // 2개: 90%, 3개: 6%, 4개: 3%, 5개: 1%
    const count = r < 90 ? 2 : r < 96 ? 3 : r < 99 ? 4 : 5;
    return {
      rewardType: 'free_pass',
      value: count,
      label: `숙제 프리패스권 ${count}개`,
    };
  }

  // tier === 30: 10% (50%), 20% (40%), 30% (4%), 40% (3%), 50% (2%), 100% (1%) -> total 100%
  const pct =
    r < 50
      ? 10
      : r < 90
        ? 20
        : r < 94
          ? 30
          : r < 97
            ? 40
            : r < 99
              ? 50
              : 100;
  return {
    rewardType: 'tuition_discount',
    value: pct,
    label: `수업료 ${pct}% 할인권`,
  };
}

/**
 * Legacy auto-coupon sync is now superseded by interactive Random Box opening
 * (10일·20일 프리패스권 / 30일 수업료 할인권 랜덤박스).
 */
export function syncMonthCoupons(
  _db: AppDatabase,
  _studentId: string,
  _monthKey: string,
): RewardCoupon[] {
  return [];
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
