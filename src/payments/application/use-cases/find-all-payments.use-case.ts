// Caso de uso de aplicación: devuelve todos los pagos registrados.
// Sin él, la presentación tendría que hablar directamente con el repositorio y saltarse la capa de aplicación.

import type { Payment } from '../../domain/entities/payment.entity.ts';
import type { PaymentRepository } from '../../domain/repositories/payment.repository.ts';

export class FindAllPaymentsUseCase {
  private readonly repository: PaymentRepository;

  constructor(repository: PaymentRepository) {
    this.repository = repository;
  }

  async execute(): Promise<Payment[]> {
    return this.repository.findAll();
  }
}
