import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Button } from '@/shared/components/ui/button';
import { useErrorMessage } from '@/shared/lib/errors/use-error-message';
import { isApiError } from '@/shared/lib/http/api-error';
import { validateDocument } from '../api/advisor.rules';
import {
  DOCUMENT_TYPES,
  type LookupRequest,
  type LookupResponse,
} from '../api/advisor.types';
import { useLookupAdvisor } from '../api/lookup-advisor';
import styles from './advisors.module.css';
import { Field } from './field';

interface LookupFormProps {
  onResult: (document: LookupRequest, result: LookupResponse) => void;
}

export function LookupForm({ onResult }: LookupFormProps) {
  const { t } = useTranslation('advisors');
  const getErrorMessage = useErrorMessage();
  const lookup = useLookupAdvisor();

  // Same document rules as the API. Built here so messages follow the language.
  const schema = useMemo(
    () =>
      z
        .object({
          tipoDocumento: z.enum(DOCUMENT_TYPES),
          numeroDocumento: z.string().trim(),
        })
        .superRefine((values, ctx) => {
          if (values.numeroDocumento === '') {
            ctx.addIssue({
              code: 'custom',
              path: ['numeroDocumento'],
              message: t('errors.required'),
            });
            return;
          }
          const rule = validateDocument(
            values.tipoDocumento,
            values.numeroDocumento,
          );
          if (rule) {
            ctx.addIssue({
              code: 'custom',
              path: ['numeroDocumento'],
              message: t(`errors.${rule}`),
            });
          }
        }),
    [t],
  );

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { tipoDocumento: 'CC' as const, numeroDocumento: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    if (lookup.isPending) return;
    try {
      const result = await lookup.mutateAsync(values);
      onResult(values, result);
    } catch (error) {
      const message = isApiError(error)
        ? error.fieldErrors?.numeroDocumento?.[0]
        : undefined;
      if (message) setError('numeroDocumento', { type: 'server', message });
    }
  });

  // Field errors go next to the field; anything else is a general error below the form.
  const formError =
    lookup.error &&
    !(isApiError(lookup.error) && lookup.error.fieldErrors?.numeroDocumento)
      ? getErrorMessage(lookup.error)
      : null;

  return (
    <form
      className={styles.form}
      noValidate
      aria-labelledby="lookup-heading"
      onSubmit={(event) => {
        void onSubmit(event);
      }}
    >
      <h2 id="lookup-heading" className={styles.sectionTitle}>
        {t('lookup.heading')}
      </h2>

      <Field name="tipoDocumento" label={t('lookup.documentType')}>
        {(control) => (
          <select
            className={styles.control}
            {...control}
            {...register('tipoDocumento')}
          >
            {DOCUMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`documentTypes.${type}`)}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field
        name="numeroDocumento"
        label={t('lookup.documentNumber')}
        hint={t('lookup.documentHint')}
        error={errors.numeroDocumento?.message}
      >
        {(control) => (
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            className={styles.control}
            {...control}
            {...register('numeroDocumento')}
          />
        )}
      </Field>

      {formError && (
        <p role="alert" className={styles.formError}>
          {formError}
        </p>
      )}

      <div>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? t('lookup.submitting') : t('lookup.submit')}
        </Button>
      </div>
    </form>
  );
}
