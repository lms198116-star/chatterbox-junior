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
  const flatPatterns = days.flatMap((d) =>
    d.patterns.map((p) => ({
      topic: d.topic,
      subtitle: d.subtitle,
      num: p[0],
      title: p[1],
      tip: p[2],
      pairs: p[3],
    })),
  );

  // Split 128 patterns into 20 days of 6 patterns + final 2 days of 4 + 4 patterns (22 days / 11 weeks)
  const chunks: (typeof flatPatterns)[] = [];
  let cursor = 0;
  while (cursor < flatPatterns.length) {
    const remaining = flatPatterns.length - cursor;
    const size = remaining === 8 ? 4 : Math.min(6, remaining);
    chunks.push(flatPatterns.slice(cursor, cursor + size));
    cursor += size;
  }

  return chunks.map((chunk, idx) => {
    const day = idx + 1;
    const week = Math.ceil(day / 2);
    const units = chunk.map((p) => ({
      unitNum: p.num,
      pattern: p.title,
      tip: p.tip,
      sentences: p.pairs.map(([en]) => en),
      koreanSentences: p.pairs.map(([, ko]) => ko),
    }));
    const firstNum = chunk[0]?.num ?? 1;
    const lastNum = chunk[chunk.length - 1]?.num ?? firstNum;
    const uniqueTopics = Array.from(new Set(chunk.map((p) => p.topic)));
    const topicLabel = uniqueTopics.join(' · ');
    const uniqueSubtitles = Array.from(new Set(chunk.map((p) => p.subtitle)));
    const subtitleLabel = uniqueSubtitles[0] || '';

    return {
      id: `${idPrefix}-b${book}-d${String(day).padStart(2, '0')}`,
      series,
      order: startOrder + idx,
      book,
      chapterNum: week,
      chapterTitle: `WEEK ${week} · DAY ${day} (${topicLabel})`,
      unitNum: day,
      pattern: `${subtitleLabel} · 패턴 ${firstNum}~${lastNum}`,
      units,
      sentences: units.flatMap((u) => u.sentences),
      koreanSentences: units.flatMap((u) => u.koreanSentences || []),
    };
  });
}

function cleanLeeTopic(title: string): string {
  return title.replace(/^(?:chapter|ch)\s*\d+\s*[).:\-]?\s*/i, '').trim() || title;
}

function countWords(sentences: string[]): number {
  return sentences.reduce(
    (sum, s) => sum + s.trim().split(/\s+/).filter(Boolean).length,
    0,
  );
}

function buildLeeYoungjiLessons(raw: CurriculumLesson[]): CurriculumLesson[] {
  const MAX_SENTENCES = 20;
  const MAX_SHORT_SENTENCES = 30;
  const MAX_SHORT_WORDS = 130;
  const result: CurriculumLesson[] = [];
  let globalOrder = 0;

  for (const book of [1, 2, 3] as const) {
    const bookItems = raw.filter((l) => l.book === book);
    const mergedGroups: CurriculumLesson[][] = [];

    for (const item of bookItems) {
      const lastGroup = mergedGroups[mergedGroups.length - 1];
      if (lastGroup) {
        const lastSentences = lastGroup.reduce((sum, g) => sum + g.sentences.length, 0);
        const lastWords = lastGroup.reduce((sum, g) => sum + countWords(g.sentences), 0);
        const nextSentences = lastSentences + item.sentences.length;
        const nextWords = lastWords + countWords(item.sentences);

        if (
          (nextWords <= MAX_SHORT_WORDS && nextSentences <= MAX_SHORT_SENTENCES) ||
          nextSentences <= MAX_SENTENCES
        ) {
          lastGroup.push(item);
          continue;
        }
      }
      mergedGroups.push([item]);
    }

    mergedGroups.forEach((group, idx) => {
      const day = idx + 1;
      const week = Math.ceil(day / 2);
      const first = group[0];
      const topics = Array.from(new Set(group.map((g) => cleanLeeTopic(g.chapterTitle))));
      const topicLabel = topics.join(' · ');

      const combinedUnits = group.flatMap((g) =>
        g.units && g.units.length > 0
          ? g.units
          : [{ unitNum: g.unitNum, pattern: g.pattern, sentences: g.sentences }],
      );
      const combinedSentences = combinedUnits.flatMap((u) => u.sentences);

      const patternSummary =
        group.length === 1
          ? first.pattern
          : combinedUnits
              .map((u) => u.pattern)
              .filter(Boolean)
              .slice(0, 6)
              .join(' · ') + (combinedUnits.length > 6 ? ' 외' : '');

      result.push({
        id: first.id,
        series: 'leeyoungji',
        order: globalOrder++,
        book,
        chapterNum: week,
        chapterTitle: `WEEK ${week} · DAY ${day} (${topicLabel})`,
        unitNum: day,
        pattern: patternSummary,
        units: combinedUnits,
        sentences: combinedSentences,
      });
    });
  }

  return result;
}

export const LEEYOUNGJI_LESSONS: CurriculumLesson[] = buildLeeYoungjiLessons(
  curriculumData as CurriculumLesson[],
);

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
