import { Type } from 'class-transformer';
import {
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import type { EnrollAdvisorData } from '../../../../application/commands/enroll-advisor/enroll-advisor.command.js';
import { accountTypeFromContract } from '../../account-type.mapping.js';

export class AccountHttpDto {
  @IsString()
  @MaxLength(20)
  banco: string;

  @IsString()
  @MaxLength(20)
  tipo: string;

  @IsString()
  @MaxLength(30)
  numero: string;
}

/**
 * Checks the shape of the request: types, presence and generous size limits.
 * The business rules (lengths, formats, age, zone, account) belong to the
 * domain and are answered with a 422 listing every field.
 *
 * Optional fields: a returning advisor omits them to keep what is registered.
 * Whether they are required is decided later, once we know if she exists.
 */
export class EnrollAdvisorHttpDto {
  @IsString()
  @MaxLength(10)
  tipoDocumento: string;

  @IsString()
  @MaxLength(20)
  numeroDocumento: string;

  @IsString()
  @MaxLength(100)
  nombres: string;

  @IsString()
  @MaxLength(100)
  apellidos: string;

  @IsString()
  @MaxLength(20)
  zona: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  fechaNacimiento?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  celular?: string;

  /** `null` clears it; omitting it keeps the registered one. */
  @IsOptional()
  @MaxLength(254)
  correo?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => AccountHttpDto)
  cuenta?: AccountHttpDto;

  toData(): EnrollAdvisorData {
    return {
      documentType: this.tipoDocumento,
      documentNumber: this.numeroDocumento,
      firstNames: this.nombres,
      lastNames: this.apellidos,
      zone: this.zona,
      birthDate: this.fechaNacimiento,
      mobilePhone: this.celular,
      email: this.correo,
      account: this.cuenta && {
        bank: this.cuenta.banco,
        type: accountTypeFromContract(this.cuenta.tipo),
        number: this.cuenta.numero,
      },
    };
  }
}
