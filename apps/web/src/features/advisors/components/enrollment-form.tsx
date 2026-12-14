import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import {
  get,
  useForm,
  useWatch,
  type FieldErrors,
  type Path,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { useErrorMessage } from '@/shared/lib/errors/use-error-message';
import { isApiError } from '@/shared/lib/http/api-error';
import { BANKS_BY_ACCOUNT_TYPE, todayIso } from '../api/advisor.rules';
import {
  ACCOUNT_TYPES,
  ADVISOR_ERROR_CODES,
  ZONES,
  type EnrollResponse,
  type LookupRequest,
  type WithdrawnLookup,
} from '../api/advisor.types';
import { useEnrollAdvisor } from '../api/enroll-advisor';
import styles from './advisors.module.css';
import { buildEnrollRequest } from './build-enroll-request';
import { ErrorSummary, type SummaryItem } from './error-summary';
import {
  ENROLLMENT_FIELDS,
  createEnrollmentSchema,
  type EnrollmentFormValues,
} from './enrollment-schema';
import { Field } from './field';
import { useFocusOnMount } from './use-focus-on-mount';

interface EnrollmentFormProps {
  document: LookupRequest;
  /** The lookup of a returning advisor; null for a new one. */
  withdrawn: WithdrawnLookup | null;
  onEnrolled: (response: EnrollResponse) => void;
}

const CONFLICT_MESSAGE_KEY = {
  [ADVISOR_ERROR_CODES.alreadyActive]: 'submitErrors.alreadyActive',
  [ADVISOR_ERROR_CODES.reentryNotAllowed]: 'submitErrors.reentryNotAllowed',
  [ADVISOR_ERROR_CODES.duplicate]: 'submitErrors.duplicate',
  [ADVISOR_ERROR_CODES.concurrentUpdate]: 'submitErrors.concurrent',
} as const;

export function EnrollmentForm({
  document,
  withdrawn,
  onEnrolled,
}: EnrollmentFormProps) {
  const { t } = useTranslation('advisors');
  const getErrorMessage = useErrorMessage();
  const enroll = useEnrollAdvisor();
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const mode = withdrawn ? 'reentry' : 'new';
  const today = useMemo(() => todayIso(), []);
  const schema = useMemo(
    () => createEnrollmentSchema(t, mode, today),
    [t, mode, today],
  );

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<EnrollmentFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      nombres: withdrawn?.nombres ?? '',
      apellidos: withdrawn?.apellidos ?? '',
      fechaNacimiento: '',
      celular: '',
      correo: withdrawn?.correo ?? '',
      zona: withdrawn?.zona ?? '',
      cuenta: { tipo: '', banco: '', numero: '' },
    },
  });

  const [summary, setSummary] = useState<SummaryItem[]>([]);
  const [generalErrors, setGeneralErrors] = useState<string[]>([]);

  const labels: Record<(typeof ENROLLMENT_FIELDS)[number], string> = {
    nombres: t('form.firstNames'),
    apellidos: t('form.lastNames'),
    fechaNacimiento: t('form.birthDate'),
    celular: t('form.phone'),
    correo: t('form.email'),
    zona: t('form.zone'),
    'cuenta.tipo': t('form.accountType'),
    'cuenta.banco': t('form.accountBank'),
    'cuenta.numero': t('form.accountNumber'),
  };

  function summarize(fieldErrors: FieldErrors<EnrollmentFormValues>) {
    const items: SummaryItem[] = [];
    for (const name of ENROLLMENT_FIELDS) {
      const message = get(fieldErrors, `${name}.message`) as string | undefined;
      if (message) items.push({ name, label: labels[name], message });
    }
    setSummary(items);
  }

  const accountType = useWatch({ control, name: 'cuenta.tipo' });
  const banks =
    accountType in BANKS_BY_ACCOUNT_TYPE
      ? BANKS_BY_ACCOUNT_TYPE[accountType as keyof typeof BANKS_BY_ACCOUNT_TYPE]
      : [];

  const onSubmit = handleSubmit(
    async (values) => {
      if (enroll.isPending) return; // never send the same enrollment twice
      setSummary([]);
      setGeneralErrors([]);
      try {
        const response = await enroll.mutateAsync(
          buildEnrollRequest(document, values, withdrawn),
        );
        onEnrolled(response);
      } catch (error) {
        showServerErrors(error);
      }
    },
    (fieldErrors) => {
      setGeneralErrors([]);
      summarize(fieldErrors);
    },
  );

  /** 422 → next to each field; 409 → what changed; no answer → do not retry blindly. */
  function showServerErrors(error: unknown) {
    const general: string[] = [];
    const fieldErrors = isApiError(error) ? error.fieldErrors : undefined;
    if (fieldErrors) {
      const items: SummaryItem[] = [];
      for (const [name, messages] of Object.entries(fieldErrors)) {
        const message = messages[0] ?? '';
        if ((ENROLLMENT_FIELDS as readonly string[]).includes(name)) {
          const field = name as (typeof ENROLLMENT_FIELDS)[number];
          setError(field as Path<EnrollmentFormValues>, {
            type: 'server',
            message,
          });
          items.push({ name, label: labels[field], message });
        } else {
          general.push(message);
        }
      }
      setSummary(items);
      const first = items[0];
      if (first) setFocus(first.name as Path<EnrollmentFormValues>);
    } else if (isApiError(error) && error.code in CONFLICT_MESSAGE_KEY) {
      general.push(
        t(
          CONFLICT_MESSAGE_KEY[error.code as keyof typeof CONFLICT_MESSAGE_KEY],
        ),
      );
    } else if (isApiError(error) && error.status === 0) {
      // Timeout or lost connection: the server may have saved it. Re-sending blindly is how
      // the previous app ended up with two codes for one person.
      general.push(t('submitErrors.unknownOutcome'));
    } else {
      general.push(getErrorMessage(error));
    }
    setGeneralErrors(general);
  }

  return (
    <form
      className={styles.form}
      noValidate
      aria-labelledby="enrollment-heading"
      onSubmit={(event) => {
        void onSubmit(event);
      }}
    >
      <h2
        id="enrollment-heading"
        ref={headingRef}
        tabIndex={-1}
        className={styles.sectionTitle}
      >
        {withdrawn
          ? t('form.reentryTitle', {
              name: withdrawn.nombres,
              code: withdrawn.codigo,
            })
          : t('form.newTitle')}
      </h2>
      <p>
        {withdrawn
          ? t('form.reentryIntro', { withdrawn: withdrawn.campanaRetiro })
          : t('form.newIntro')}
      </p>

      <ErrorSummary
        items={summary}
        onSelect={(name) => {
          setFocus(name as Path<EnrollmentFormValues>);
        }}
      />
      {generalErrors.length > 0 && (
        <div role="alert" className={styles.summary}>
          {generalErrors.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </div>
      )}

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{t('form.personal')}</legend>
        <Field
          name="nombres"
          label={labels.nombres}
          error={errors.nombres?.message}
        >
          {(control) => (
            <input
              type="text"
              autoComplete="off"
              className={styles.control}
              {...control}
              {...register('nombres')}
            />
          )}
        </Field>
        <Field
          name="apellidos"
          label={labels.apellidos}
          error={errors.apellidos?.message}
        >
          {(control) => (
            <input
              type="text"
              autoComplete="off"
              className={styles.control}
              {...control}
              {...register('apellidos')}
            />
          )}
        </Field>
        {!withdrawn && (
          <Field
            name="fechaNacimiento"
            label={labels.fechaNacimiento}
            error={errors.fechaNacimiento?.message}
          >
            {(control) => (
              <input
                type="date"
                max={today}
                autoComplete="off"
                className={styles.control}
                {...control}
                {...register('fechaNacimiento')}
              />
            )}
          </Field>
        )}
        <Field name="zona" label={labels.zona} error={errors.zona?.message}>
          {(control) => (
            <select
              className={styles.control}
              {...control}
              {...register('zona')}
            >
              <option value="">{t('form.zonePlaceholder')}</option>
              {ZONES.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
          )}
        </Field>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{t('form.contact')}</legend>
        <Field
          name="celular"
          label={labels.celular}
          hint={
            withdrawn
              ? t('form.phoneKeep', { last4: withdrawn.celularTerminacion })
              : t('form.phoneHint')
          }
          error={errors.celular?.message}
        >
          {(control) => (
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              className={styles.control}
              {...control}
              {...register('celular')}
            />
          )}
        </Field>
        <Field
          name="correo"
          label={labels.correo}
          error={errors.correo?.message}
        >
          {(control) => (
            <input
              type="email"
              autoComplete="off"
              spellCheck={false}
              className={styles.control}
              {...control}
              {...register('correo')}
            />
          )}
        </Field>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{t('form.account')}</legend>
        {withdrawn && (
          <p className={styles.hint}>
            {t('form.accountKeep', {
              bank: t(`banks.${bankKey(withdrawn.cuenta.banco)}`, {
                defaultValue: withdrawn.cuenta.banco,
              }),
              type: t(`accountTypes.${accountTypeKey(withdrawn.cuenta.tipo)}`, {
                defaultValue: withdrawn.cuenta.tipo,
              }),
              last4: withdrawn.cuenta.terminacion,
            })}
          </p>
        )}
        <Field
          name="cuenta.tipo"
          label={labels['cuenta.tipo']}
          error={errors.cuenta?.tipo?.message}
        >
          {(control) => (
            <select
              className={styles.control}
              {...control}
              {...register('cuenta.tipo', {
                onChange: () => {
                  setValue('cuenta.banco', '');
                },
              })}
            >
              <option value="">
                {withdrawn
                  ? t('form.accountKeepOption')
                  : t('form.accountBankPlaceholder')}
              </option>
              {ACCOUNT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`accountTypes.${type}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          name="cuenta.banco"
          label={labels['cuenta.banco']}
          error={errors.cuenta?.banco?.message}
        >
          {(control) => (
            <select
              className={styles.control}
              {...control}
              {...register('cuenta.banco')}
            >
              <option value="">{t('form.accountBankPlaceholder')}</option>
              {banks.map((bank) => (
                <option key={bank} value={bank}>
                  {t(`banks.${bank}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          name="cuenta.numero"
          label={labels['cuenta.numero']}
          hint={t('form.accountNumberHint')}
          error={errors.cuenta?.numero?.message}
        >
          {(control) => (
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              className={styles.control}
              {...control}
              {...register('cuenta.numero')}
            />
          )}
        </Field>
      </fieldset>

      <div>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? t('form.submitting')
            : withdrawn
              ? t('form.submitReentry')
              : t('form.submitNew')}
        </Button>
      </div>
    </form>
  );
}

function bankKey(bank: string) {
  return bank as 'BBVA';
}

function accountTypeKey(type: string) {
  return type as 'AHORROS';
}
