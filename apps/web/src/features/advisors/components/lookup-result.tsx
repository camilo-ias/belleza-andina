import { useTranslation } from 'react-i18next';
import type { LookupResponse } from '../api/advisor.types';
import styles from './advisors.module.css';
import { useFocusOnMount } from './use-focus-on-mount';

type BlockingResult = Exclude<LookupResponse, { estado: 'NO_REGISTRADA' }>;

/** The person cannot be enrolled: shows why. There is no form to fill in. */
export function LookupResult({ result }: { result: BlockingResult }) {
  const { t } = useTranslation('advisors');
  const ref = useFocusOnMount<HTMLElement>();

  const isActive = result.estado === 'ACTIVA';

  return (
    <section
      ref={ref}
      tabIndex={-1}
      className={styles.notice}
      aria-labelledby="result-heading"
    >
      <h2 id="result-heading" className={styles.sectionTitle}>
        {isActive ? t('result.activeTitle') : t('result.notYetTitle')}
      </h2>
      <p>
        {result.estado === 'ACTIVA'
          ? t('result.activeBody', {
              name: result.nombres,
              code: result.codigo,
            })
          : t('result.notYetBody', {
              name: result.nombres,
              code: result.codigo,
              withdrawn: result.campanaRetiro,
              from: result.campanaPosibleReingreso,
            })}
      </p>
    </section>
  );
}
