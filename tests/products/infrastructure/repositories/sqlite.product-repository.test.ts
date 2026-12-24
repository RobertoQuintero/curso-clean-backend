import Database from 'better-sqlite3';
import { describe, expect, test } from 'vitest';
import { SqliteProductRepository } from '../../../../src/products/infrastructure/repositories/sqlite.product-repository.ts';
import { Product } from '../../../../src/products/domain/entities/product.entity.ts';
import { ConflictError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const firstId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const secondId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';

function buildProduct(id: string, name = 'Teclado'): Product {
  return Product.create({ id, name, amount: 49.9 });
}

describe('SqliteProductRepository', () => {
  test('no encuentra productos cuando está vacío', async () => {
    const repository = new SqliteProductRepository(new Database(':memory:'));

    await expect(repository.findById(firstId)).resolves.toBeUndefined();
    await expect(repository.findAll()).resolves.toEqual([]);
  });

  test('guarda un producto con todos sus datos y lo recupera como entidad', async () => {
    const repository = new SqliteProductRepository(new Database(':memory:'));
    const product = Product.create({
      id: firstId,
      name: 'Teclado',
      amount: 49.9,
      stock: 12,
      description: 'Teclado mecánico "compacto"',
      category: 'Periféricos',
      images: ['https://example.com/1.png', 'https://example.com/2.png?a=1,2'],
    });

    await repository.save(product);

    const found = await repository.findById(firstId);
    expect(found).toBeInstanceOf(Product);
    expect(found).toEqual(product);
  });

  test('guarda un producto solo con los datos obligatorios', async () => {
    const repository = new SqliteProductRepository(new Database(':memory:'));
    const product = buildProduct(firstId);

    await repository.save(product);

    await expect(repository.findById(firstId)).resolves.toEqual(product);
  });

  test('devuelve productos con el mismo nombre en el orden en que se guardaron', async () => {
    const repository = new SqliteProductRepository(new Database(':memory:'));
    const first = buildProduct(secondId);
    const second = buildProduct(firstId);

    await repository.save(first);
    await repository.save(second);

    await expect(repository.findAll()).resolves.toEqual([first, second]);
  });

  test('rechaza guardar un id ya registrado y conserva el original', async () => {
    const repository = new SqliteProductRepository(new Database(':memory:'));
    const original = buildProduct(firstId);
    await repository.save(original);

    await expect(repository.save(buildProduct(firstId, 'Ratón'))).rejects.toThrow(
      new ConflictError('El producto ya está registrado')
    );
    await expect(repository.findAll()).resolves.toEqual([original]);
  });

  test('conserva los productos al crear otro repositorio sobre la misma base', async () => {
    const database = new Database(':memory:');
    const product = buildProduct(firstId);
    await new SqliteProductRepository(database).save(product);

    const repository = new SqliteProductRepository(database);

    await expect(repository.findById(firstId)).resolves.toEqual(product);
  });

  test('cada base de datos mantiene su propio almacenamiento', async () => {
    const first = new SqliteProductRepository(new Database(':memory:'));
    const second = new SqliteProductRepository(new Database(':memory:'));

    await first.save(buildProduct(firstId));

    await expect(second.findById(firstId)).resolves.toBeUndefined();
  });
});
