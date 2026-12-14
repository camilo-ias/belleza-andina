import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import type { Advisor } from '../../domain/advisor/advisor.aggregate-root.js';
import {
  ConcurrentAdvisorUpdateError,
  DuplicateAdvisorError,
} from '../../domain/advisor/advisor.errors.js';
import { AdvisorRepository } from '../../domain/advisor/advisor.repository.js';
import type { IdDocument } from '../../domain/value-object/id-document.value-object.js';
import { SensitiveDataProtector } from '../security/sensitive-data-protector.js';
import { AdvisorMapper } from './advisor.mapper.js';
import { AdvisorOrmEntity } from './advisor.orm-entity.js';
import { CommissionAccountOrmEntity } from './commission-account.orm-entity.js';

const UNIQUE_VIOLATION = '23505';
const DOCUMENT_CONSTRAINT = 'uq_advisors_document';

@Injectable()
export class TypeOrmAdvisorRepository extends AdvisorRepository {
  constructor(
    @InjectRepository(AdvisorOrmEntity)
    private readonly repository: Repository<AdvisorOrmEntity>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly mapper: AdvisorMapper,
    private readonly protector: SensitiveDataProtector,
  ) {
    super();
  }

  async findByDocument(document: IdDocument): Promise<Advisor | null> {
    const entity = await this.repository.findOne({
      where: {
        documentType: document.type,
        documentHash: this.protector.hashDocument(document.number),
      },
      relations: { accounts: true },
    });
    return entity ? this.mapper.toDomain(entity) : null;
  }

  async add(advisor: Advisor): Promise<void> {
    const { accounts, ...row } = this.mapper.toOrmEntity(advisor);
    try {
      await this.dataSource.transaction(async (manager) => {
        await manager.insert(AdvisorOrmEntity, row);
        await manager.insert(CommissionAccountOrmEntity, accounts);
      });
    } catch (error) {
      // The unique constraint, not a prior lookup, is what keeps one code
      // per person when two requests arrive at the same time.
      if (this.isDocumentViolation(error)) throw new DuplicateAdvisorError();
      throw error;
    }
  }

  async save(advisor: Advisor): Promise<void> {
    const { accounts, ...row } = this.mapper.toOrmEntity(advisor);

    await this.dataSource.transaction(async (manager) => {
      const result = await manager
        .createQueryBuilder()
        .update(AdvisorOrmEntity)
        .set({
          firstNames: row.firstNames,
          lastNames: row.lastNames,
          mobilePhone: row.mobilePhone,
          email: row.email,
          zone: row.zone,
          status: row.status,
          reentryCampaign: row.reentryCampaign,
          updatedAt: new Date(),
          version: () => 'version + 1',
        })
        .where('code = :code AND version = :version', {
          code: row.code,
          version: row.version,
        })
        .execute();
      // Someone saved this advisor after we read it: do not overwrite them.
      if (!result.affected) throw new ConcurrentAdvisorUpdateError(row.code);

      // Replaced accounts are updated before the new one is inserted, so there
      // is never a moment with two current accounts.
      const stored = await manager.find(CommissionAccountOrmEntity, {
        select: { id: true },
        where: { advisorCode: row.code },
      });
      const storedIds = new Set(stored.map((account) => account.id));
      for (const account of accounts.filter((a) => storedIds.has(a.id))) {
        await manager.update(CommissionAccountOrmEntity, account.id, {
          isCurrent: account.isCurrent,
          replacedAt: account.replacedAt,
        });
      }
      const created = accounts.filter((a) => !storedIds.has(a.id));
      if (created.length > 0) {
        await manager.insert(CommissionAccountOrmEntity, created);
      }
    });
  }

  private isDocumentViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) return false;
    const driverError = error.driverError as
      { code?: string; constraint?: string } | undefined;
    return (
      driverError?.code === UNIQUE_VIOLATION &&
      driverError.constraint === DOCUMENT_CONSTRAINT
    );
  }
}
