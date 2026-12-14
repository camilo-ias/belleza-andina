import { IsString, MaxLength } from 'class-validator';

/**
 * Checks only the shape of the request (400 when malformed). Whether the
 * document is valid is a business rule: the domain answers 422.
 */
export class LookupAdvisorHttpDto {
  @IsString()
  @MaxLength(10)
  tipoDocumento: string;

  @IsString()
  @MaxLength(20)
  numeroDocumento: string;
}
