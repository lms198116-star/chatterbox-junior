import curriculumData from '@/data/curriculum.json';
import type { CurriculumLesson } from './types';

export const CURRICULUM_LESSONS = curriculumData as CurriculumLesson[];

export function getLessonById(id: string): CurriculumLesson | undefined {
  return CURRICULUM_LESSONS.find((l) => l.id === id);
}

export function getLessonNeighbors(lessonId: string): {
  current: CurriculumLesson;
  prev: CurriculumLesson | null;
  next: CurriculumLesson | null;
} {
  const idx = CURRICULUM_LESSONS.findIndex((l) => l.id === lessonId);
  const safeIdx = idx >= 0 ? idx : 0;
  return {
    current: CURRICULUM_LESSONS[safeIdx],
    prev: safeIdx > 0 ? CURRICULUM_LESSONS[safeIdx - 1] : null,
    next: safeIdx < CURRICULUM_LESSONS.length - 1 ? CURRICULUM_LESSONS[safeIdx + 1] : null,
  };
}
