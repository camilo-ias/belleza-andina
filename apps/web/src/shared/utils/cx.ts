/** Joins class names, skipping falsy values: cx(styles.link, isActive && styles.active). */
export function cx(
  ...classNames: (string | false | null | undefined)[]
): string {
  return classNames.filter(Boolean).join(' ');
}
