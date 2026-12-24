import { describe, expect, test } from 'vitest';
import { FindProductByIdUseCase } from '../../../../src/products/application/use-cases/find-product-by-id.use-case.ts';
import { InMemoryProductRepository } from '../../../../src/products/infrastructure/repositories/in-memory.product-repository.ts';
import { Product } from '../../../../src/products/domain/entities/product.entity.ts';
import { NotFoundError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const productId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';

describe('FindProductByIdUseCase', () => {
  test.each([productId, `  ${productId.toUpperCase()}  `])(
    'devuelve el producto existente buscado por %j',
    async (id) => {
      const repository = new InMemoryProductRepository();
      const product = Product.create({ id: productId, name: 'Teclado', amount: 49.9 });
      await repository.save(product);
      const useCase = new FindProductByIdUseCase(repository);

      await expect(useCase.execute(id)).resolves.toBe(product);
    }
  );

  test('lanza NotFoundError si el producto no existe', async () => {
    const useCase = new FindProductByIdUseCase(new InMemoryProductRepository());

    await expect(useCase.execute(productId)).rejects.toThrow(
      new NotFoundError('Producto no encontrado')
    );
  });
});
