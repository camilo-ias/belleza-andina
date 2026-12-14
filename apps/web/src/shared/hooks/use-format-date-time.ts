import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { DEFAULT_LANGUAGE } from '@/shared/i18n/languages';

/**
 * Returns a function that formats an ISO date (as the API sends it) for display in the
 * interface language, e.g. "Dec 13, 2026, 7:30 PM" or "13 dic 2026, 19:30".
 */
export function useFormatDateTime(): (isoDate: string) => string {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? DEFAULT_LANGUAGE;

  return useCallback(
    (isoDate: string) =>
      new Intl.DateTimeFormat(language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(isoDate)),
    [language],
  );
}
