import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseFilters,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { SkipEnvelope } from '../../../../shared/http/decorators/skip-envelope.decorator.js';
import { EnrollAdvisorCommand } from '../../application/commands/enroll-advisor/enroll-advisor.command.js';
import { LookupAdvisorQuery } from '../../application/queries/lookup-advisor/lookup-advisor.query.js';
import { AdvisorValidationExceptionFilter } from './advisor-validation.exception-filter.js';
import { EnrollAdvisorHttpDto } from './http-dto/input/enroll-advisor.http-dto.js';
import { LookupAdvisorHttpDto } from './http-dto/input/lookup-advisor.http-dto.js';
import {
  toAdvisorLookupResponse,
  type AdvisorLookupResponse,
} from './http-dto/output/advisor-lookup.response.js';
import {
  toEnrollmentResponse,
  type EnrollmentResponse,
} from './http-dto/output/enrollment.response.js';

/**
 * The path and the bodies are Spanish because the public contract requires it.
 * Success responses skip the `{ success, data }` envelope for the same reason.
 */
@Controller({ path: 'asesoras', version: '1' })
@SkipEnvelope()
@UseFilters(AdvisorValidationExceptionFilter)
export class AdvisorController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  /** A lookup is a read, so it answers 200 even though it is a POST. */
  @Post('consultas')
  @HttpCode(HttpStatus.OK)
  async lookup(
    @Body() body: LookupAdvisorHttpDto,
  ): Promise<AdvisorLookupResponse> {
    const view = await this.queryBus.execute(
      new LookupAdvisorQuery(body.tipoDocumento, body.numeroDocumento),
    );
    return toAdvisorLookupResponse(view);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async enroll(
    @Body() body: EnrollAdvisorHttpDto,
  ): Promise<EnrollmentResponse> {
    const view = await this.commandBus.execute(
      new EnrollAdvisorCommand(body.toData()),
    );
    return toEnrollmentResponse(view);
  }
}
