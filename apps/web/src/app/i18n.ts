import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import advisorsEn from '@/features/advisors/locales/en.json';
import advisorsEs from '@/features/advisors/locales/es.json';
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from '@/shared/i18n/languages';
import commonEn from '@/shared/i18n/locales/en.json';
import commonEs from '@/shared/i18n/locales/es.json';

/**
 * Translations per language and namespace. Shared texts live in "common"; each feature
 * registers its own namespace here, like "advisors".
 * English is the reference: key types come from it, and a test checks that every other
 * language has exactly the same keys.
 */
export const resources = {
  en: { common: commonEn, advisors: advisorsEn },
  es: { common: commonEs, advisors: advisorsEs },
};

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: (typeof resources)['en'];
  }
}

/** Keeps <html lang> in sync with the interface language: screen readers and translators read it. */
function syncDocumentLanguage(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = i18n.resolvedLanguage ?? DEFAULT_LANGUAGE;
}

i18n.on('languageChanged', syncDocumentLanguage);

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    defaultNS: 'common',
    supportedLngs: SUPPORTED_LANGUAGES,
    // "es-ES" or "es-419" from the browser resolve to "es".
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    fallbackLng: DEFAULT_LANGUAGE,
    // Translations are bundled, so initialization is synchronous: nothing renders untranslated.
    initAsync: false,
    // React already escapes rendered values.
    interpolation: { escapeValue: false },
    detection: {
      // The leaders work in Spanish whatever the browser's language is: Spanish unless someone
      // picked another language here (remembered in localStorage).
      order: ['localStorage'],
      caches: ['localStorage'],
    },
  });

export { i18n };
