// Implementación en memoria del repositorio de pagos (Map por id).
// Permite ejecutar la app y los tests sin base de datos; sin ella, el contrato PaymentRepository no tendría implementación real.

import { ConflictError } from '../../../shared/domain/errors/domain.errors.ts';
import type { Payment } from '../../domain/entities/payment.entity.ts';
import type { PaymentRepository } from '../../domain/repositories/payment.repository.ts';

export class InMemoryPaymentRepository implements PaymentRepository {
  private readonly payments = new Map<string, Payment>();

  async findById(id: string): Promise<Payment | undefined> {
    return this.payments.get(id);
  }

  async findByReference(reference: string): Promise<Payment | undefined> {
    for (const payment of this.payments.values()) {
      if (payment.reference === reference) return payment;
    }
    return undefined;
  }

  async findAll(): Promise<Payment[]> {
    return [...this.payments.values()];
  }

  async save(payment: Payment): Promise<void> {
    if (this.payments.has(payment.id)) {
      throw new ConflictError('El pago ya está registrado');
    }
    if (await this.findByReference(payment.reference)) {
      throw new ConflictError('La referencia ya está registrada');
    }
    this.payments.set(payment.id, payment);
  }
}
