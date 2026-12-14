import { useTranslation } from 'react-i18next';
import styles from './advisors.module.css';

export interface SummaryItem {
  name: string;
  label: string;
  message: string;
}

interface ErrorSummaryProps {
  items: SummaryItem[];
  onSelect: (name: string) => void;
}

/**
 * Announced by screen readers (role="alert") when a submit fails, and each entry takes the
 * user to its field. It is rendered only after a submit, not while typing, so it does not
 * re-announce on every keystroke.
 */
export function ErrorSummary({ items, onSelect }: ErrorSummaryProps) {
  const { t } = useTranslation('advisors');
  if (items.length === 0) return null;

  return (
    <div role="alert" className={styles.summary}>
      <p className={styles.summaryTitle}>
        {t('errors.summary', { count: items.length })}
      </p>
      <ul>
        {items.map((item) => (
          <li key={item.name}>
            <a
              href={`#${item.name}`}
              onClick={(event) => {
                event.preventDefault();
                onSelect(item.name);
              }}
            >
              {item.label}
            </a>
            : {item.message}
          </li>
        ))}
      </ul>
    </div>
  );
}
