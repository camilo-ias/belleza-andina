import { InvalidAdvisorFieldError } from '../advisor/advisor.errors.js';

export type DocumentType = 'CC' | 'CE' | 'PPT';

const NUMBER_RULES: Record<DocumentType, { pattern: RegExp; message: string }> =
  {
    CC: {
      pattern: /^[1-9]\d{5,9}$/,
      message:
        'La cédula debe tener de 6 a 10 dígitos y no puede empezar por cero',
    },
    CE: {
      pattern: /^\d{6,7}$/,
      message: 'La cédula de extranjería debe tener de 6 a 7 dígitos',
    },
    PPT: {
      pattern: /^\d{7,10}$/,
      message: 'El PPT debe tener de 7 a 10 dígitos',
    },
  };

/** Identity of the person (not of the advisor): one person, one code. */
export class IdDocument {
  private constructor(
    readonly type: DocumentType,
    readonly number: string,
  ) {}

  static create(type: string, number: string): IdDocument {
    if (!(type in NUMBER_RULES)) {
      throw new InvalidAdvisorFieldError(
        'tipoDocumento',
        'El tipo de documento debe ser CC, CE o PPT',
      );
    }
    const documentType = type as DocumentType;
    const value = number.trim();
    const rule = NUMBER_RULES[documentType];
    if (!rule.pattern.test(value)) {
      throw new InvalidAdvisorFieldError('numeroDocumento', rule.message);
    }
    return new IdDocument(documentType, value);
  }

  /** Only these digits may be shown or logged. */
  get last4(): string {
    return this.number.slice(-4);
  }

  equals(other: IdDocument): boolean {
    return this.type === other.type && this.number === other.number;
  }
}
