import { ValidationPipe, VersioningType } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { GlobalExceptionFilter } from '../../../../shared/filters/global-exception.filter.js';
import { ResponseEnvelopeInterceptor } from '../../../../shared/http/interceptors/response-envelope.interceptor.js';
import { validationExceptionFactory } from '../../../../shared/http/pipes/validation-exception.factory.js';
import {
  AdvisorAlreadyActiveError,
  InvalidAdvisorDataError,
  InvalidAdvisorFieldError,
} from '../../domain/advisor/advisor.errors.js';
import { AdvisorController } from './advisor.controller.js';

const validEnrollment = {
  tipoDocumento: 'CC',
  numeroDocumento: '1017234471',
  nombres: 'Marta Lucía',
  apellidos: 'Pérez Gómez',
  fechaNacimiento: '1990-05-20',
  celular: '3101234567',
  correo: 'marta@correo.co',
  zona: 'ANT-07',
  cuenta: { banco: 'NEQUI', tipo: 'BILLETERA', numero: '3101234567' },
};

describe('AdvisorController', () => {
  let app: INestApplication;
  let url: string;
  const commandBus = { execute: vi.fn() };
  const queryBus = { execute: vi.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AdvisorController],
      providers: [
        { provide: CommandBus, useValue: commandBus },
        { provide: QueryBus, useValue: queryBus },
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
    }).compile();
    app = module.createNestApplication();
    app.enableVersioning({
      defaultVersion: '1',
      type: VersioningType.HEADER,
      header: 'Api-Version',
    });
    await app.listen(0);
    url = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  const post = (path: string, body: unknown) =>
    fetch(`${url}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Api-Version': '1' },
      body: JSON.stringify(body),
    });

  describe('POST /asesoras/consultas', () => {
    it('answers 200 with the plain contract body', async () => {
      queryBus.execute.mockResolvedValue({
        status: 'WITHDRAWN',
        code: 'A-098112',
        firstNames: 'Gloria Inés',
        lastNames: 'Arango Mesa',
        zone: 'ANT-03',
        mobilePhoneLast4: '7781',
        email: null,
        account: { bank: 'BANCOLOMBIA', type: 'SAVINGS', last4: '4410' },
        withdrawalCampaign: '2026-16',
        canReenter: true,
        earliestReentryCampaign: '2027-01',
      });

      const response = await post('/asesoras/consultas', {
        tipoDocumento: 'CC',
        numeroDocumento: '43512987',
      });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        estado: 'RETIRADA',
        codigo: 'A-098112',
        nombres: 'Gloria Inés',
        apellidos: 'Arango Mesa',
        zona: 'ANT-03',
        celularTerminacion: '7781',
        correo: null,
        cuenta: { banco: 'BANCOLOMBIA', tipo: 'AHORROS', terminacion: '4410' },
        campanaRetiro: '2026-16',
        puedeReingresar: true,
        campanaPosibleReingreso: '2027-01',
      });
    });

    it('answers NO_REGISTRADA', async () => {
      queryBus.execute.mockResolvedValue({ status: 'NOT_REGISTERED' });

      const response = await post('/asesoras/consultas', {
        tipoDocumento: 'CC',
        numeroDocumento: '99999999',
      });

      expect(await response.json()).toEqual({ estado: 'NO_REGISTRADA' });
    });

    it('answers 400 when the body is malformed', async () => {
      const response = await post('/asesoras/consultas', {
        tipoDocumento: 'CC',
      });

      expect(response.status).toBe(400);
      expect(queryBus.execute).not.toHaveBeenCalled();
    });

    it('answers 422 with the field list when the document breaks a rule', async () => {
      queryBus.execute.mockRejectedValue(
        new InvalidAdvisorFieldError('numeroDocumento', 'Documento inválido'),
      );

      const response = await post('/asesoras/consultas', {
        tipoDocumento: 'CC',
        numeroDocumento: '0123',
      });

      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({
        errores: [{ campo: 'numeroDocumento', mensaje: 'Documento inválido' }],
      });
    });
  });

  describe('POST /asesoras', () => {
    it('answers 201 and translates the request and the response', async () => {
      commandBus.execute.mockResolvedValue({
        code: 'A-121892',
        status: 'ACTIVE',
        reentry: false,
        enrollmentCampaign: '2027-01',
        account: { bank: 'NEQUI', type: 'WALLET', last4: '4567' },
      });

      const response = await post('/asesoras', validEnrollment);

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({
        codigo: 'A-121892',
        estado: 'ACTIVA',
        reingreso: false,
        campanaIngreso: '2027-01',
        cuenta: { banco: 'NEQUI', tipo: 'BILLETERA', terminacion: '4567' },
      });
      expect(commandBus.execute.mock.calls[0][0].data).toEqual({
        documentType: 'CC',
        documentNumber: '1017234471',
        firstNames: 'Marta Lucía',
        lastNames: 'Pérez Gómez',
        zone: 'ANT-07',
        birthDate: '1990-05-20',
        mobilePhone: '3101234567',
        email: 'marta@correo.co',
        account: { bank: 'NEQUI', type: 'WALLET', number: '3101234567' },
      });
    });

    it('accepts a reentry without birth date, phone, email or account', async () => {
      commandBus.execute.mockResolvedValue({
        code: 'A-098112',
        status: 'ACTIVE',
        reentry: true,
        enrollmentCampaign: '2017-11',
        account: { bank: 'BANCOLOMBIA', type: 'SAVINGS', last4: '4410' },
      });

      const response = await post('/asesoras', {
        tipoDocumento: 'CC',
        numeroDocumento: '43512987',
        nombres: 'Gloria Inés',
        apellidos: 'Arango Mesa',
        zona: 'ANT-03',
      });

      expect(response.status).toBe(201);
      expect((await response.json()).reingreso).toBe(true);
    });

    it('keeps an unknown account type so the domain rejects it', async () => {
      commandBus.execute.mockRejectedValue(
        new InvalidAdvisorDataError([
          { field: 'cuenta.tipo', message: 'Tipo inválido' },
        ]),
      );

      const response = await post('/asesoras', {
        ...validEnrollment,
        cuenta: { banco: 'NEQUI', tipo: 'PRESTAMO', numero: '3101234567' },
      });

      expect(commandBus.execute.mock.calls[0][0].data.account.type).toBe(
        'PRESTAMO',
      );
      expect(response.status).toBe(422);
    });

    it('answers 422 listing every invalid field', async () => {
      commandBus.execute.mockRejectedValue(
        new InvalidAdvisorDataError([
          { field: 'nombres', message: 'Muy corto' },
          { field: 'cuenta.numero', message: 'Número inválido' },
        ]),
      );

      const response = await post('/asesoras', validEnrollment);

      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({
        errores: [
          { campo: 'nombres', mensaje: 'Muy corto' },
          { campo: 'cuenta.numero', mensaje: 'Número inválido' },
        ],
      });
    });

    it('answers 409 when the person is already active', async () => {
      commandBus.execute.mockRejectedValue(
        new AdvisorAlreadyActiveError('A-121540'),
      );

      const response = await post('/asesoras', validEnrollment);

      expect(response.status).toBe(409);
    });

    it.each([
      ['an unknown field', { ...validEnrollment, rol: 'admin' }],
      ['a missing required field', { ...validEnrollment, zona: undefined }],
      [
        'a malformed account',
        { ...validEnrollment, cuenta: { banco: 'NEQUI' } },
      ],
    ])('answers 400 for %s', async (_name, body) => {
      const response = await post('/asesoras', body);

      expect(response.status).toBe(400);
      expect(commandBus.execute).not.toHaveBeenCalled();
    });

    it('accepts a null email to clear it', async () => {
      commandBus.execute.mockResolvedValue({
        code: 'A-098112',
        status: 'ACTIVE',
        reentry: true,
        enrollmentCampaign: '2017-11',
        account: { bank: 'BANCOLOMBIA', type: 'SAVINGS', last4: '4410' },
      });

      const response = await post('/asesoras', {
        ...validEnrollment,
        correo: null,
      });

      expect(response.status).toBe(201);
      expect(commandBus.execute.mock.calls[0][0].data.email).toBeNull();
    });
  });
});
