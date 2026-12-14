import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import type { EnrollResponse } from '../api/advisor.types';
import styles from './advisors.module.css';
import { useFocusOnMount } from './use-focus-on-mount';

interface EnrollmentSuccessProps {
  enrollment: EnrollResponse;
  onAnother: () => void;
}

export function EnrollmentSuccess({
  enrollment,
  onAnother,
}: EnrollmentSuccessProps) {
  const { t } = useTranslation('advisors');
  const ref = useFocusOnMount<HTMLElement>();
  const { cuenta } = enrollment;

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby="success-heading"
      className={styles.success}
    >
      <h2 id="success-heading" className={styles.sectionTitle}>
        {enrollment.reingreso
          ? t('success.reentryTitle')
          : t('success.newTitle')}
      </h2>
      <dl className={styles.summaryList}>
        <dt>{t('success.code')}</dt>
        <dd className={styles.code}>{enrollment.codigo}</dd>
        <dt>{t('success.campaign')}</dt>
        <dd>{enrollment.campanaIngreso}</dd>
        <dt>{t('success.account')}</dt>
        <dd>
          {t('success.accountValue', {
            bank: cuenta.banco,
            type: cuenta.tipo,
            last4: cuenta.terminacion,
          })}
        </dd>
      </dl>
      <div>
        <Button onClick={onAnother}>{t('success.another')}</Button>
      </div>
    </section>
  );
}
