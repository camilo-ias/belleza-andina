import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ConfigService } from '@nestjs/config';
import { VersioningType } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { API_VERSION_HEADER } from './config/constants.js';

async function bootstrap() {
  // bufferLogs holds the startup logs until pino takes over.
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  // Lets ObservabilityModule send the last traces and logs when the container stops.
  app.enableShutdownHooks();
  const config = app.get(ConfigService);

  app.useSecurityHeaders();
  app.enableCsrfProtection();

  app.enableCors({
    origin: config.getOrThrow<string[]>('app.corsOrigin'),
    allowedHeaders: ['Content-Type', 'Authorization', API_VERSION_HEADER],
  });

  app.enableVersioning({
    defaultVersion: '1',
    type: VersioningType.HEADER,
    header: API_VERSION_HEADER,
  });
  await app.listen(config.getOrThrow<number>('app.port'));
}
await bootstrap();
