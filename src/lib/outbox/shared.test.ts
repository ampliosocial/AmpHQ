import { describe, expect, it } from 'vitest';
import { emailColumns, missingParts, outboxExportRows, OUTBOX_EXPORT_HEADINGS, parseOutboxPaste, splitName, statusFor, toFull } from './shared';

const five = (p: string) => [1, 2, 3, 4, 5].map((n) => `${p}${n}`);

describe('statusFor', () => {
  it('is written only when all ten parts are filled', () => {
    expect(statusFor(five('s'), five('b'), 'new')).toBe('written');
    expect(statusFor(five('s'), ['b1', 'b2', '', 'b4', 'b5'], 'new')).toBe('new');
  });
  it('keeps approval while complete, drops it when a part is emptied', () => {
    expect(statusFor(five('s'), five('b'), 'approved')).toBe('approved');
    expect(statusFor(['', ...five('s').slice(1)], five('b'), 'approved')).toBe('new');
  });
  it('names what is missing', () => {
    expect(missingParts(['a', '', 'c', 'd', 'e'], five('b').slice(0, 4))).toEqual(['Subject 2', 'Email 5']);
  });
});

describe('splitName', () => {
  it('drops titles and middle names', () => expect(splitName('Dr. Daniel J. Reyes')).toEqual({ first: 'Daniel', last: 'Reyes' }));
  it('handles one name', () => expect(splitName('Prince')).toEqual({ first: 'Prince', last: '' }));
});

describe('emailColumns and toFull', () => {
  it('round-trips subjects and bodies', () => {
    const cols = emailColumns(five('s'), five('b'));
    expect(cols.subject_3).toBe('s3');
    const p = toFull({ id: 'x', status: 'written', notes: 'n', ...cols });
    expect(p.subjects).toEqual(five('s'));
    expect(p.bodies[4]).toBe('b5');
  });
});

describe('export and paste', () => {
  it('export rows line up with the headings', () => {
    const p = toFull({ id: 'x', company: 'Acme', email: 'a@acme.com', status: 'approved', notes: 'MAIL ANGLE: Shorts', ...emailColumns(five('s'), five('b')) });
    const row = outboxExportRows([p])[0];
    expect(row).toHaveLength(OUTBOX_EXPORT_HEADINGS.length);
    expect(row[OUTBOX_EXPORT_HEADINGS.indexOf('Notes')]).toBe('MAIL ANGLE: Shorts');
    expect(row[OUTBOX_EXPORT_HEADINGS.indexOf('Email')]).toBe('a@acme.com');
    expect(row[OUTBOX_EXPORT_HEADINGS.indexOf('Email 5')]).toBe('b5');
    expect(row[OUTBOX_EXPORT_HEADINGS.indexOf('Status')]).toBe('Approved');
  });
  it('reads the export format back, telling the address from Email 1', () => {
    const text = ['Company\tEmail\tSubject 1\tEmail 1\tSubject 5\tEmail 5', 'Acme\tA@Acme.com\tHi\tHello there\tBye\tLast one'].join('\n');
    expect(parseOutboxPaste(text)).toEqual([{ email: 'a@acme.com', subjects: ['Hi', '', '', '', 'Bye'], bodies: ['Hello there', '', '', '', 'Last one'] }]);
  });
  it('reads quoted multi-line bodies from a CSV', () => {
    const text = 'email,subject 1,body 1\nx@y.com,Hi,"Line one\nLine two"';
    expect(parseOutboxPaste(text)[0].bodies[0]).toBe('Line one\nLine two');
  });
});
