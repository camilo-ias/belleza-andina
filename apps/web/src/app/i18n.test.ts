import { describe, expect, it } from 'vitest';
import { resources } from './i18n';

/** Dotted paths ("errors.network") of every text in a translation tree. */
function keysOf(tree: unknown, prefix = ''): string[] {
  if (typeof tree !== 'object' || tree === null) return [prefix];
  return Object.entries(tree).flatMap(([key, value]) =>
    keysOf(value, prefix ? `${prefix}.${key}` : key),
  );
}

describe('translations', () => {
  const namespaces = Object.keys(resources.en) as (keyof typeof resources.en)[];

  it.each(namespaces)(
    'Spanish has exactly the same keys as English in "%s"',
    (namespace) => {
      expect(keysOf(resources.es[namespace]).sort()).toEqual(
        keysOf(resources.en[namespace]).sort(),
      );
    },
  );
});
