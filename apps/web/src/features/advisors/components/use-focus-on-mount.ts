import { useEffect, useRef } from 'react';

/**
 * Moves focus to the element when it appears. The panels of the enrollment flow replace each
 * other (lookup → result → form → success); without this, keyboard and screen reader users
 * would stay on a button that no longer exists.
 */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return ref;
}
