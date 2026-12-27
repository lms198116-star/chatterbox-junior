import curriculumData from '@/data/curriculum.json';
import { CHATTER_BOOK_1, type ChatterDayRaw } from '@/data/chatter-book1';
import { CHATTER_BOOK_2 } from '@/data/chatter-book2';
import { CHATTER_BOOK_3 } from '@/data/chatter-book3';
import { TRAVEL_BOOK_1 } from '@/data/travel-book1';
import { TOEIC_SPEAKING_BOOK_1 } from '@/data/toeic-speaking-book1';
import type { CurriculumLesson, CurriculumSeries } from './types';

function buildPatternLessons(
  series: CurriculumSeries,
  idPrefix: string,
  book: 1 | 2 | 3,
  days: ChatterDayRaw[],
  startOrder: number,
): CurriculumLesson[] {
  return days.map((d, idx) => {
    const units = d.patterns.map(([num, title, tip, pairs]) => ({
      unitNum: num,
      pattern: title,
      tip,
      sentences: pairs.map(([en]) => en),
      koreanSentences: pairs.map(([, ko]) => ko),
    }));
    const firstNum = d.patterns[0]?.[0] ?? 1;
    const lastNum = d.patterns[d.patterns.length - 1]?.[0] ?? firstNum;
    return {
      id: `${idPrefix}-b${book}-d${String(d.day).padStart(2, '0')}`,
      series,
      order: startOrder + idx,
      book,
      chapterNum: d.week,
      chapterTitle: `WEEK ${d.week} · DAY ${d.day} (${d.topic})`,
      unitNum: d.day,
      pattern: `${d.subtitle} · 패턴 ${firstNum}~${lastNum}`,
      units,
      sentences: units.flatMap((u) => u.sentences),
      koreanSentences: units.flatMap((u) => u.koreanSentences || []),
    };
  });
}

const leeBookDayCounters: Record<number, number> = { 1: 0, 2: 0, 3: 0 };

export const LEEYOUNGJI_LESSONS: CurriculumLesson[] = (
  curriculumData as CurriculumLesson[]
).map((l) => {
  const day = (leeBookDayCounters[l.book] = (leeBookDayCounters[l.book] || 0) + 1);
  const week = Math.ceil(day / 2);
  const cleanTopic = l.chapterTitle
    .replace(/^(?:chapter|ch)\s*\d+\s*[).:\-]?\s*/i, '')
    .trim();
  return {
    ...l,
    series: 'leeyoungji',
    chapterTitle: `WEEK ${week} · DAY ${day} (${cleanTopic || l.chapterTitle})`,
  };
});

export const CHATTER_LESSONS: CurriculumLesson[] = [
  ...buildPatternLessons('chatter', 'ch', 1, CHATTER_BOOK_1, 1),
  ...buildPatternLessons('chatter', 'ch', 2, CHATTER_BOOK_2, 1 + CHATTER_BOOK_1.length),
  ...buildPatternLessons(
    'chatter',
    'ch',
    3,
    CHATTER_BOOK_3,
    1 + CHATTER_BOOK_1.length + CHATTER_BOOK_2.length,
  ),
];

export const TRAVEL_LESSONS: CurriculumLesson[] = buildPatternLessons(
  'travel',
  'tr',
  1,
  TRAVEL_BOOK_1,
  1,
);

export const TOEIC_SPEAKING_LESSONS: CurriculumLesson[] = buildPatternLessons(
  'toeic_speaking',
  'ts',
  1,
  TOEIC_SPEAKING_BOOK_1,
  1,
);

export const CURRICULUM_LESSONS: CurriculumLesson[] = [
  ...LEEYOUNGJI_LESSONS,
  ...CHATTER_LESSONS,
  ...TRAVEL_LESSONS,
  ...TOEIC_SPEAKING_LESSONS,
];

export function getLessonsBySeries(series: CurriculumSeries): CurriculumLesson[] {
  if (series === 'chatter') return CHATTER_LESSONS;
  if (series === 'travel') return TRAVEL_LESSONS;
  if (series === 'toeic_speaking') return TOEIC_SPEAKING_LESSONS;
  return LEEYOUNGJI_LESSONS;
}

export function getLessonById(id: string): CurriculumLesson | undefined {
  return CURRICULUM_LESSONS.find((l) => l.id === id);
}

export function getLessonNeighbors(lessonId: string): {
  current: CurriculumLesson;
  prev: CurriculumLesson | null;
  next: CurriculumLesson | null;
} {
  const found = getLessonById(lessonId) || LEEYOUNGJI_LESSONS[0];
  const seriesList = getLessonsBySeries(found.series || 'leeyoungji');
  const idx = seriesList.findIndex((l) => l.id === found.id);
  const safeIdx = idx >= 0 ? idx : 0;
  return {
    current: seriesList[safeIdx],
    prev: safeIdx > 0 ? seriesList[safeIdx - 1] : null,
    next: safeIdx < seriesList.length - 1 ? seriesList[safeIdx + 1] : null,
  };
}
