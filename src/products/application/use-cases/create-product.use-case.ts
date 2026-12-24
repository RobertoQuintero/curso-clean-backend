// Caso de uso de aplicación: coordina la creación del producto, la asignación de su id y el guardado.
// Hace reutilizable la creación sin conocer HTTP ni el almacenamiento concreto; sin él, esa secuencia se repartiría entre adaptadores.

import type { ProductRepository } from '../../domain/repositories/product.repository.ts';
import { Product, type createProductData } from '../../domain/entities/product.entity.ts';
import type { IdGenerator } from '../../../shared/domain/services/id-generator.service.ts';

// El id no lo aporta quien llama: lo decide el caso de uso.
export type CreateProductData = Omit<createProductData, 'id'>;

export class CreateProductUseCase {
  private readonly repository: ProductRepository;
  private readonly idGenerator: IdGenerator;

  constructor(repository: ProductRepository, idGenerator: IdGenerator) {
    this.repository = repository;
    this.idGenerator = idGenerator;
  }

  async execute(input: CreateProductData): Promise<Product> {
    const product = Product.create({
      ...input,
      id: this.idGenerator.generate(),
    });

    await this.repository.save(product);
    return product;
  }
}
