// Controlador de lectura de un pago por id: entrega el parámetro de la ruta al caso de uso.
// Sin él, las rutas dependerían directamente del caso de uso.

import type { FindPaymentByIdUseCase } from '../../application/use-cases/find-payment-by-id.use-case.ts';

export class FindPaymentByIdController {
  private readonly findPaymentByIdUseCase: FindPaymentByIdUseCase;

  constructor(findPaymentByIdUseCase: FindPaymentByIdUseCase) {
    this.findPaymentByIdUseCase = findPaymentByIdUseCase;
  }

  async handle(id: string) {
    return this.findPaymentByIdUseCase.execute(id);
  }
}
