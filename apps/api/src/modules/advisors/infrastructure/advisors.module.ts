import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EnrollAdvisorHandler } from '../application/commands/enroll-advisor/enroll-advisor.handler.js';
import { LookupAdvisorHandler } from '../application/queries/lookup-advisor/lookup-advisor.handler.js';
import { AdvisorCodeGenerator } from '../domain/advisor/advisor-code.generator.js';
import { AdvisorRepository } from '../domain/advisor/advisor.repository.js';
import { CurrentCampaign } from '../domain/advisor/current-campaign.js';
import { ZoneCatalog } from '../domain/advisor/zone-catalog.js';
import { ConfigCurrentCampaign } from './config-current-campaign.js';
import { AdvisorController } from './http/advisor.controller.js';
import { AdvisorMapper } from './persistence/advisor.mapper.js';
import { AdvisorOrmEntity } from './persistence/advisor.orm-entity.js';
import { CommissionAccountOrmEntity } from './persistence/commission-account.orm-entity.js';
import { PgAdvisorCodeGenerator } from './persistence/pg-advisor-code.generator.js';
import { AdvisorsBootstrap } from './persistence/seed/advisors.bootstrap.js';
import { TypeOrmAdvisorRepository } from './persistence/typeorm-advisor.repository.js';
import { SensitiveDataProtector } from './security/sensitive-data-protector.js';
import { StaticZoneCatalog } from './static-zone-catalog.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([AdvisorOrmEntity, CommissionAccountOrmEntity]),
  ],
  controllers: [AdvisorController],
  providers: [
    EnrollAdvisorHandler,
    LookupAdvisorHandler,
    { provide: AdvisorRepository, useClass: TypeOrmAdvisorRepository },
    { provide: AdvisorCodeGenerator, useClass: PgAdvisorCodeGenerator },
    { provide: ZoneCatalog, useClass: StaticZoneCatalog },
    { provide: CurrentCampaign, useClass: ConfigCurrentCampaign },
    {
      provide: SensitiveDataProtector,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new SensitiveDataProtector(
          Buffer.from(
            config.getOrThrow<string>('advisors.encryptionKey'),
            'base64',
          ),
          config.getOrThrow<string>('advisors.documentPepper'),
        ),
    },
    AdvisorMapper,
    AdvisorsBootstrap,
  ],
})
export class AdvisorsModule {}
