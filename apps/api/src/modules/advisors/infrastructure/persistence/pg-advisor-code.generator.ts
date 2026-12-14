import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AdvisorCodeGenerator } from '../../domain/advisor/advisor-code.generator.js';
import { AdvisorCode } from '../../domain/value-object/advisor-code.value-object.js';

export const ADVISOR_CODE_SEQUENCE = 'advisor_code_seq';

/**
 * A PostgreSQL sequence hands each caller its own number, even when many
 * requests arrive at once. "Highest code plus one" (what the old application
 * did) lets two requests read the same maximum. A failed enrollment leaves a
 * gap in the numbers; that is the price of never repeating one.
 */
@Injectable()
export class PgAdvisorCodeGenerator extends AdvisorCodeGenerator {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async next(): Promise<AdvisorCode> {
    const rows: { value: string }[] = await this.dataSource.query(
      `SELECT nextval('${ADVISOR_CODE_SEQUENCE}') AS value`,
    );
    return AdvisorCode.fromSequence(Number(rows[0].value));
  }
}
