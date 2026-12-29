import type { MessageKey } from '../../../domain/i18n/en';
import type { Course } from '../domain/case';

/** A reading or video link in a track guide. Titles, publishers and URLs are data, not translated. */
export interface TrackLink {
  id: string;
  titleKey: MessageKey | null;
  title: string;
  source: string;
  url: string;
  note: string;
  needsInternet: true;
}

export interface TrackGuide {
  course: Course;
  /** What to assess. */
  assessKeys: MessageKey[];
  /** How to run the lab: before, during, after. */
  runKeys: MessageKey[];
  /** AHA 2025 guideline parts and the SHA courses page. */
  references: TrackLink[];
  /** Publisher-named videos; opened in a new tab, never embedded. */
  videos: TrackLink[];
}

/** Shown on the guide screen. Update it when the links are rechecked. */
export const TRACK_LAST_CHECKED = '2026-12-11';

const link = (id: string, title: string, source: string, url: string, note: string): TrackLink => ({
  id,
  titleKey: null,
  title,
  source,
  url,
  note,
  needsInternet: true,
});
const ref = link;
const video = link;

const RUN_KEYS: MessageKey[] = ['lab.guide.run.before', 'lab.guide.run.during', 'lab.guide.run.after'];

export const TRACK_GUIDES: Record<Course, TrackGuide> = {
  BLS: {
    course: 'BLS',
    assessKeys: ['lab.guide.bls.assess1', 'lab.guide.bls.assess2'],
    runKeys: RUN_KEYS,
    references: [
    ref('bls-aha-p6', 'Part 6: Pediatric basic life support', 'American Heart Association (AHA), 2025 Guidelines', 'https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/pediatric-basic-life-support', 'Guideline text'),
    ref('bls-aha-p7', 'Part 7: Adult basic life support', 'American Heart Association (AHA), 2025 Guidelines', 'https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-basic-life-support-', 'Guideline text'),
    ref('bls-sha', 'SHA life support courses', 'Saudi Heart Association (SHA)', 'https://shacpr.org.sa/Course/Index', 'Lists the SHA BLS, ACLS and PALS provider courses; names no guideline edition'),
    ],
    videos: [
    video('bls-adult-cpr', 'Adult CPR', 'ProTrainings', 'https://www.protrainings.com/courses/cpr/adults/videos/adult-cpr-profa', 'Rescuer position and compression quality before the adult station'),
    video('bls-adult-aed', 'Adult AED', 'ProTrainings', 'https://www.protrainings.com/courses/cpr/adults/videos/adult-aed-profa', 'AED steps and calling "clear"'),
    video('bls-child-cpr', 'Child CPR', 'ProTrainings', 'https://www.protrainings.com/courses/cpr-first-aid/all-ages/videos/child-cpr-profa', 'One-hand vs two-hand compressions by child size'),
    video('bls-infant-cpr', 'Infant CPR', 'ProTrainings', 'https://app.protrainings.com/training_video/infant-cpr', 'Two-thumb encircling, with the heel of one hand as the alternative'),
    ],
  },
  ACLS: {
    course: 'ACLS',
    assessKeys: ['lab.guide.acls.assess1', 'lab.guide.acls.assess2'],
    runKeys: RUN_KEYS,
    references: [
    ref('acls-aha-p9', 'Part 9: Adult advanced life support', 'American Heart Association (AHA), 2025 Guidelines', 'https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-advanced-life-support', 'Guideline text'),
    ref('acls-aha-p11', 'Part 11: Post-cardiac arrest care', 'American Heart Association (AHA), 2025 Guidelines', 'https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/post-cardiac-arrest-care', 'Guideline text'),
    ref('acls-sha', 'SHA life support courses', 'Saudi Heart Association (SHA)', 'https://shacpr.org.sa/Course/Index', 'Lists the SHA BLS, ACLS and PALS provider courses; names no guideline edition'),
    ],
    videos: [
    video('acls-team-roles-and-responsibilities', 'Team roles and responsibilities', 'ProTrainings', 'https://www.protrainings.com/courses/acls/certification/videos/overview-and-team-roles-and-responsibilities', 'Role assignment in the prebrief'),
    video('acls-effective-communication', 'Effective communication', 'ProTrainings', 'https://www.protrainings.com/courses/acls/certification/videos/effective-communication', 'Closed-loop communication'),
    video('acls-high-performance-cpr', 'High-performance CPR', 'ProTrainings', 'https://www.protrainings.com/courses/acls/certification/videos/high-performance-cpr-2025', 'CPR pauses and compressor switches'),
    video('acls-vf-arrest-teaching-case', 'VF arrest teaching case', 'ProTrainings', 'https://www.protrainings.com/courses/acls/certification/videos/pulseless-arrest-v-fib-teaching-2025', 'VF/pVT starter case'),
    video('acls-pea-teaching-case', 'PEA teaching case', 'ProTrainings', 'https://www.protrainings.com/courses/acls/certification/videos/pulseless-electrical-activity-teaching-2025', 'PEA starter case'),
    video('acls-bradycardia-teaching-case', 'Bradycardia teaching case', 'ProTrainings', 'https://www.protrainings.com/courses/acls/certification/videos/bradycardia-teaching-2025', 'Bradycardia starter case'),
    video('acls-tachycardia-teaching-case', 'Tachycardia teaching case', 'ProTrainings', 'https://www.protrainings.com/courses/acls/certification/videos/tachycardia-teaching-2025', 'Tachycardia starter case'),
    video('acls-post-cardiac-arrest-care', 'Post-cardiac arrest care', 'ProTrainings', 'https://www.protrainings.com/courses/acls/certification/videos/post-cardiac-arrest-care', 'First hour after ROSC'),
    video('acls-megacode-teaching', 'Megacode teaching', 'ProTrainings', 'https://www.protrainings.com/courses/acls/certification/videos/megacode-teaching-2025', 'Whole-team run-through'),
    video('acls-code-blue-in-the-or', 'Code Blue in the OR', 'UAB Office of Interprofessional Simulation', 'https://www.uab.edu/simulation/news/code-blue-in-the-or-video', 'Who leads and where people stand in an OR arrest; not for drug timing'),
    ],
  },
  PALS: {
    course: 'PALS',
    assessKeys: ['lab.guide.pals.assess1', 'lab.guide.pals.assess2'],
    runKeys: RUN_KEYS,
    references: [
    ref('pals-aha-p8', 'Part 8: Pediatric advanced life support', 'American Heart Association (AHA), 2025 Guidelines', 'https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/pediatric-advanced-life-support', 'Guideline text'),
    ref('pals-aha-p11', 'Part 11: Post-cardiac arrest care', 'American Heart Association (AHA), 2025 Guidelines', 'https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/post-cardiac-arrest-care', 'Guideline text'),
    ref('pals-sha', 'SHA life support courses', 'Saudi Heart Association (SHA)', 'https://shacpr.org.sa/Course/Index', 'Lists the SHA BLS, ACLS and PALS provider courses; names no guideline edition'),
    ],
    videos: [
    video('pals-ill-or-injured-child-systematic-approach', 'Ill or injured child, systematic approach', 'ProTrainings', 'https://www.protrainings.com/courses/pals/certification/videos/ill-or-injured-child-systematic-approach', 'Before the respiratory distress case'),
    video('pals-respiratory-distress-upper-airway', 'Respiratory distress, upper airway', 'ProTrainings', 'https://www.protrainings.com/courses/pals/certification/videos/what-is-respiratory-distress-upper-airway-pals', 'Respiratory distress case'),
    video('pals-respiratory-distress-lower-airway', 'Respiratory distress, lower airway', 'ProTrainings', 'https://www.protrainings.com/courses/pals/certification/videos/what-is-respiratory-distress-lower-airway', 'Respiratory distress case'),
    video('pals-what-is-shock', 'What is shock?', 'ProTrainings', 'https://www.protrainings.com/courses/pals/certification/videos/what-is-shock-pals', 'Hypovolaemic shock case'),
    video('pals-pediatric-bradycardia', 'Pediatric bradycardia', 'ProTrainings', 'https://www.protrainings.com/courses/pals/certification/videos/bradycardia-pals', 'Bradycardia before arrest'),
    video('pals-pediatric-svt', 'Pediatric SVT', 'ProTrainings', 'https://www.protrainings.com/courses/pals/certification/videos/supraventricular-tachycardia-pals', 'Pediatric tachycardia'),
    video('pals-rosc-and-post-arrest-care', 'ROSC and post-arrest care', 'ProTrainings', 'https://www.protrainings.com/courses/pals/certification/videos/rosc-and-post-cardiac-arrest-care', 'After the pediatric arrest case'),
    video('pals-pals-megacode-scenario-1', 'PALS Megacode Scenario 1', 'ACLS Certification Association', 'https://vimeo.com/1099841475', 'A video case to pause and discuss; not a full-team demonstration'),
    ],
  },
};
