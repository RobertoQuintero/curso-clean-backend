import { describe, expect, test } from 'vitest';
import { FindAllProductsUseCase } from '../../../../src/products/application/use-cases/find-all-products.use-case.ts';
import { InMemoryProductRepository } from '../../../../src/products/infrastructure/repositories/in-memory.product-repository.ts';
import { Product } from '../../../../src/products/domain/entities/product.entity.ts';

describe('FindAllProductsUseCase', () => {
  test('devuelve una lista vacía si no hay productos', async () => {
    const useCase = new FindAllProductsUseCase(new InMemoryProductRepository());

    await expect(useCase.execute()).resolves.toEqual([]);
  });

  test('devuelve todos los productos registrados', async () => {
    const repository = new InMemoryProductRepository();
    const first = Product.create({
      id: '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c',
      name: 'Teclado',
      amount: 49.9,
    });
    const second = Product.create({
      id: '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d',
      name: 'Ratón',
      amount: 19.9,
    });
    await repository.save(first);
    await repository.save(second);
    const useCase = new FindAllProductsUseCase(repository);

    await expect(useCase.execute()).resolves.toEqual([first, second]);
  });
});
