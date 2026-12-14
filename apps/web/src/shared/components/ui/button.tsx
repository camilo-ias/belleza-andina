import type { ComponentProps } from 'react';
import { cx } from '@/shared/utils/cx';
import styles from './button.module.css';

export type ButtonVariant = 'primary' | 'secondary';

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
}

/** Native button with the app's styles. Defaults to type="button" so it never submits a form by accident. */
export function Button({
  variant = 'primary',
  type = 'button',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(styles.button, styles[variant], className)}
      {...props}
    />
  );
}
