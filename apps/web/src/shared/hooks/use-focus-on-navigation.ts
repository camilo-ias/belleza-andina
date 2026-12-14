import { type RefObject, useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/**
 * After a client-side navigation, moves focus to the new page, as a full page load would.
 * Focus goes to the page's <h1>, so screen readers announce its text, or to the container when
 * the page has none. It never moves on the first render (the browser already starts at the top)
 * nor when only the query string or the hash change (filters, the skip link…).
 * The scroll position is left to <ScrollRestoration />.
 */
export function useFocusOnNavigation(
  containerRef: RefObject<HTMLElement | null>,
): void {
  const { pathname } = useLocation();
  const previousPathname = useRef(pathname);

  useEffect(() => {
    if (pathname === previousPathname.current) return;
    previousPathname.current = pathname;

    const container = containerRef.current;
    if (!container) return;
    const heading = container.querySelector<HTMLElement>('h1');
    // tabIndex -1: focusable from code, but not added to the Tab order.
    if (heading && !heading.hasAttribute('tabindex')) heading.tabIndex = -1;
    (heading ?? container).focus({ preventScroll: true });
  }, [pathname, containerRef]);
}
