import {
  InvalidAdvisorDataError,
  InvalidAdvisorFieldError,
  type FieldError,
} from '../../../domain/advisor/advisor.errors.js';

/**
 * Collects the field errors of a request instead of stopping at the first one,
 * so the leader gets every problem at once. Only InvalidAdvisorFieldError is
 * collected: any other error is a real failure and propagates.
 */
export class FieldErrors {
  private readonly items: FieldError[] = [];

  /** Runs `build`; on a field error, records it and returns `undefined`. */
  collect<T>(build: () => T): T | undefined {
    try {
      return build();
    } catch (error) {
      if (error instanceof InvalidAdvisorFieldError) {
        this.add(error.field, error.message);
        return undefined;
      }
      throw error;
    }
  }

  add(field: string, message: string): void {
    this.items.push({ field, message });
  }

  /** Records an error when the value is missing. */
  require<T>(value: T | undefined, field: string): T | undefined {
    if (value === undefined) this.add(field, 'Este campo es obligatorio');
    return value;
  }

  throwIfAny(): void {
    if (this.items.length > 0) {
      throw new InvalidAdvisorDataError([...this.items]);
    }
  }
}
