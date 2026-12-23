// Controlador de creación de pagos: traduce la entrada HTTP ya validada al caso de uso.
// Sin él, las rutas conocerían los detalles del caso de uso.

import type { CreatePaymentUseCase } from '../../application/use-cases/create-payment.use-case.ts';
import type { CreatePaymentInput } from '../schemas/create-payment.schema.ts';

export class CreatePaymentController {
  private readonly createPaymentUseCase: CreatePaymentUseCase;

  constructor(createPaymentUseCase: CreatePaymentUseCase) {
    this.createPaymentUseCase = createPaymentUseCase;
  }

  async handle(input: CreatePaymentInput) {
    return this.createPaymentUseCase.execute({
      amount: input.amount,
      reference: input.reference,
      customerId: input.customerId,
    });
  }
}
