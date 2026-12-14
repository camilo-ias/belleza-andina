import type { ReactNode } from 'react';
import styles from './feedback-panel.module.css';

interface FeedbackPanelProps {
  title: string;
  description?: string;
  /** Buttons or links shown under the text. */
  actions?: ReactNode;
  /** "alert" makes screen readers announce the panel as soon as it appears: use it for errors. */
  role?: 'alert' | 'status';
}

/** Full-page message: not found, errors, empty results… Its title is the page's main heading. */
export function FeedbackPanel({
  title,
  description,
  actions,
  role,
}: FeedbackPanelProps) {
  return (
    <section className={styles.panel} role={role}>
      <h1 className={styles.title}>{title}</h1>
      {description && <p className={styles.description}>{description}</p>}
      {actions && <div className={styles.actions}>{actions}</div>}
    </section>
  );
}
