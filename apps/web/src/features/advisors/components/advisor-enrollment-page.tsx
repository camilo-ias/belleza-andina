import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import type {
  EnrollResponse,
  LookupRequest,
  LookupResponse,
} from '../api/advisor.types';
import styles from './advisors.module.css';
import { EnrollmentForm } from './enrollment-form';
import { EnrollmentSuccess } from './enrollment-success';
import { LookupForm } from './lookup-form';
import { LookupResult } from './lookup-result';

type Step =
  | { kind: 'lookup' }
  | { kind: 'found'; document: LookupRequest; result: LookupResponse }
  | { kind: 'done'; enrollment: EnrollResponse };

/**
 * Enrollment flow: look the document up, then enroll or explain why not. The document number
 * only lives in this component's state while it is needed: never in the URL, in storage or in
 * the query cache, and it is dropped when the flow restarts (shared office computers).
 */
export function AdvisorEnrollmentPage() {
  const { t } = useTranslation('advisors');
  usePageTitle(t('page.title'));
  const [step, setStep] = useState<Step>({ kind: 'lookup' });
  const restart = () => {
    setStep({ kind: 'lookup' });
  };

  return (
    <section className={styles.page}>
      <h1 className={styles.title}>{t('page.title')}</h1>
      <p>{t('page.description')}</p>
      <p className={styles.hint}>{t('page.privacy')}</p>

      {step.kind === 'lookup' && (
        <LookupForm
          onResult={(document, result) => {
            setStep({ kind: 'found', document, result });
          }}
        />
      )}

      {step.kind === 'found' && (
        <>
          <div className={styles.consulted}>
            <p>
              {t('lookup.consulted', {
                type: step.document.tipoDocumento,
                last4: step.document.numeroDocumento.slice(-4),
              })}
            </p>
            <Button variant="secondary" onClick={restart}>
              {t('lookup.another')}
            </Button>
          </div>
          {step.result.estado === 'NO_REGISTRADA' && (
            <EnrollmentForm
              document={step.document}
              withdrawn={null}
              onEnrolled={(enrollment) => {
                setStep({ kind: 'done', enrollment });
              }}
            />
          )}
          {step.result.estado === 'RETIRADA' && step.result.puedeReingresar && (
            <EnrollmentForm
              document={step.document}
              withdrawn={step.result}
              onEnrolled={(enrollment) => {
                setStep({ kind: 'done', enrollment });
              }}
            />
          )}
          {step.result.estado === 'ACTIVA' && (
            <LookupResult result={step.result} />
          )}
          {step.result.estado === 'RETIRADA' &&
            !step.result.puedeReingresar && (
              <LookupResult result={step.result} />
            )}
        </>
      )}

      {step.kind === 'done' && (
        <EnrollmentSuccess enrollment={step.enrollment} onAnother={restart} />
      )}
    </section>
  );
}
