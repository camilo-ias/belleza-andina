import { Module, ValidationPipe } from '@nestjs/common';
import { HealthModule } from './modules/health/infrastructure/health.module.js';
import { ConfigModule } from '@nestjs/config';
import appConfig from './config/app.config.js';
import databaseConfig from './config/database.config.js';
import advisorsConfig from './config/advisors.config.js';
import { validateEnv } from './config/env.validation.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TypeOrmConfigService } from './config/typeorm.config.js';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { validationExceptionFactory } from './shared/http/pipes/validation-exception.factory.js';
import { ResponseEnvelopeInterceptor } from './shared/http/interceptors/response-envelope.interceptor.js';
import { GlobalExceptionFilter } from './shared/filters/global-exception.filter.js';
import { CqrsModule } from '@nestjs/cqrs';
import { AdvisorsModule } from './modules/advisors/infrastructure/advisors.module.js';
import { ObservabilityModule } from './shared/observability/observability.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, advisorsConfig],
      validate: validateEnv,
    }),
    ObservabilityModule,
    TypeOrmModule.forRootAsync({
      useClass: TypeOrmConfigService,
    }),
    CqrsModule.forRoot(),
    HealthModule,
    AdvisorsModule,
  ],
  controllers: [],
  providers: [
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseEnvelopeInterceptor },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: validationExceptionFactory,
      }),
    },
  ],
})
export class AppModule {}
