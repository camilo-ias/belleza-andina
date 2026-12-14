import { InvalidCampaignError } from '../advisor/advisor.errors.js';
import { Campaign } from './campaign.value-object.js';

describe('Campaign', () => {
  it('parses and prints the YYYY-CC format', () => {
    expect(Campaign.create('2027-01').value).toBe('2027-01');
  });

  it.each(['2027-1', '2027-00', '2027-19', '27-01', 'abcd-01', ''])(
    'rejects "%s"',
    (raw) => {
      expect(() => Campaign.create(raw)).toThrow(InvalidCampaignError);
    },
  );

  it('moves to the next year after campaign 18', () => {
    expect(Campaign.create('2026-18').next().value).toBe('2027-01');
  });

  it('adds campaigns across a year boundary', () => {
    expect(Campaign.create('2026-16').plus(3).value).toBe('2027-01');
    expect(Campaign.create('2026-17').plus(3).value).toBe('2027-02');
    expect(Campaign.create('2025-09').plus(3).value).toBe('2025-12');
  });

  it('subtracts campaigns', () => {
    expect(Campaign.create('2027-01').plus(-1).value).toBe('2026-18');
  });

  it('compares campaigns', () => {
    const a = Campaign.create('2026-18');
    const b = Campaign.create('2027-01');

    expect(a.compareTo(b)).toBeLessThan(0);
    expect(b.compareTo(a)).toBeGreaterThan(0);
    expect(a.compareTo(Campaign.create('2026-18'))).toBe(0);
    expect(a.equals(Campaign.create('2026-18'))).toBe(true);
  });
});
