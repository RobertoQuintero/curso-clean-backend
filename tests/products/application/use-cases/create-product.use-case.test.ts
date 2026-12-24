import { describe, expect, test } from 'vitest';
import { CreateProductUseCase } from '../../../../src/products/application/use-cases/create-product.use-case.ts';
import { Product } from '../../../../src/products/domain/entities/product.entity.ts';
import type { ProductRepository } from '../../../../src/products/domain/repositories/product.repository.ts';
import type { IdGenerator } from '../../../../src/shared/domain/services/id-generator.service.ts';
import { ValidationError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const fixedId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const existingId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';

// Doble de prueba que implementa el contrato del dominio y devuelve siempre el mismo id.
class FixedIdGenerator implements IdGenerator {
  private readonly id: string;

  constructor(id: string = fixedId) {
    this.id = id;
  }

  generate(): string {
    return this.id;
  }
}

// Doble de prueba que implementa el contrato del dominio y registra las llamadas a save.
class SpyProductRepository implements ProductRepository {
  readonly saved: Product[] = [];
  private readonly existing: Product | undefined;

  constructor(existing?: Product) {
    this.existing = existing;
  }

  async findById(id: string): Promise<Product | undefined> {
    return this.existing?.id === id ? this.existing : undefined;
  }

  async findAll(): Promise<Product[]> {
    return this.existing ? [this.existing] : [];
  }

  async save(product: Product): Promise<void> {
    this.saved.push(product);
  }
}

const validInput = {
  name: 'Teclado',
  amount: 49.9,
  stock: 10,
  description: 'Teclado mecánico',
  category: 'Periféricos',
  images: ['https://example.com/teclado.png'],
};

describe('CreateProductUseCase', () => {
  test('crea el producto con el id del generador y guarda exactamente el que devuelve', async () => {
    const repository = new SpyProductRepository();
    const useCase = new CreateProductUseCase(repository, new FixedIdGenerator());

    const product = await useCase.execute(validInput);

    expect(product).toBeInstanceOf(Product);
    expect({ ...product }).toEqual({ ...validInput, id: fixedId });
    expect(repository.saved).toHaveLength(1);
    expect(repository.saved[0]).toBe(product);
  });

  test('permite crear un producto con un nombre ya registrado', async () => {
    const repository = new SpyProductRepository(Product.create({ ...validInput, id: existingId }));
    const useCase = new CreateProductUseCase(repository, new FixedIdGenerator());

    const product = await useCase.execute(validInput);

    expect(repository.saved).toEqual([product]);
  });

  test.each([
    [{ name: '   ' }, 'El nombre es obligatorio.'],
    [{ amount: 0 }, 'El precio debe ser un número mayor que 0.'],
    [{ stock: -1 }, 'El stock debe ser un número entero mayor o igual que 0.'],
    [{ images: ['teclado.png'] }, 'Cada imagen debe ser una URL http o https válida.'],
  ])('propaga el error de validación y no guarda nada %#', async (overrides, message) => {
    const repository = new SpyProductRepository();
    const useCase = new CreateProductUseCase(repository, new FixedIdGenerator());

    await expect(useCase.execute({ ...validInput, ...overrides })).rejects.toThrow(
      new ValidationError(message)
    );
    expect(repository.saved).toHaveLength(0);
  });

  test('rechaza un id inválido del generador y no guarda nada', async () => {
    const repository = new SpyProductRepository();
    const useCase = new CreateProductUseCase(repository, new FixedIdGenerator('no-es-uuid'));

    await expect(useCase.execute(validInput)).rejects.toThrow(
      new ValidationError('El id debe ser un UUID válido.')
    );
    expect(repository.saved).toHaveLength(0);
  });
});
