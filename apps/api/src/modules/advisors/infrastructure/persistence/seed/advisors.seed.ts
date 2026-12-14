import type { AccountType } from '../../../domain/value-object/account-details.value-object.js';
import type { AdvisorStatus } from '../../../domain/advisor/advisor.aggregate-root.js';

/**
 * Initial data of the cut (section 4.1 of the statement). Document and
 * account numbers are in the clear only here: the seeder stores them hashed
 * and encrypted like any other advisor.
 */
export const ADVISOR_ZONES = ['ANT-03', 'ANT-07', 'VAL-02', 'CUN-11'];

export interface SeedAdvisor {
  code: string;
  documentType: string;
  documentNumber: string;
  firstNames: string;
  lastNames: string;
  birthDate: string;
  mobilePhone: string;
  email: string | null;
  zone: string;
  status: AdvisorStatus;
  enrollmentCampaign: string;
  withdrawalCampaign: string | null;
  account: { bank: string; type: AccountType; number: string };
}

export const SEED_ADVISORS: SeedAdvisor[] = [
  {
    code: 'A-104233',
    documentType: 'CC',
    documentNumber: '1036654321',
    firstNames: 'Luz Dary',
    lastNames: 'Restrepo Gil',
    birthDate: '1985-03-14',
    mobilePhone: '3104567890',
    email: 'luzdary.r@correo.co',
    zone: 'ANT-07',
    status: 'ACTIVE',
    enrollmentCampaign: '2019-05',
    withdrawalCampaign: null,
    account: { bank: 'NEQUI', type: 'WALLET', number: '3104567890' },
  },
  {
    code: 'A-098112',
    documentType: 'CC',
    documentNumber: '43512987',
    firstNames: 'Gloria Inés',
    lastNames: 'Arango Mesa',
    birthDate: '1971-08-02',
    mobilePhone: '3112347781',
    email: null,
    zone: 'ANT-03',
    status: 'WITHDRAWN',
    enrollmentCampaign: '2017-11',
    withdrawalCampaign: '2026-16',
    account: { bank: 'BANCOLOMBIA', type: 'SAVINGS', number: '24518934410' },
  },
  {
    code: 'A-110457',
    documentType: 'CC',
    documentNumber: '1001234567',
    firstNames: 'Yuliana Andrea',
    lastNames: 'Ospina Ruiz',
    birthDate: '1998-11-23',
    mobilePhone: '3209876543',
    email: 'yuli.ospina@correo.co',
    zone: 'ANT-07',
    status: 'WITHDRAWN',
    enrollmentCampaign: '2021-02',
    withdrawalCampaign: '2026-17',
    account: { bank: 'DAVIVIENDA', type: 'SAVINGS', number: '0550488812345' },
  },
  {
    code: 'A-087301',
    documentType: 'CC',
    documentNumber: '32109876',
    firstNames: 'María Eugenia',
    lastNames: 'Zapata Londoño',
    birthDate: '1966-05-30',
    mobilePhone: '3014455667',
    email: null,
    zone: 'VAL-02',
    status: 'WITHDRAWN',
    enrollmentCampaign: '2014-07',
    withdrawalCampaign: '2025-09',
    account: { bank: 'BOGOTA', type: 'CHECKING', number: '987654321' },
  },
  {
    code: 'A-121890',
    documentType: 'CE',
    documentNumber: '7712345',
    firstNames: 'Daniela',
    lastNames: 'Rivas Pérez',
    birthDate: '1993-01-09',
    mobilePhone: '3054321098',
    email: 'drivas@correo.co',
    zone: 'CUN-11',
    status: 'ACTIVE',
    enrollmentCampaign: '2026-18',
    withdrawalCampaign: null,
    account: { bank: 'BBVA', type: 'SAVINGS', number: '001302220198765' },
  },
  {
    code: 'A-121891',
    documentType: 'PPT',
    documentNumber: '5123456',
    firstNames: 'Andreína Carolina',
    lastNames: 'Gómez Salas',
    birthDate: '2001-06-17',
    mobilePhone: '3186655443',
    email: null,
    zone: 'CUN-11',
    status: 'ACTIVE',
    enrollmentCampaign: '2026-18',
    withdrawalCampaign: null,
    account: { bank: 'DAVIPLATA', type: 'WALLET', number: '3186655443' },
  },
];
