import curriculumData from '@/data/curriculum.json';
import { CHATTER_BOOK_1, type ChatterDayRaw } from '@/data/chatter-book1';
import { CHATTER_BOOK_2 } from '@/data/chatter-book2';
import { CHATTER_BOOK_3 } from '@/data/chatter-book3';
import type { CurriculumLesson, CurriculumSeries } from './types';

function buildChatterLessons(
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
      id: `ch-b${book}-d${String(d.day).padStart(2, '0')}`,
      series: 'chatter',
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

export const LEEYOUNGJI_LESSONS: CurriculumLesson[] = (
  curriculumData as CurriculumLesson[]
).map((l) => ({ ...l, series: 'leeyoungji' }));

export const CHATTER_LESSONS: CurriculumLesson[] = [
  ...buildChatterLessons(1, CHATTER_BOOK_1, 1),
  ...buildChatterLessons(2, CHATTER_BOOK_2, 1 + CHATTER_BOOK_1.length),
  ...buildChatterLessons(3, CHATTER_BOOK_3, 1 + CHATTER_BOOK_1.length + CHATTER_BOOK_2.length),
];

export const CURRICULUM_LESSONS: CurriculumLesson[] = [
  ...LEEYOUNGJI_LESSONS,
  ...CHATTER_LESSONS,
];

export function getLessonsBySeries(series: CurriculumSeries): CurriculumLesson[] {
  return series === 'chatter' ? CHATTER_LESSONS : LEEYOUNGJI_LESSONS;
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
