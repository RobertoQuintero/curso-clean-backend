// Controlador de creación de productos: traduce la entrada HTTP ya validada al caso de uso.
// Sin él, las rutas conocerían los detalles del caso de uso.

import type { CreateProductUseCase } from '../../application/use-cases/create-product.use-case.ts';
import type { CreateProductInput } from '../schemas/create-product.schema.ts';

export class CreateProductController {
  private readonly createProductUseCase: CreateProductUseCase;

  constructor(createProductUseCase: CreateProductUseCase) {
    this.createProductUseCase = createProductUseCase;
  }

  async handle(input: CreateProductInput) {
    return this.createProductUseCase.execute({
      name: input.name,
      amount: input.amount,
      stock: input.stock,
      description: input.description,
      category: input.category,
      images: input.images,
    });
  }
}
