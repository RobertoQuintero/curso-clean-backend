import { describe, expect, test } from 'vitest';
import { Payment, type createPaymentData } from '../../../../src/payments/domain/entities/payment.entity.ts';
import { ValidationError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const paymentId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const customerId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';
const fixedDate = new Date('2026-01-15T10:00:00.000Z');

function validData(overrides: Partial<createPaymentData> = {}): createPaymentData {
  return {
    id: paymentId,
    amount: 150.5,
    reference: 'REF-001',
    customerId,
    createdAt: fixedDate,
    updatedAt: fixedDate,
    ...overrides,
  };
}

describe('Payment', () => {
  test('crea un pago válido con todos sus datos', () => {
    const payment = Payment.create(validData());

    expect(payment).toBeInstanceOf(Payment);
    expect(payment.id).toBe(paymentId);
    expect(payment.amount).toBe(150.5);
    expect(payment.reference).toBe('REF-001');
    expect(payment.customerId).toBe(customerId);
    expect(payment.createdAt).toBe(fixedDate);
    expect(payment.updatedAt).toBe(fixedDate);
  });

  test('asigna el estado pending por defecto', () => {
    expect(Payment.create(validData()).status).toBe('pending');
  });

  test.each(['pending', 'completed', 'failed', 'refunded'] as const)(
    'acepta el estado %s',
    (status) => {
      expect(Payment.create(validData({ status })).status).toBe(status);
    }
  );

  test('normaliza el id, el customerId y la referencia', () => {
    const payment = Payment.create(
      validData({
        id: `  ${paymentId.toUpperCase()}  `,
        customerId: `  ${customerId.toUpperCase()}  `,
        reference: '   REF-001   ',
      })
    );

    expect(payment.id).toBe(paymentId);
    expect(payment.customerId).toBe(customerId);
    expect(payment.reference).toBe('REF-001');
  });

  test('es inmutable en ejecución', () => {
    const payment = Payment.create(validData());

    expect(Object.isFrozen(payment)).toBe(true);
    expect(() => {
      (payment as { amount: number }).amount = 999;
    }).toThrow(TypeError);
  });

  test.each(['', '   ', 'no-es-uuid'])('rechaza el id inválido %j', (id) => {
    expect(() => Payment.create(validData({ id }))).toThrow(
      new ValidationError('El id debe ser un UUID válido.')
    );
  });

  test.each(['', '   ', 'cliente-1'])('rechaza el customerId inválido %j', (value) => {
    expect(() => Payment.create(validData({ customerId: value }))).toThrow(
      new ValidationError('El customerId debe ser un UUID válido.')
    );
  });

  test.each([0, -10, Number.NaN, Number.POSITIVE_INFINITY])(
    'rechaza el monto inválido %s',
    (amount) => {
      expect(() => Payment.create(validData({ amount }))).toThrow(
        new ValidationError('El monto debe ser un número mayor que 0.')
      );
    }
  );

  test.each(['', '   '])('rechaza la referencia vacía %j', (reference) => {
    expect(() => Payment.create(validData({ reference }))).toThrow(
      new ValidationError('La referencia es obligatoria.')
    );
  });

  test('rechaza un estado no permitido', () => {
    expect(() =>
      Payment.create(validData({ status: 'cancelled' as unknown as 'pending' }))
    ).toThrow(new ValidationError('El estado cancelled no es válido.'));
  });

  test.each([
    [{ createdAt: new Date('fecha-inválida') }],
    [{ updatedAt: new Date('fecha-inválida') }],
  ])('rechaza fechas inválidas %#', (overrides) => {
    expect(() => Payment.create(validData(overrides))).toThrow(
      new ValidationError('Las fechas del pago no son válidas.')
    );
  });
});
