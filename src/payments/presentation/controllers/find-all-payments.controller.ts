// Controlador del listado de pagos: invoca el caso de uso que devuelve todos los pagos.
// Sin él, las rutas dependerían directamente del caso de uso.

import type { FindAllPaymentsUseCase } from '../../application/use-cases/find-all-payments.use-case.ts';

export class FindAllPaymentsController {
  private readonly findAllPaymentsUseCase: FindAllPaymentsUseCase;

  constructor(findAllPaymentsUseCase: FindAllPaymentsUseCase) {
    this.findAllPaymentsUseCase = findAllPaymentsUseCase;
  }

  async handle() {
    return this.findAllPaymentsUseCase.execute();
  }
}
