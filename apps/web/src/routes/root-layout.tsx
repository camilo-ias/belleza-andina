import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router';
import { NavigationProgress } from '@/shared/components/feedback/navigation-progress';
import { AppShell } from '@/shared/components/layout/app-shell';
import { LanguageSwitcher } from '@/shared/components/layout/language-switcher';
import { paths } from '@/shared/config/paths';
import { cx } from '@/shared/utils/cx';
import styles from './root-layout.module.css';

/** Layout shared by every page: header with navigation, and the current page in <Outlet />. */
export function RootLayout() {
  const { t } = useTranslation();

  return (
    <>
      <NavigationProgress />
      <AppShell
        header={
          <>
            <Link to={paths.home()} className={styles.brand}>
              {t('app.name')}
            </Link>
            <nav aria-label={t('nav.label')} className={styles.nav}>
              <NavLink
                to={paths.advisorEnrollment()}
                className={({ isActive }) =>
                  cx(styles.navLink, isActive && styles.active)
                }
              >
                {t('nav.advisorEnrollment')}
              </NavLink>
            </nav>
            <LanguageSwitcher />
          </>
        }
      >
        <Outlet />
      </AppShell>
      <ScrollRestoration />
    </>
  );
}
