import { describe, expect, test } from 'vitest';
import { FindAllPaymentsUseCase } from '../../../../src/payments/application/use-cases/find-all-payments.use-case.ts';
import { InMemoryPaymentRepository } from '../../../../src/payments/infrastructure/repositories/in-memory.payment-repository.ts';
import { Payment } from '../../../../src/payments/domain/entities/payment.entity.ts';

const customerId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';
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

describe('FindAllPaymentsUseCase', () => {
  test('devuelve una lista vacía si no hay pagos', async () => {
    const useCase = new FindAllPaymentsUseCase(new InMemoryPaymentRepository());

    await expect(useCase.execute()).resolves.toEqual([]);
  });

  test('devuelve todos los pagos registrados', async () => {
    const repository = new InMemoryPaymentRepository();
    const first = buildPayment('3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c', 'REF-001');
    const second = buildPayment('1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e', 'REF-002');
    await repository.save(first);
    await repository.save(second);
    const useCase = new FindAllPaymentsUseCase(repository);

    await expect(useCase.execute()).resolves.toEqual([first, second]);
  });
});
