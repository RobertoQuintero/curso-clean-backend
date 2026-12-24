// Controlador del listado de productos: invoca el caso de uso que devuelve todos los productos.
// Sin él, las rutas dependerían directamente del caso de uso.

import type { FindAllProductsUseCase } from '../../application/use-cases/find-all-products.use-case.ts';

export class FindAllProductsController {
  private readonly findAllProductsUseCase: FindAllProductsUseCase;

  constructor(findAllProductsUseCase: FindAllProductsUseCase) {
    this.findAllProductsUseCase = findAllProductsUseCase;
  }

  async handle() {
    return this.findAllProductsUseCase.execute();
  }
}
