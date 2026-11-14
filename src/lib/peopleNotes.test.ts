import { describe, expect, it } from 'vitest';
import { joinPeopleLines, notesWithoutPeople, parsePeople, personAsHost, splitPeopleLines } from './peopleNotes';

const PADDA = `CHANNEL TYPE: Founder-led (physician-founder, single on-camera host)

WHAT'S GOOD
• Dr. Gurpreet Singh Padda, MD, MBA, MHP, founder of Padda Institute (pain medicine), is the host in every video
• Heavy, consistent output: 22 chapters of "The Pained Brain" series (about 9 min each) posted in the last month
• Gap: only 70 subs and most videos get 15-90 views, so distribution and packaging are weak, not output

MAIL ANGLE
• Address Dr. Padda directly as the founder; open on finishing 22 chapters in a month
• Pitch cutting each chapter into short clips so patients find the series`;

describe('parsePeople', () => {
  it('reads the PEOPLE line', () => {
    expect(parsePeople('PEOPLE: Kison Patel – Founder', 'M&A Science')).toEqual([
      { name: 'Kison Patel', title: 'Founder', first: 'Kison', last: 'Patel', named: true },
    ]);
  });

  it('reads several people and a hyphen as the separator', () => {
    const p = parsePeople('PEOPLE: Jane Rivera – Founder; Sam Ortiz - Co-founder; Dana Wu – CMO');
    expect(p.map((x) => `${x.name}|${x.title}`)).toEqual(['Jane Rivera|Founder', 'Sam Ortiz|Co-founder', 'Dana Wu|CMO']);
  });

  it('handles a role with no name, and nobody', () => {
    expect(parsePeople('PEOPLE: Name not shown – Founder')).toEqual([{ name: '', title: 'Founder', first: '', last: '', named: false }]);
    expect(parsePeople('PEOPLE: none\nHOST: Daniel Reyes, Founder, Acme')).toEqual([]);
  });

  it("finds Dr. Gurpreet Singh Padda in the body of an older note (the CHANNEL TYPE line has no name)", () => {
    const [p, ...rest] = parsePeople(PADDA, 'Padda Institute');
    expect(rest).toEqual([]);
    expect(p).toEqual({ name: 'Dr. Gurpreet Singh Padda', title: 'Founder', first: 'Gurpreet', last: 'Padda', named: true });
  });

  it("reads the review skill's HOST line", () => {
    const [p] = parsePeople('CHANNEL TYPE: Founder-led\nHOST: Daniel Reyes, Founder & CEO, Northbeam Logistics\nHOST SOURCE: About tab');
    expect(p).toMatchObject({ name: 'Daniel Reyes', title: 'Founder & CEO', first: 'Daniel', last: 'Reyes' });
  });

  it('skips credentials when picking the designation', () => {
    const [p] = parsePeople('HOST: Dr. Jane Roe, MD, MBA, Founder, Roe Clinic');
    expect(p).toMatchObject({ name: 'Dr. Jane Roe', title: 'Founder' });
  });

  it('reads an unconfirmed HOST line', () => {
    const [p] = parsePeople('HOST: not confirmed (first name "Daniel" from intro, appears to be the founder)');
    expect(p).toMatchObject({ name: 'Daniel', title: 'Founder', named: true });
  });

  it('reads the older structured HOST line and several hosts', () => {
    const people = parsePeople('HOST: Founder · Mike Canet, Ryan Herbert · confirmed');
    expect(people.map((x) => x.name)).toEqual(['Mike Canet', 'Ryan Herbert']);
  });

  it('is empty when the notes name nobody', () => {
    expect(parsePeople('')).toEqual([]);
    expect(parsePeople("WHAT'S GOOD\n• Weekly show\n• Gap: few views")).toEqual([]);
  });

  it('keeps "de la Cruz" together and drops middle names for the search', () => {
    const [p] = parsePeople('PEOPLE: Mary Ann de la Cruz – Founder');
    expect([p.first, p.last]).toEqual(['Mary', 'de la Cruz']);
  });
});

describe('personAsHost', () => {
  it('gives the Find email window first + surname and the title', () => {
    const [p] = parsePeople(PADDA, 'Padda Institute');
    expect(personAsHost(p)).toMatchObject({ kind: 'founder', name: 'Gurpreet Padda', title: 'Founder', confidence: 'confirmed' });
  });
});

describe('notesWithoutPeople', () => {
  it('removes people lines and lines about the named host, keeps the research', () => {
    const people = parsePeople(PADDA, 'Padda Institute');
    const out = notesWithoutPeople(PADDA, people);
    expect(out).not.toMatch(/CHANNEL TYPE/);
    expect(out).not.toMatch(/Gurpreet/);
    expect(out).not.toMatch(/Address Dr\. Padda/);
    expect(out).toMatch(/Heavy, consistent output/);
    expect(out).toMatch(/Gap: only 70 subs/);
    expect(out).toMatch(/Pitch cutting each chapter/);
  });

  it('drops WEBSITE and LINKEDIN lines for the one-line preview only', () => {
    const notes = 'PEOPLE: A B – Founder\nWEBSITE: https://x.com\nLINKEDIN: https://l.com\n• Gap: few views';
    expect(notesWithoutPeople(notes, [], true)).toBe('• Gap: few views');
    expect(notesWithoutPeople(notes, [], false)).toContain('WEBSITE:');
  });
});

describe('splitPeopleLines / joinPeopleLines', () => {
  it('sets the top lines aside and puts them back exactly', () => {
    const { visible, hidden } = splitPeopleLines(PADDA);
    expect(hidden).toBe('CHANNEL TYPE: Founder-led (physician-founder, single on-camera host)');
    expect(visible.startsWith("WHAT'S GOOD")).toBe(true);
    expect(joinPeopleLines(hidden, visible)).toBe(PADDA);
  });

  it('works with nothing to hide, or nothing else', () => {
    expect(joinPeopleLines('', 'text')).toBe('text');
    expect(joinPeopleLines('PEOPLE: A – Founder', '  ')).toBe('PEOPLE: A – Founder');
  });
});
