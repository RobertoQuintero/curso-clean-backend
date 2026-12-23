import { describe, expect, test } from 'vitest';
import { CreatePaymentUseCase } from '../../../../src/payments/application/use-cases/create-payment.use-case.ts';
import { InMemoryPaymentRepository } from '../../../../src/payments/infrastructure/repositories/in-memory.payment-repository.ts';
import { Payment } from '../../../../src/payments/domain/entities/payment.entity.ts';
import type { PaymentRepository } from '../../../../src/payments/domain/repositories/payment.repository.ts';
import type { IdGenerator } from '../../../../src/shared/domain/services/id-generator.service.ts';
import type { Clock } from '../../../../src/shared/domain/services/clock.service.ts';
import {
  ConflictError,
  ValidationError,
} from '../../../../src/shared/domain/errors/domain.errors.ts';

const fixedId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const customerId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';
const fixedDate = new Date('2026-01-15T10:00:00.000Z');

// Doble de prueba que implementa el contrato del dominio y devuelve siempre el mismo id.
class FixedIdGenerator implements IdGenerator {
  private readonly id: string;

  constructor(id: string = fixedId) {
    this.id = id;
  }

  generate(): string {
    return this.id;
  }
}

// Doble de prueba que implementa el contrato del dominio y devuelve siempre la misma fecha.
class FixedClock implements Clock {
  now(): Date {
    return fixedDate;
  }
}

// Doble de prueba que implementa el contrato del dominio y registra las llamadas a save.
class SpyPaymentRepository implements PaymentRepository {
  readonly saved: Payment[] = [];
  private readonly existing: Payment | undefined;

  constructor(existing?: Payment) {
    this.existing = existing;
  }

  async findById(id: string): Promise<Payment | undefined> {
    return this.existing?.id === id ? this.existing : undefined;
  }

  async findByReference(reference: string): Promise<Payment | undefined> {
    return this.existing?.reference === reference ? this.existing : undefined;
  }

  async findAll(): Promise<Payment[]> {
    return this.existing ? [this.existing] : [];
  }

  async save(payment: Payment): Promise<void> {
    this.saved.push(payment);
  }
}

const validInput = { amount: 150, reference: 'REF-001', customerId };

describe('CreatePaymentUseCase', () => {
  test('crea un pago nuevo y lo devuelve', async () => {
    const repository = new InMemoryPaymentRepository();
    const useCase = new CreatePaymentUseCase(repository, new FixedIdGenerator(), new FixedClock());

    const payment = await useCase.execute(validInput);

    expect(payment).toBeInstanceOf(Payment);
    expect(payment.amount).toBe(150);
    expect(payment.reference).toBe('REF-001');
    expect(payment.customerId).toBe(customerId);
    await expect(repository.findById(fixedId)).resolves.toBe(payment);
  });

  test('asigna el id del generador, las fechas del reloj y el estado pending', async () => {
    const useCase = new CreatePaymentUseCase(
      new SpyPaymentRepository(),
      new FixedIdGenerator(),
      new FixedClock()
    );

    const payment = await useCase.execute(validInput);

    expect(payment.id).toBe(fixedId);
    expect(payment.createdAt).toBe(fixedDate);
    expect(payment.updatedAt).toBe(fixedDate);
    expect(payment.status).toBe('pending');
  });

  test('guarda exactamente el pago que devuelve', async () => {
    const repository = new SpyPaymentRepository();
    const useCase = new CreatePaymentUseCase(repository, new FixedIdGenerator(), new FixedClock());

    const payment = await useCase.execute(validInput);

    expect(repository.saved).toHaveLength(1);
    expect(repository.saved[0]).toBe(payment);
  });

  test.each(['REF-001', '  REF-001  '])(
    'rechaza una referencia ya registrada %j y no llama a save',
    async (reference) => {
      const existing = Payment.create({
        ...validInput,
        id: '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e',
        createdAt: fixedDate,
        updatedAt: fixedDate,
      });
      const repository = new SpyPaymentRepository(existing);
      const useCase = new CreatePaymentUseCase(repository, new FixedIdGenerator(), new FixedClock());

      await expect(useCase.execute({ ...validInput, reference })).rejects.toThrow(
        new ConflictError('La referencia ya está registrada')
      );
      expect(repository.saved).toHaveLength(0);
    }
  );

  test.each([
    [{ amount: 0 }, 'El monto debe ser un número mayor que 0.'],
    [{ reference: '   ' }, 'La referencia es obligatoria.'],
    [{ customerId: 'cliente-1' }, 'El customerId debe ser un UUID válido.'],
  ])('propaga el error de validación y no guarda nada %#', async (overrides, message) => {
    const repository = new SpyPaymentRepository();
    const useCase = new CreatePaymentUseCase(repository, new FixedIdGenerator(), new FixedClock());

    await expect(useCase.execute({ ...validInput, ...overrides })).rejects.toThrow(
      new ValidationError(message)
    );
    expect(repository.saved).toHaveLength(0);
  });

  test('rechaza un id inválido del generador y no guarda nada', async () => {
    const repository = new SpyPaymentRepository();
    const useCase = new CreatePaymentUseCase(
      repository,
      new FixedIdGenerator('no-es-uuid'),
      new FixedClock()
    );

    await expect(useCase.execute(validInput)).rejects.toThrow(
      new ValidationError('El id debe ser un UUID válido.')
    );
    expect(repository.saved).toHaveLength(0);
  });
});
