import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { getErrorMessageKey } from './get-error-message-key';

/** Returns a function that turns any error into a translated, user-facing message. */
export function useErrorMessage(): (error: unknown) => string {
  const { t } = useTranslation();
  return useCallback(
    (error: unknown) => t(`errors.${getErrorMessageKey(error)}`),
    [t],
  );
}
