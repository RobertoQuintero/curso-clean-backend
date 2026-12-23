import { describe, expect, test } from 'vitest';
import { FindPaymentByIdUseCase } from '../../../../src/payments/application/use-cases/find-payment-by-id.use-case.ts';
import { InMemoryPaymentRepository } from '../../../../src/payments/infrastructure/repositories/in-memory.payment-repository.ts';
import { Payment } from '../../../../src/payments/domain/entities/payment.entity.ts';
import { NotFoundError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const paymentId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const customerId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';
const fixedDate = new Date('2026-01-15T10:00:00.000Z');

function buildPayment(): Payment {
  return Payment.create({
    id: paymentId,
    amount: 100,
    reference: 'REF-001',
    customerId,
    createdAt: fixedDate,
    updatedAt: fixedDate,
  });
}

describe('FindPaymentByIdUseCase', () => {
  test.each([paymentId, `  ${paymentId.toUpperCase()}  `])(
    'devuelve el pago existente buscado por %j',
    async (id) => {
      const repository = new InMemoryPaymentRepository();
      const payment = buildPayment();
      await repository.save(payment);
      const useCase = new FindPaymentByIdUseCase(repository);

      await expect(useCase.execute(id)).resolves.toBe(payment);
    }
  );

  test('lanza NotFoundError si el pago no existe', async () => {
    const useCase = new FindPaymentByIdUseCase(new InMemoryPaymentRepository());

    await expect(useCase.execute(paymentId)).rejects.toThrow(
      new NotFoundError('Pago no encontrado')
    );
  });
});
