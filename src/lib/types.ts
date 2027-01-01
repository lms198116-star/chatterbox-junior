export type UserRole = 'student' | 'admin' | 'parent' | 'academy';

export interface UserAccount {
  id: string;
  username: string;
  password: string;
  name: string;
  role: UserRole;
  /** Academy ID this user belongs to (for academy, student, parent) */
  academyId?: string;
  /** Display name of the academy */
  academyName?: string;
  /** For parent accounts: linked student's user id */
  studentId?: string;
  /** For student accounts: grade or class label */
  grade?: string;
  createdAt: string;
}

export interface SentenceItem {
  id: string;
  index: number;
  english: string;
  korean: string;
  /** true when auto-mixed from the student's focus-practice (weak) sentence bank */
  isReview?: boolean;
}

export interface SentenceAnalysis {
  sentenceId: string;
  english: string;
  korean: string;
  accuracy: number; // 발음
  fluency: number; // 유창성
  accent?: number; // 엑센트
  confidence?: number; // 자신감
  wellDone?: string; // 잘한 점
  toImprove?: string; // 부족한 점
  recorded: boolean;
  spokenTranscript?: string;
  audioDataUrl?: string;
}

export type AssignmentStatus = 'pending' | 'in_progress' | 'completed';

export interface QuizQuestionResult {
  sentenceId: string;
  korean: string;
  targetEnglish: string;
  spokenEnglish: string;
  responseSec: number;
  passed: boolean;
  score: number;
}

export interface QuizHexagonScores {
  vocabulary: number; // 단어
  wordOrder: number; // 어순
  accent: number; // 엑센트
  speed: number; // 속도
  pronunciation: number; // 발음
  accuracy: number; // 정확도
}

export interface SpeakingQuizResult {
  completedAt: string;
  totalQuestions: number;
  passedCount: number;
  overallScore: number;
  hexagon: QuizHexagonScores;
  items: QuizQuestionResult[];
}

export interface Assignment {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  title: string;
  targetRounds: number;
  completedRounds: number;
  shadowingDone?: boolean;
  puzzleCompletedRounds?: number;
  puzzleAccuracy?: number;
  quizCompleted?: boolean;
  speakingQuiz?: SpeakingQuizResult;
  sentences: SentenceItem[];
  status: AssignmentStatus;
  startedAt?: string; // ISO string: 과제 시작한 시간
  completedAt?: string; // ISO string
  overallAccuracy?: number;
  overallFluency?: number;
  overallAccent?: number;
  overallConfidence?: number;
  sentenceAnalyses?: SentenceAnalysis[];
  aiComment?: string;
  teacherComment?: string;
  parentFeedbackSent: boolean;
  parentFeedbackSentAt?: string;
}

export type RewardTier = 10 | 20 | 30;

export interface RewardCoupon {
  id: string;
  studentId: string;
  tier: RewardTier;
  discountPercent: 5 | 10 | 15 | 20 | 30 | 40 | 50 | 100;
  title: string;
  code: string;
  monthKey: string; // YYYY-MM
  issuedAt: string;
  used: boolean;
}

export interface RandomBoxRecord {
  id: string;
  studentId: string;
  monthKey: string; // YYYY-MM
  tier: RewardTier;
  rewardType: 'free_pass' | 'tuition_discount';
  value: number; // free pass count (1~5) OR discount percent (10/20/30/40/50/100)
  label: string;
  openedAt: string;
}

export interface DailyMissionProgress {
  date: string; // YYYY-MM-DD
  percent: number; // 0 ~ 100
  shadowingDone: boolean;
  puzzleDone: boolean;
  quizDone: boolean;
}

export interface WeakSentenceRecord {
  english: string;
  korean: string;
  missCount: number;
  lastScore: number;
  lastMissedAt: string; // ISO
}

export interface ProgressNote {
  id: string;
  studentId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface FreeTalkScores {
  responseSpeed: number; // 대답 속도
  pronunciation: number; // 발음
  application: number; // 응용력
  vocabulary: number; // 단어 선택
  accent: number; // 엑센트
}

export interface FreeTalkReport {
  id: string;
  studentId: string;
  date: string;
  difficulty: 'easy' | 'normal' | 'hard';
  turnCount: number;
  avgResponseSec: number;
  scores: FreeTalkScores;
  overallScore: number;
  previousOverallScore?: number;
  summaryComment: string;
  messages: { sender: 'ai' | 'student'; text: string }[];
  sentToParent: boolean;
  sentToParentAt?: string;
  createdAt: string;
}

export type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface ShadowingSchedule {
  studentId: string;
  /** Map of weekday -> up to 3 "HH:mm" strings (24h KST) */
  days: Partial<Record<WeekdayKey, string[]>>;
  updatedAt: string;
}

export interface ScheduleNotification {
  id: string;
  studentId: string;
  targetRole: 'student' | 'parent';
  type: 'initial' | 'reminder_10m' | 'parent_incomplete';
  date: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface ClassNote {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  title: string;
  htmlContent: string;
  sentToStudent: boolean;
  sentToParent: boolean;
  updatedAt: string;
}

export type CurriculumSeries = 'leeyoungji' | 'chatter' | 'travel' | 'toeic_speaking';

export interface CurriculumLesson {
  id: string;
  series?: CurriculumSeries;
  order: number;
  book: 1 | 2 | 3;
  chapterNum: number;
  chapterTitle: string;
  unitNum: number;
  pattern: string;
  units?: {
    unitNum: number;
    pattern: string;
    tip?: string;
    sentences: string[];
    koreanSentences?: string[];
  }[];
  sentences: string[];
  koreanSentences?: string[];
}

export interface StudentCurriculumProgress {
  studentId: string;
  series?: CurriculumSeries;
  currentLessonId: string;
  completedLessonIds: string[];
  updatedAt: string;
}

export interface PushSubscriptionRecord {
  id: string;
  userId: string;
  role: 'student' | 'parent';
  studentId: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  createdAt: string;
}

export interface AppDatabase {
  users: UserAccount[];
  assignments: Assignment[];
  /** studentId -> array of YYYY-MM-DD dates completed */
  missionDays: Record<string, string[]>;
  coupons: RewardCoupon[];
  progressNotes: ProgressNote[];
  freeTalkReports?: FreeTalkReport[];
  shadowingSchedules?: Record<string, ShadowingSchedule>;
  scheduleNotifications?: ScheduleNotification[];
  classNotes?: ClassNote[];
  studentCurriculum?: Record<string, StudentCurriculumProgress>;
  pushSubscriptions?: PushSubscriptionRecord[];
  /** studentId -> remaining homework free pass count */
  freePasses?: Record<string, number>;
  /** studentId -> array of YYYY-MM-DD dates marked complete via free pass */
  freePassUsedDays?: Record<string, string[]>;
  /** Opened 10/20/30-day random boxes */
  openedRandomBoxes?: RandomBoxRecord[];
  /** studentId -> focus-practice (weak) sentences bank for smart review */
  weakSentences?: Record<string, WeakSentenceRecord[]>;
}

export interface SessionUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  academyId?: string;
  academyName?: string;
  studentId?: string;
  grade?: string;
}
