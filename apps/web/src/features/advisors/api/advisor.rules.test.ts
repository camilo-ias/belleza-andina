import { describe, expect, it } from 'vitest';
import {
  validateAccount,
  validateBirthDate,
  validateDocument,
  validateName,
  validatePhone,
} from './advisor.rules';

describe('advisor rules', () => {
  it.each([
    ['CC', '1036654321', null],
    ['CC', '012345', 'documentCc'],
    ['CC', '12345', 'documentCc'],
    ['CC', '12345678901', 'documentCc'],
    ['CE', '7712345', null],
    ['CE', '77123456', 'documentCe'],
    ['PPT', '5123456', null],
    ['PPT', '512345', 'documentPpt'],
    ['PPT', '51234a6', 'documentPpt'],
  ] as const)('document %s %s -> %s', (type, number, expected) => {
    expect(validateDocument(type, number)).toBe(expected);
  });

  it.each([
    ['Luz Dary', null],
    ["D'Angelo Núñez", null],
    ['A', 'nameLength'],
    ['x'.repeat(61), 'nameLength'],
    ['Ana 2', 'nameChars'],
    ['Ana<script>', 'nameChars'],
  ])('name %s -> %s', (name, expected) => {
    expect(validateName(name)).toBe(expected);
  });

  it('requires 18 full years on the enrollment day', () => {
    expect(validateBirthDate('2008-12-14', '2026-12-14')).toBeNull();
    expect(validateBirthDate('2008-12-15', '2026-12-14')).toBe('birthUnderage');
    expect(validateBirthDate('2026-02-30', '2026-12-14')).toBe('birthInvalid');
    expect(validateBirthDate('', '2026-12-14')).toBe('birthInvalid');
  });

  it('validates mobile phones', () => {
    expect(validatePhone('3104567890')).toBeNull();
    expect(validatePhone('2104567890')).toBe('phone');
    expect(validatePhone('310456789')).toBe('phone');
  });

  it('validates accounts by type and bank', () => {
    expect(validateAccount('AHORROS', 'BANCOLOMBIA', '24518934410')).toBeNull();
    expect(validateAccount('AHORROS', 'NEQUI', '24518934410')).toEqual({
      field: 'banco',
      error: 'accountBank',
    });
    expect(validateAccount('CORRIENTE', 'BOGOTA', '12345678')).toEqual({
      field: 'numero',
      error: 'accountNumberBank',
    });
    expect(validateAccount('BILLETERA', 'NEQUI', '3104567890')).toBeNull();
    expect(validateAccount('BILLETERA', 'NEQUI', '2104567890')).toEqual({
      field: 'numero',
      error: 'accountNumberWallet',
    });
    expect(validateAccount('BILLETERA', 'BBVA', '3104567890')?.field).toBe(
      'banco',
    );
  });
});
