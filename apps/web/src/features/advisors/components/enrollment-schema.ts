import type { TFunction } from 'i18next';
import { z } from 'zod';
import {
  validateAccount,
  validateBirthDate,
  validateEmail,
  validateName,
  validatePhone,
  type RuleError,
} from '../api/advisor.rules';
import { ACCOUNT_TYPES, ZONES, type AccountType } from '../api/advisor.types';

export type EnrollmentMode = 'new' | 'reentry';

/** Everything a text control holds is a string; empty means "not provided". */
export interface EnrollmentFormValues {
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  celular: string;
  correo: string;
  zona: string;
  cuenta: { tipo: string; banco: string; numero: string };
}

export const ENROLLMENT_FIELDS = [
  'nombres',
  'apellidos',
  'fechaNacimiento',
  'celular',
  'correo',
  'zona',
  'cuenta.tipo',
  'cuenta.banco',
  'cuenta.numero',
] as const;
export type EnrollmentField = (typeof ENROLLMENT_FIELDS)[number];

const isAccountType = (value: string): value is AccountType =>
  (ACCOUNT_TYPES as readonly string[]).includes(value);

/**
 * Same rules as the API (enunciado 4.2), for immediate feedback. The API remains the
 * authority and its errors are shown too. In a re-entry the birth date is not asked and the
 * phone, email and account may stay empty: the registered ones are kept.
 */
export function createEnrollmentSchema(
  t: TFunction<'advisors'>,
  mode: EnrollmentMode,
  today: string,
) {
  const reentry = mode === 'reentry';

  return z
    .object({
      nombres: z.string(),
      apellidos: z.string(),
      fechaNacimiento: z.string(),
      celular: z.string().trim(),
      correo: z.string().trim(),
      zona: z.string(),
      cuenta: z.object({
        tipo: z.string(),
        banco: z.string(),
        numero: z.string().trim(),
      }),
    })
    .superRefine((values, ctx) => {
      const add = (path: EnrollmentField, message: string) =>
        ctx.addIssue({ code: 'custom', path: path.split('.'), message });
      const required = () => t('errors.required');
      const rule = (error: RuleError) => t(`errors.${error}`);

      for (const field of ['nombres', 'apellidos'] as const) {
        const error = values[field].trim() ? validateName(values[field]) : null;
        if (!values[field].trim()) add(field, required());
        else if (error) add(field, rule(error));
      }

      if (!reentry) {
        const error = validateBirthDate(values.fechaNacimiento, today);
        if (!values.fechaNacimiento) add('fechaNacimiento', required());
        else if (error) add('fechaNacimiento', rule(error));
      }

      if (values.celular === '') {
        if (!reentry) add('celular', required());
      } else {
        const error = validatePhone(values.celular);
        if (error) add('celular', rule(error));
      }

      if (values.correo !== '') {
        const error = validateEmail(values.correo);
        if (error) add('correo', rule(error));
      }

      if (!(ZONES as readonly string[]).includes(values.zona)) {
        add('zona', required());
      }

      const { tipo, banco, numero } = values.cuenta;
      const untouched = tipo === '' && banco === '' && numero === '';
      if (reentry && untouched) return;

      if (!isAccountType(tipo)) add('cuenta.tipo', required());
      if (banco === '') add('cuenta.banco', required());
      if (numero === '') add('cuenta.numero', required());
      if (isAccountType(tipo) && banco !== '' && numero !== '') {
        const error = validateAccount(tipo, banco, numero);
        if (error) add(`cuenta.${error.field}`, rule(error.error));
      }
      if (reentry && (!isAccountType(tipo) || banco === '' || numero === '')) {
        // Partially filled: the three are needed to replace the registered account.
        add('cuenta.tipo', t('errors.accountIncomplete'));
      }
    });
}
