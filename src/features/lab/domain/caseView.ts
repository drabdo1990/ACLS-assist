/**
 * Pure presentation helpers for the skills-lab case list and editor.
 */
import type { Course, LabCase } from './case';
import { safeHttpsUrl } from './links';

export type CourseFilter = 'ALL' | Course;

/** True only for a starter-case copy that the instructor has not ticked as reviewed. */
export function isUnreviewed(c: Pick<LabCase, 'templateId' | 'reviewedAt'>): boolean {
  return c.templateId !== null && c.reviewedAt === null;
}

export function filterCases(cases: readonly LabCase[], filter: CourseFilter): LabCase[] {
  if (filter === 'ALL') return [...cases];
  return cases.filter((c) => c.course === filter);
}

/** The instructor's weight for a PALS case, or null. Shown in the prebrief and runner; never in the debrief text. */
export function caseWeight(c: Pick<LabCase, 'course' | 'weightKg'>): number | null {
  return c.course === 'PALS' ? c.weightKg : null;
}

/** Drops blank list rows so the editor never saves empty objectives, prebrief items or questions. */
export function dropBlankItems(items: readonly string[]): string[] {
  return items.filter((item) => item.trim() !== '');
}

/** True when a resource row's URL fails the https-only link rule. */
export function isResourceUrlInvalid(url: string): boolean {
  return safeHttpsUrl(url) === null;
}
