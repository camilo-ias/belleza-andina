import { describe, expect, it } from 'vitest';
import type { WithdrawnLookup } from '../api/advisor.types';
import { buildEnrollRequest } from './build-enroll-request';
import type { EnrollmentFormValues } from './enrollment-schema';

const document = {
  tipoDocumento: 'CC',
  numeroDocumento: '1036654321',
} as const;

const values: EnrollmentFormValues = {
  nombres: ' Luz Dary ',
  apellidos: 'Restrepo Gil',
  fechaNacimiento: '1985-03-14',
  celular: '3104567890',
  correo: '',
  zona: 'ANT-07',
  cuenta: { tipo: 'BILLETERA', banco: 'NEQUI', numero: '3104567890' },
};

const withdrawn: WithdrawnLookup = {
  estado: 'RETIRADA',
  codigo: 'A-098112',
  nombres: 'Gloria Inés',
  apellidos: 'Arango Mesa',
  zona: 'ANT-03',
  celularTerminacion: '7781',
  correo: 'g@correo.co',
  cuenta: { banco: 'BANCOLOMBIA', tipo: 'AHORROS', terminacion: '4410' },
  campanaRetiro: '2026-16',
  puedeReingresar: true,
  campanaPosibleReingreso: '2027-01',
};

describe('buildEnrollRequest', () => {
  it('sends every field for a new advisor and omits an empty email', () => {
    expect(buildEnrollRequest(document, values, null)).toEqual({
      ...document,
      nombres: 'Luz Dary',
      apellidos: 'Restrepo Gil',
      zona: 'ANT-07',
      fechaNacimiento: '1985-03-14',
      celular: '3104567890',
      cuenta: { tipo: 'BILLETERA', banco: 'NEQUI', numero: '3104567890' },
    });
  });

  it('omits birth date, phone and account in a re-entry that keeps them', () => {
    const request = buildEnrollRequest(
      document,
      {
        ...values,
        celular: '',
        correo: 'g@correo.co',
        cuenta: { tipo: '', banco: '', numero: '' },
      },
      withdrawn,
    );
    expect(request).toEqual({
      ...document,
      nombres: 'Luz Dary',
      apellidos: 'Restrepo Gil',
      zona: 'ANT-07',
      correo: 'g@correo.co',
    });
  });

  it('clears the email when the returning advisor removes it', () => {
    const request = buildEnrollRequest(
      document,
      { ...values, correo: '', celular: '' },
      withdrawn,
    );
    expect(request.correo).toBeNull();
  });
});
