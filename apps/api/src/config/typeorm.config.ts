import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions, TypeOrmOptionsFactory } from '@nestjs/typeorm';

@Injectable()
export class TypeOrmConfigService implements TypeOrmOptionsFactory {
  constructor(private readonly config: ConfigService) {}

  async createTypeOrmOptions(
    _connectionName?: string,
  ): Promise<TypeOrmModuleOptions> {
    return {
      type: 'postgres',
      host: this.config.getOrThrow('database.host'),
      port: this.config.getOrThrow('database.port'),
      username: this.config.getOrThrow('database.username'),
      password: this.config.getOrThrow('database.password'),
      database: this.config.getOrThrow('database.name'),
      autoLoadEntities: true,
      synchronize: true,
    };
  }
}
