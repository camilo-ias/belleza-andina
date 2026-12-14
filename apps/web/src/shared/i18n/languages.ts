export const SUPPORTED_LANGUAGES = ['en', 'es'] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'es';

/** Each language is shown in its own name, as users expect in a language picker. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  es: 'Español',
};

export function isSupportedLanguage(
  value: string | undefined,
): value is Language {
  return SUPPORTED_LANGUAGES.some((language) => language === value);
}
