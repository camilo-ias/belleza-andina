import { useTranslation } from 'react-i18next';
import styles from './page-loader.module.css';

/** Full-screen loading state, shown on the first load while routes and their data resolve. */
export function PageLoader() {
  const { t } = useTranslation();

  return (
    // <output> has the implicit "status" role: screen readers announce the loading text.
    <output className={styles.loader}>
      <span className={styles.spinner} aria-hidden="true" />
      <span>{t('loading')}</span>
    </output>
  );
}
