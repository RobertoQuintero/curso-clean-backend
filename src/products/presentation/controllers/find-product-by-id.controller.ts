// Controlador de lectura de un producto por id: entrega el parámetro de la ruta al caso de uso.
// Sin él, las rutas dependerían directamente del caso de uso.

import type { FindProductByIdUseCase } from '../../application/use-cases/find-product-by-id.use-case.ts';

export class FindProductByIdController {
  private readonly findProductByIdUseCase: FindProductByIdUseCase;

  constructor(findProductByIdUseCase: FindProductByIdUseCase) {
    this.findProductByIdUseCase = findProductByIdUseCase;
  }

  async handle(id: string) {
    return this.findProductByIdUseCase.execute(id);
  }
}
