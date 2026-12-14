import { useTranslation } from 'react-i18next';
import { useNavigation } from 'react-router';
import styles from './navigation-progress.module.css';

/**
 * Thin bar at the top of the page while a navigation loads its route and data.
 * It only becomes visible after a short delay (see the CSS), so fast navigations do not flicker.
 */
export function NavigationProgress() {
  const navigation = useNavigation();
  const { t } = useTranslation();

  if (navigation.state === 'idle') return null;
  // Native indeterminate <progress> (no value): screen readers announce it as a progress bar.
  return <progress className={styles.bar} aria-label={t('loading')} />;
}
