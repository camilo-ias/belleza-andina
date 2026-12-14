import type { ReactNode } from 'react';
import styles from './advisors.module.css';

/** Props to spread on the control so the label, hint and error are tied to it. */
export interface ControlA11yProps {
  id: string;
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
}

interface FieldProps {
  /** Form field name, e.g. "cuenta.numero". Also the base of the element ids. */
  name: string;
  label: string;
  hint?: string;
  error?: string;
  children: (control: ControlA11yProps) => ReactNode;
}

/** Id of the control of a field. The error summary links to it. */
function fieldId(name: string): string {
  return `field-${name.replace(/\./g, '-')}`;
}

/** Label + control + hint + error, wired with aria-describedby and aria-invalid. */
export function Field({ name, label, hint, error, children }: FieldProps) {
  const id = fieldId(name);
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') ||
    undefined;

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
      })}
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className={styles.fieldError}>
          {error}
        </p>
      )}
    </div>
  );
}
