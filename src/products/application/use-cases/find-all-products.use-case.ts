// Caso de uso de aplicación: devuelve todos los productos registrados.
// Sin él, la presentación tendría que hablar directamente con el repositorio y saltarse la capa de aplicación.

import type { Product } from '../../domain/entities/product.entity.ts';
import type { ProductRepository } from '../../domain/repositories/product.repository.ts';

export class FindAllProductsUseCase {
  private readonly repository: ProductRepository;

  constructor(repository: ProductRepository) {
    this.repository = repository;
  }

  async execute(): Promise<Product[]> {
    return this.repository.findAll();
  }
}
