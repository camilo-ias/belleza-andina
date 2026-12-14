import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { useErrorMessage } from '@/shared/lib/errors/use-error-message';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { FeedbackPanel } from './feedback-panel';

interface ErrorFallbackProps {
  error: unknown;
  /** Shows a "Try again" button when provided. */
  onRetry?: () => void;
}

/** Full-page error with a translated message chosen from the error's code or status. */
export function ErrorFallback({ error, onRetry }: ErrorFallbackProps) {
  const { t } = useTranslation();
  const getErrorMessage = useErrorMessage();
  usePageTitle(t('errorPage.title'));

  return (
    <FeedbackPanel
      role="alert"
      title={t('errorPage.title')}
      description={getErrorMessage(error)}
      actions={
        onRetry && <Button onClick={onRetry}>{t('errorPage.retry')}</Button>
      }
    />
  );
}
