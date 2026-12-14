// Nest loads it in the app; @Type() from class-transformer needs it.
import 'reflect-metadata';
import { plainToInstance, Type } from 'class-transformer';
import {
  IsInt,
  IsString,
  Min,
  MinLength,
  validate,
  ValidateNested,
} from 'class-validator';
import { ValidationException } from '../../exceptions/validation.exception.js';
import { validationExceptionFactory } from './validation-exception.factory.js';

class AddressDto {
  @IsString({ message: 'city must be text' })
  city: string;
}

class OrderItemDto {
  @IsInt({ message: 'quantity must be a whole number' })
  @Min(1, { message: 'quantity must be at least 1' })
  quantity: number;
}

class CreateOrderDto {
  @IsString({ message: 'customer must be text' })
  @MinLength(2, { message: 'customer must have at least 2 characters' })
  customer: string;

  @ValidateNested()
  @Type(() => AddressDto)
  address: AddressDto;

  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];
}

const validOrder = {
  customer: 'Ada',
  address: { city: 'Lisbon' },
  items: [{ quantity: 1 }],
};

// Validates the way the global ValidationPipe in AppModule does, so the
// factory receives the same errors it gets in a real request.
async function exceptionFor(payload: object): Promise<ValidationException> {
  const dto = plainToInstance(CreateOrderDto, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return validationExceptionFactory(errors);
}

describe('validationExceptionFactory', () => {
  it('reports every rule a field breaks under the field name', async () => {
    const exception = await exceptionFor({ ...validOrder, customer: 7 });

    expect(exception).toBeInstanceOf(ValidationException);
    expect(exception.message).toBe('Validation failed');
    expect(exception.details).toEqual({
      fields: {
        customer: expect.arrayContaining([
          'customer must be text',
          'customer must have at least 2 characters',
        ]),
      },
    });
  });

  it('uses dotted paths for nested objects and array items', async () => {
    const exception = await exceptionFor({
      ...validOrder,
      address: { city: 42 },
      items: [{ quantity: 1 }, { quantity: 0 }],
    });

    expect(exception.details).toEqual({
      fields: {
        'address.city': ['city must be text'],
        'items.1.quantity': ['quantity must be at least 1'],
      },
    });
  });

  it('reports properties the DTO does not declare', async () => {
    const exception = await exceptionFor({ ...validOrder, role: 'admin' });

    expect(exception.details).toEqual({
      fields: { role: [expect.stringContaining('role')] },
    });
  });
});
