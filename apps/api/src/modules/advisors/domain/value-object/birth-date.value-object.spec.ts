import { InvalidAdvisorFieldError } from '../advisor/advisor.errors.js';
import { BirthDate } from './birth-date.value-object.js';

// Noon in Colombia (UTC-5) on the given day.
const day = (date: string) => new Date(`${date}T12:00:00-05:00`);

describe('BirthDate', () => {
  it.each(['1985-03-14', '2000-02-29'])('accepts %s', (raw) => {
    expect(BirthDate.create(raw).value).toBe(raw);
  });

  it.each(['2001-02-30', '2001-13-01', '14/03/1985', '1985-3-14', ''])(
    'rejects "%s"',
    (raw) => {
      expect(() => BirthDate.create(raw)).toThrow(InvalidAdvisorFieldError);
    },
  );

  it('is an adult on her 18th birthday', () => {
    expect(BirthDate.create('2008-06-17').isAdult(day('2026-06-17'))).toBe(
      true,
    );
  });

  it('is a minor the day before her 18th birthday', () => {
    expect(BirthDate.create('2008-06-17').isAdult(day('2026-06-16'))).toBe(
      false,
    );
  });

  it('turns 18 on March 1 when born on February 29', () => {
    const birthDate = BirthDate.create('2008-02-29');

    expect(birthDate.isAdult(day('2026-02-28'))).toBe(false);
    expect(birthDate.isAdult(day('2026-03-01'))).toBe(true);
  });

  it('uses the calendar day in Colombia, not in UTC', () => {
    // 20:00 in Colombia on Jun 16 is already Jun 17 in UTC.
    const lateEvening = new Date('2026-06-16T20:00:00-05:00');

    expect(BirthDate.create('2008-06-17').isAdult(lateEvening)).toBe(false);
  });
});
