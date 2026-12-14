import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { paths } from '@/shared/config/paths';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { FeedbackPanel } from './feedback-panel';

/** Shown for unknown URLs and when a loader reports that a resource does not exist (404). */
export function NotFound() {
  const { t } = useTranslation();
  usePageTitle(t('notFound.title'));

  return (
    <FeedbackPanel
      title={t('notFound.title')}
      description={t('notFound.description')}
      actions={<Link to={paths.home()}>{t('notFound.backHome')}</Link>}
    />
  );
}
