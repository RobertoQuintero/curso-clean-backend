// Caso de uso de aplicación: coordina la creación del pago, la comprobación de referencia duplicada y el guardado.
// Hace reutilizable la creación sin conocer HTTP ni el almacenamiento concreto; sin él, esa secuencia se repartiría entre adaptadores.

import type { PaymentRepository } from '../../domain/repositories/payment.repository.ts';
import { Payment, type createPaymentData } from '../../domain/entities/payment.entity.ts';
import type { IdGenerator } from '../../../shared/domain/services/id-generator.service.ts';
import type { Clock } from '../../../shared/domain/services/clock.service.ts';
import { ConflictError } from '../../../shared/domain/errors/domain.errors.ts';

// El id, el estado y las fechas no los aporta quien llama: los decide el caso de uso.
export type CreatePaymentData = Omit<createPaymentData, 'id' | 'status' | 'createdAt' | 'updatedAt'>;

export class CreatePaymentUseCase {
  private readonly repository: PaymentRepository;
  private readonly idGenerator: IdGenerator;
  private readonly clock: Clock;

  constructor(repository: PaymentRepository, idGenerator: IdGenerator, clock: Clock) {
    this.repository = repository;
    this.idGenerator = idGenerator;
    this.clock = clock;
  }

  async execute(input: CreatePaymentData): Promise<Payment> {
    const now = this.clock.now();
    const payment = Payment.create({
      ...input,
      id: this.idGenerator.generate(),
      createdAt: now,
      updatedAt: now,
    });

    if (await this.repository.findByReference(payment.reference)) {
      throw new ConflictError('La referencia ya está registrada');
    }

    await this.repository.save(payment);
    return payment;
  }
}
