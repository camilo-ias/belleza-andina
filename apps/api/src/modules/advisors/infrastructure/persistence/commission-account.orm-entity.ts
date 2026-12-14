import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { AdvisorOrmEntity } from './advisor.orm-entity.js';

@Entity({ name: 'commission_accounts' })
// An advisor has exactly one current account (the other ones are history).
@Index('uq_commission_accounts_one_current', ['advisorCode'], {
  unique: true,
  where: '"is_current" = true',
})
@Check(
  'chk_commission_accounts_type',
  `"type" IN ('SAVINGS', 'CHECKING', 'WALLET')`,
)
export class CommissionAccountOrmEntity {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Column({ name: 'advisor_code', type: 'varchar', length: 8 })
  advisorCode: string;

  @ManyToOne(() => AdvisorOrmEntity, (advisor) => advisor.accounts, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'advisor_code' })
  // Relation<> keeps the circular import between the two entities from breaking at load time.
  advisor: Relation<AdvisorOrmEntity>;

  @Column({ type: 'varchar', length: 20 })
  bank: string;

  @Column({ type: 'varchar', length: 10 })
  type: string;

  @Column({ name: 'account_number_encrypted', type: 'bytea' })
  accountNumberEncrypted: Buffer;

  @Column({ name: 'is_current', type: 'boolean' })
  isCurrent: boolean;

  @Column({ name: 'current_since', type: 'timestamptz' })
  currentSince: Date;

  @Column({ name: 'replaced_at', type: 'timestamptz', nullable: true })
  replacedAt: Date | null;
}
