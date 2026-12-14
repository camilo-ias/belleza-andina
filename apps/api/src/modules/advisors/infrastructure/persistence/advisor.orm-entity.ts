import {
  Check,
  Column,
  Entity,
  Index,
  OneToMany,
  PrimaryColumn,
} from 'typeorm';
import { CommissionAccountOrmEntity } from './commission-account.orm-entity.js';

/**
 * How an advisor is stored. The document and the account number never appear
 * in the clear: see SensitiveDataProtector.
 */
@Entity({ name: 'advisors' })
// One person, one code: the guarantee that no request, retry or race can break.
@Index('uq_advisors_document', ['documentType', 'documentHash'], {
  unique: true,
})
@Check('chk_advisors_status', `"status" IN ('ACTIVE', 'WITHDRAWN')`)
@Check(
  'chk_advisors_withdrawn_has_campaign',
  `"status" <> 'WITHDRAWN' OR "withdrawal_campaign" IS NOT NULL`,
)
@Check('chk_advisors_document_type', `"document_type" IN ('CC', 'CE', 'PPT')`)
export class AdvisorOrmEntity {
  @PrimaryColumn({ type: 'varchar', length: 8 })
  code: string;

  @Column({ name: 'document_type', type: 'varchar', length: 3 })
  documentType: string;

  @Column({ name: 'document_hash', type: 'char', length: 64 })
  documentHash: string;

  @Column({ name: 'document_encrypted', type: 'bytea' })
  documentEncrypted: Buffer;

  @Column({ name: 'first_names', type: 'varchar', length: 60 })
  firstNames: string;

  @Column({ name: 'last_names', type: 'varchar', length: 60 })
  lastNames: string;

  @Column({ name: 'birth_date', type: 'date' })
  birthDate: string;

  @Column({ name: 'mobile_phone', type: 'varchar', length: 10 })
  mobilePhone: string;

  @Column({ type: 'varchar', length: 254, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 10 })
  zone: string;

  @Column({ type: 'varchar', length: 10 })
  status: string;

  @Column({ name: 'enrollment_campaign', type: 'char', length: 7 })
  enrollmentCampaign: string;

  @Column({
    name: 'withdrawal_campaign',
    type: 'char',
    length: 7,
    nullable: true,
  })
  withdrawalCampaign: string | null;

  @Column({ name: 'reentry_campaign', type: 'char', length: 7, nullable: true })
  reentryCampaign: string | null;

  /** Optimistic locking, managed by the repository (not by @VersionColumn: that one does not check). */
  @Column({ type: 'int', default: 0 })
  version: number;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => CommissionAccountOrmEntity, (account) => account.advisor)
  accounts: CommissionAccountOrmEntity[];
}
