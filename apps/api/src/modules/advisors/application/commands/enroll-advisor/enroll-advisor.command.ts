import { Command } from '@nestjs/cqrs';
import type { EnrollmentView } from '../../views/enrollment.view.js';

/**
 * Raw values, as the request carries them: the handler turns them into value
 * objects. For a new advisor everything is required except `email`. For a
 * returning one, `birthDate` is ignored and `mobilePhone`, `email` and
 * `account` are kept when omitted (`email: null` clears it).
 */
export interface EnrollAdvisorData {
  documentType: string;
  documentNumber: string;
  firstNames: string;
  lastNames: string;
  zone: string;
  birthDate?: string;
  mobilePhone?: string;
  email?: string | null;
  account?: { bank: string; type: string; number: string };
}

export class EnrollAdvisorCommand extends Command<EnrollmentView> {
  constructor(readonly data: EnrollAdvisorData) {
    super();
  }
}
