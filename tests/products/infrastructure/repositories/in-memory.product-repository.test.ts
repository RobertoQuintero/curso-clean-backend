import { describe, expect, test } from 'vitest';
import { InMemoryProductRepository } from '../../../../src/products/infrastructure/repositories/in-memory.product-repository.ts';
import { Product } from '../../../../src/products/domain/entities/product.entity.ts';
import { ConflictError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const firstId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const secondId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';

function buildProduct(id: string, name = 'Teclado'): Product {
  return Product.create({ id, name, amount: 49.9 });
}

describe('InMemoryProductRepository', () => {
  test('no encuentra productos cuando está vacío', async () => {
    const repository = new InMemoryProductRepository();

    await expect(repository.findById(firstId)).resolves.toBeUndefined();
    await expect(repository.findAll()).resolves.toEqual([]);
  });

  test('guarda productos con el mismo nombre y los encuentra por id y en el listado', async () => {
    const repository = new InMemoryProductRepository();
    const first = buildProduct(firstId);
    const second = buildProduct(secondId);

    await repository.save(first);
    await repository.save(second);

    await expect(repository.findById(firstId)).resolves.toBe(first);
    await expect(repository.findById(secondId)).resolves.toBe(second);
    await expect(repository.findAll()).resolves.toEqual([first, second]);
  });

  test('rechaza guardar un id ya registrado y conserva el original', async () => {
    const repository = new InMemoryProductRepository();
    const original = buildProduct(firstId);
    await repository.save(original);

    await expect(repository.save(buildProduct(firstId, 'Ratón'))).rejects.toThrow(
      new ConflictError('El producto ya está registrado')
    );
    await expect(repository.findById(firstId)).resolves.toBe(original);
  });

  test('cada instancia mantiene su propio almacenamiento', async () => {
    const first = new InMemoryProductRepository();
    const second = new InMemoryProductRepository();

    await first.save(buildProduct(firstId));

    await expect(second.findById(firstId)).resolves.toBeUndefined();
  });
});
