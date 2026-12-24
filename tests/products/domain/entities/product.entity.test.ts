import { describe, expect, test } from 'vitest';
import { Product, type createProductData } from '../../../../src/products/domain/entities/product.entity.ts';
import { ValidationError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const productId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';

function validData(overrides: Partial<createProductData> = {}): createProductData {
  return {
    id: productId,
    name: 'Teclado',
    amount: 49.9,
    stock: 10,
    description: 'Teclado mecánico',
    category: 'Periféricos',
    images: ['https://example.com/teclado.png'],
    ...overrides,
  };
}

describe('Product', () => {
  test('crea un producto válido con todos sus datos', () => {
    const product = Product.create(validData());

    expect(product).toBeInstanceOf(Product);
    expect({ ...product }).toEqual(validData());
  });

  test('asigna valores por defecto a los campos opcionales', () => {
    const product = Product.create({ id: productId, name: 'Teclado', amount: 49.9 });

    expect(product.stock).toBe(0);
    expect(product.description).toBe('');
    expect(product.category).toBe('');
    expect(product.images).toEqual([]);
  });

  test('normaliza el id y los textos', () => {
    const product = Product.create(
      validData({
        id: `  ${productId.toUpperCase()}  `,
        name: '  Teclado  ',
        description: '  Teclado mecánico  ',
        category: '  Periféricos  ',
        images: ['  https://example.com/teclado.png  '],
      })
    );

    expect({ ...product }).toEqual(validData());
  });

  test('es inmutable en ejecución', () => {
    const product = Product.create(validData());

    expect(Object.isFrozen(product)).toBe(true);
    expect(() => {
      (product as { amount: number }).amount = 999;
    }).toThrow(TypeError);
  });

  test('protege la lista de imágenes de cambios externos', () => {
    const images = ['https://example.com/teclado.png'];
    const product = Product.create(validData({ images }));

    images.push('https://example.com/otra.png');

    expect(product.images).toEqual(['https://example.com/teclado.png']);
    expect(() => (product.images as string[]).push('https://example.com/otra.png')).toThrow(
      TypeError
    );
  });

  test.each(['', '   ', 'no-es-uuid'])('rechaza el id inválido %j', (id) => {
    expect(() => Product.create(validData({ id }))).toThrow(
      new ValidationError('El id debe ser un UUID válido.')
    );
  });

  test.each(['', '   '])('rechaza el nombre vacío %j', (name) => {
    expect(() => Product.create(validData({ name }))).toThrow(
      new ValidationError('El nombre es obligatorio.')
    );
  });

  test.each([0, -10, Number.NaN, Number.POSITIVE_INFINITY])(
    'rechaza el precio inválido %s',
    (amount) => {
      expect(() => Product.create(validData({ amount }))).toThrow(
        new ValidationError('El precio debe ser un número mayor que 0.')
      );
    }
  );

  test.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rechaza el stock inválido %s',
    (stock) => {
      expect(() => Product.create(validData({ stock }))).toThrow(
        new ValidationError('El stock debe ser un número entero mayor o igual que 0.')
      );
    }
  );

  test.each(['', '   ', 'teclado.png', 'ftp://example.com/a.png', 'https://', 'https://a.com/b c'])(
    'rechaza la imagen inválida %j',
    (image) => {
      expect(() =>
        Product.create(validData({ images: ['https://example.com/teclado.png', image] }))
      ).toThrow(new ValidationError('Cada imagen debe ser una URL http o https válida.'));
    }
  );
});
