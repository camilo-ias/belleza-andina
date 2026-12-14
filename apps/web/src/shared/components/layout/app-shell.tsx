import { type ReactNode, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useFocusOnNavigation } from '@/shared/hooks/use-focus-on-navigation';
import styles from './app-shell.module.css';

interface AppShellProps {
  /** Content of the top bar: brand, navigation, language picker… */
  header: ReactNode;
  children: ReactNode;
}

const MAIN_CONTENT_ID = 'main-content';

/**
 * Page frame: skip link, header and the main landmark that holds each page.
 * On every navigation it moves focus to the new page (see useFocusOnNavigation).
 */
export function AppShell({ header, children }: AppShellProps) {
  const { t } = useTranslation();
  const mainRef = useRef<HTMLElement>(null);
  useFocusOnNavigation(mainRef);

  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href={`#${MAIN_CONTENT_ID}`}>
        {t('nav.skipToContent')}
      </a>
      <header className={styles.header}>
        <div className={styles.headerContent}>{header}</div>
      </header>
      <main
        ref={mainRef}
        id={MAIN_CONTENT_ID}
        className={styles.main}
        tabIndex={-1}
      >
        {children}
      </main>
    </div>
  );
}
