// Entidad del dominio Payment: reúne los datos y las reglas que mantienen válido e inmutable cada pago.
// Centraliza esas garantías; sin ella, cada consumidor tendría que repetirlas y podrían circular pagos inválidos.

// El constructor privado dirige la creación a create() en TypeScript.
// readonly protege en TypeScript; Object.freeze impide cambios en ejecución.

import { ValidationError } from '../../../shared/domain/errors/domain.errors.ts';

const paymentStatuses = ['pending', 'completed', 'failed', 'refunded'] as const;
export type PaymentStatus = (typeof paymentStatuses)[number];

// Formato UUID (versiones 1–8, variante RFC 4122/9562) en minúsculas.
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export interface createPaymentData {
  id: string;
  amount: number;
  reference: string;
  customerId: string;
  status?: PaymentStatus;
  createdAt: Date;
  updatedAt: Date;
}

export class Payment {
  readonly id: string;
  readonly amount: number;
  readonly reference: string;
  readonly status: PaymentStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly customerId: string;

  private constructor(payment: {
    id: string;
    amount: number;
    reference: string;
    status: PaymentStatus;
    createdAt: Date;
    updatedAt: Date;
    customerId: string;
  }) {
    const { id, amount, reference, status, createdAt, updatedAt, customerId } = payment;
    this.id = id;
    this.amount = amount;
    this.reference = reference;
    this.status = status;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
    this.customerId = customerId;

    Object.freeze(this);
  }

  static create(input: createPaymentData): Payment {
    const { id, amount, reference, customerId, status = 'pending', createdAt, updatedAt } = input;
    const cleanId = Payment.normalizeId(id);
    const cleanCustomerId = customerId?.trim().toLowerCase();
    const cleanReference = reference?.trim();

    if (!cleanId || !uuidPattern.test(cleanId))
      throw new ValidationError('El id debe ser un UUID válido.');

    if (!cleanCustomerId || !uuidPattern.test(cleanCustomerId))
      throw new ValidationError('El customerId debe ser un UUID válido.');

    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0)
      throw new ValidationError('El monto debe ser un número mayor que 0.');

    if (!cleanReference) throw new ValidationError('La referencia es obligatoria.');

    if (!paymentStatuses.includes(status))
      throw new ValidationError(`El estado ${status} no es válido.`);

    if (!Payment.isValidDate(createdAt) || !Payment.isValidDate(updatedAt))
      throw new ValidationError('Las fechas del pago no son válidas.');

    return new Payment({
      id: cleanId,
      amount,
      reference: cleanReference,
      status,
      createdAt,
      updatedAt,
      customerId: cleanCustomerId,
    });
  }

  static normalizeId(id: string) {
    return id?.trim().toLowerCase();
  }

  private static isValidDate(date: Date) {
    return date instanceof Date && !Number.isNaN(date.getTime());
  }
}
