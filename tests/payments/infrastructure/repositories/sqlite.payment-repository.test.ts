import Database from 'better-sqlite3';
import { describe, expect, test } from 'vitest';
import { SqlitePaymentRepository } from '../../../../src/payments/infrastructure/repositories/sqlite.payment-repository.ts';
import { Payment, type PaymentStatus } from '../../../../src/payments/domain/entities/payment.entity.ts';
import { ConflictError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const firstId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const secondId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';
const customerId = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';

function buildPayment(id: string, reference: string, status?: PaymentStatus): Payment {
  return Payment.create({
    id,
    amount: 100.55,
    reference,
    customerId,
    status,
    createdAt: new Date('2026-01-15T10:00:00.123Z'),
    updatedAt: new Date('2026-01-16T11:30:00.456Z'),
  });
}

describe('SqlitePaymentRepository', () => {
  test('devuelve undefined si no existe un pago con ese id o referencia', async () => {
    const repository = new SqlitePaymentRepository(new Database(':memory:'));

    await expect(repository.findById(firstId)).resolves.toBeUndefined();
    await expect(repository.findByReference('REF-001')).resolves.toBeUndefined();
  });

  test('devuelve una lista vacía si no hay pagos', async () => {
    const repository = new SqlitePaymentRepository(new Database(':memory:'));

    await expect(repository.findAll()).resolves.toEqual([]);
  });

  test.each(['pending', 'completed', 'failed', 'refunded'] as const)(
    'guarda un pago con estado %s y lo encuentra por id y por referencia',
    async (status) => {
      const repository = new SqlitePaymentRepository(new Database(':memory:'));
      const payment = buildPayment(firstId, 'REF-001', status);

      await repository.save(payment);

      const found = await repository.findById(firstId);
      expect(found).toBeInstanceOf(Payment);
      expect(found).toEqual(payment);
      await expect(repository.findByReference('REF-001')).resolves.toEqual(payment);
    }
  );

  test('devuelve todos los pagos en el orden en que se guardaron', async () => {
    const repository = new SqlitePaymentRepository(new Database(':memory:'));
    const first = buildPayment(secondId, 'REF-002');
    const second = buildPayment(firstId, 'REF-001');

    await repository.save(first);
    await repository.save(second);

    await expect(repository.findAll()).resolves.toEqual([first, second]);
  });

  test('rechaza guardar un id ya registrado y conserva el pago original', async () => {
    const repository = new SqlitePaymentRepository(new Database(':memory:'));
    const original = buildPayment(firstId, 'REF-001');
    await repository.save(original);

    await expect(repository.save(buildPayment(firstId, 'REF-002'))).rejects.toThrow(
      new ConflictError('El pago ya está registrado')
    );
    await expect(repository.findAll()).resolves.toEqual([original]);
  });

  test('rechaza guardar una referencia ya registrada', async () => {
    const repository = new SqlitePaymentRepository(new Database(':memory:'));
    await repository.save(buildPayment(firstId, 'REF-001'));

    await expect(repository.save(buildPayment(secondId, 'REF-001'))).rejects.toThrow(
      new ConflictError('La referencia ya está registrada')
    );
    await expect(repository.findById(secondId)).resolves.toBeUndefined();
  });

  test('conserva los pagos al crear otro repositorio sobre la misma base', async () => {
    const database = new Database(':memory:');
    const payment = buildPayment(firstId, 'REF-001');
    await new SqlitePaymentRepository(database).save(payment);

    const repository = new SqlitePaymentRepository(database);

    await expect(repository.findById(firstId)).resolves.toEqual(payment);
  });

  test('cada base de datos mantiene su propio almacenamiento', async () => {
    const first = new SqlitePaymentRepository(new Database(':memory:'));
    const second = new SqlitePaymentRepository(new Database(':memory:'));

    await first.save(buildPayment(firstId, 'REF-001'));

    await expect(second.findById(firstId)).resolves.toBeUndefined();
  });
});
