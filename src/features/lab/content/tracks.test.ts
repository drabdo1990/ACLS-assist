import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { TRACK_GUIDES, TRACK_LAST_CHECKED, type TrackLink } from './tracks';
import { COURSES } from '../domain/case';
import { safeHttpsUrl } from '../domain/links';
import { EN } from '../../../domain/i18n/en';
import { AR } from '../../../domain/i18n/ar';

const SPEC = fs.readFileSync(
  path.resolve(__dirname, '../../../../docs/superpowers/specs/2026-12-11-simulation-lab-v2-design.md'),
  'utf8',
);

/** The 22-row video table in the spec: | Track | [Title](url) | Publisher | Use it for | */
function specVideos() {
  const section = SPEC.split('### Video links')[1].split('How I checked them')[0];
  const rows: { course: string; title: string; url: string; source: string; note: string }[] = [];
  for (const line of section.split(/\r?\n/)) {
    const m = line.match(/^\| (BLS|ACLS|PALS) \| \[(.+?)\]\((https:\/\/[^)]+)\) \| (.+?) \| (.+?) \|$/);
    if (m) rows.push({ course: m[1], title: m[2], url: m[3], source: m[4], note: m[5] });
  }
  return rows;
}

const allVideos = COURSES.flatMap((c) => TRACK_GUIDES[c].videos.map((v) => ({ course: c, ...v })));
const allLinks: TrackLink[] = COURSES.flatMap((c) => [...TRACK_GUIDES[c].references, ...TRACK_GUIDES[c].videos]);

describe('track guide data', () => {
  it('has a guide for each course, tagged with its own course', () => {
    for (const c of COURSES) expect(TRACK_GUIDES[c].course).toBe(c);
  });

  it('shows when the links were last checked', () => {
    expect(TRACK_LAST_CHECKED).toBe('2026-12-11');
  });

  it('every link is https, passes the shared link check and needs internet', () => {
    for (const l of allLinks) {
      expect(safeHttpsUrl(l.url), l.id).toBe(l.url);
      expect(l.needsInternet, l.id).toBe(true);
    }
  });

  it('link ids are unique across all guides', () => {
    const ids = allLinks.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('link ids fit the case-model id limit, so a case can reuse any of them as a resource id', () => {
    for (const l of allLinks) expect(l.id, l.id).toMatch(/^[A-Za-z0-9_-]{1,40}$/);
  });

  it('every link names its publisher, and every video says what to use it for', () => {
    for (const l of allLinks) expect(l.source.trim(), l.id).not.toBe('');
    for (const v of allVideos) expect(v.note.trim(), v.id).not.toBe('');
  });
});

describe('guide prose keys', () => {
  it('every assess and run key exists in English and Arabic', () => {
    for (const c of COURSES) {
      const g = TRACK_GUIDES[c];
      expect(g.assessKeys.length, c).toBeGreaterThan(0);
      expect(g.runKeys.length, c).toBeGreaterThan(0);
      for (const key of [...g.assessKeys, ...g.runKeys]) {
        expect(EN[key], key).toBeTruthy();
        expect(AR[key], key).toBeTruthy();
      }
    }
  });

  it('every new Arabic guide string carries the clinician-review draft marker', () => {
    const lines = fs.readFileSync(path.resolve(__dirname, '../../../domain/i18n/ar.ts'), 'utf8').split('\n');
    const keys = COURSES.flatMap((c) => [...TRACK_GUIDES[c].assessKeys, ...TRACK_GUIDES[c].runKeys]);
    for (const key of new Set(keys)) {
      const i = lines.findIndex((l) => l.includes(`'${key}'`));
      expect(i, key).toBeGreaterThanOrEqual(0);
      expect(`${lines[i]}\n${lines[i + 1] ?? ''}`, key).toContain('// draft — clinician review required');
    }
  });

  it('the BLS guide says two-finger infant compressions were removed', () => {
    const text = TRACK_GUIDES.BLS.assessKeys.map((k) => EN[k]).join(' ');
    expect(text).toMatch(/two-finger/i);
    expect(text).toMatch(/two-thumb/i);
  });
});

describe('references', () => {
  it('each course cites both the AHA 2025 guidelines and the SHA course', () => {
    for (const c of COURSES) {
      const refs = TRACK_GUIDES[c].references;
      expect(refs.some((r) => /AHA/.test(r.source)), `${c} AHA`).toBe(true);
      expect(refs.some((r) => /SHA/.test(r.source) && !/AHA/.test(r.source)), `${c} SHA`).toBe(true);
    }
  });

  it('every reference URL appears in the spec', () => {
    for (const c of COURSES) for (const r of TRACK_GUIDES[c].references) expect(SPEC, r.id).toContain(r.url);
  });
});

describe('videos match the spec table exactly', () => {
  const spec = specVideos();

  it('the spec table has 22 rows and the data has the same 22', () => {
    expect(spec).toHaveLength(22);
    expect(allVideos).toHaveLength(22);
  });

  it('no video added or dropped: course, title, publisher, URL and use match row for row', () => {
    expect(allVideos.map((v) => ({ course: v.course, title: v.title, url: v.url, source: v.source, note: v.note }))).toEqual(
      spec,
    );
  });

  it('the PALS-course infant CPR video (two-finger technique) is not listed', () => {
    for (const v of allVideos) expect(v.url).not.toMatch(/pals.*infant|infant.*pals/i);
  });
});
