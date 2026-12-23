import { describe, expect, test } from 'vitest';
import { InMemoryPaymentRepository } from '../../../../src/payments/infrastructure/repositories/in-memory.payment-repository.ts';
import { Payment } from '../../../../src/payments/domain/entities/payment.entity.ts';
import { ConflictError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const firstId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const secondId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';
const customerId = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
const fixedDate = new Date('2026-01-15T10:00:00.000Z');

function buildPayment(id: string, reference: string): Payment {
  return Payment.create({
    id,
    amount: 100,
    reference,
    customerId,
    createdAt: fixedDate,
    updatedAt: fixedDate,
  });
}

describe('InMemoryPaymentRepository', () => {
  test('devuelve undefined si no existe un pago con ese id', async () => {
    const repository = new InMemoryPaymentRepository();

    await expect(repository.findById(firstId)).resolves.toBeUndefined();
  });

  test('devuelve una lista vacía si no hay pagos', async () => {
    const repository = new InMemoryPaymentRepository();

    await expect(repository.findAll()).resolves.toEqual([]);
  });

  test('guarda un pago y lo encuentra por id y por referencia', async () => {
    const repository = new InMemoryPaymentRepository();
    const payment = buildPayment(firstId, 'REF-001');

    await repository.save(payment);

    await expect(repository.findById(firstId)).resolves.toBe(payment);
    await expect(repository.findByReference('REF-001')).resolves.toBe(payment);
  });

  test('devuelve todos los pagos guardados', async () => {
    const repository = new InMemoryPaymentRepository();
    const first = buildPayment(firstId, 'REF-001');
    const second = buildPayment(secondId, 'REF-002');

    await repository.save(first);
    await repository.save(second);

    await expect(repository.findAll()).resolves.toEqual([first, second]);
  });

  test('rechaza guardar un id ya registrado', async () => {
    const repository = new InMemoryPaymentRepository();
    const original = buildPayment(firstId, 'REF-001');
    await repository.save(original);

    await expect(repository.save(buildPayment(firstId, 'REF-002'))).rejects.toThrow(
      new ConflictError('El pago ya está registrado')
    );
    await expect(repository.findById(firstId)).resolves.toBe(original);
  });

  test('rechaza guardar una referencia ya registrada', async () => {
    const repository = new InMemoryPaymentRepository();
    await repository.save(buildPayment(firstId, 'REF-001'));

    await expect(repository.save(buildPayment(secondId, 'REF-001'))).rejects.toThrow(
      new ConflictError('La referencia ya está registrada')
    );
    await expect(repository.findById(secondId)).resolves.toBeUndefined();
  });

  test('cada instancia mantiene su propio almacenamiento', async () => {
    const first = new InMemoryPaymentRepository();
    const second = new InMemoryPaymentRepository();

    await first.save(buildPayment(firstId, 'REF-001'));

    await expect(second.findById(firstId)).resolves.toBeUndefined();
  });
});
