// Entidad del dominio Product: reúne los datos y las reglas que mantienen válido e inmutable cada producto.
// Centraliza esas garantías; sin ella, cada consumidor tendría que repetirlas y podrían circular productos inválidos.

// El constructor privado dirige la creación a create() en TypeScript.
// readonly protege en TypeScript; Object.freeze impide cambios en ejecución.

import { ValidationError } from '../../../shared/domain/errors/domain.errors.ts';

// Formato UUID (versiones 1–8, variante RFC 4122/9562) en minúsculas.
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// URL absoluta http o https, sin espacios.
const imageUrlPattern = /^https?:\/\/[^\s/?#]+\S*$/i;

export interface createProductData {
  id: string;
  name: string;
  amount: number; // precio
  stock?: number; // unidades disponibles
  description?: string;
  category?: string;
  images?: readonly string[];
}

export class Product {
  readonly id: string;
  readonly name: string;
  readonly amount: number;
  readonly stock: number;
  readonly description: string;
  readonly category: string;
  readonly images: readonly string[];

  private constructor(product: {
    id: string;
    name: string;
    amount: number;
    stock: number;
    description: string;
    category: string;
    images: readonly string[];
  }) {
    const { id, name, amount, stock, description, category, images } = product;
    this.id = id;
    this.name = name;
    this.amount = amount;
    this.stock = stock;
    this.description = description;
    this.category = category;
    // Copia congelada: Object.freeze(this) no protege el contenido del array.
    this.images = Object.freeze([...images]);

    Object.freeze(this);
  }

  static create(input: createProductData): Product {
    const { id, name, amount, stock = 0, description = '', category = '', images = [] } = input;
    const cleanId = Product.normalizeId(id);
    const cleanName = name?.trim();
    const cleanImages = images.map((image) => image.trim());

    if (!cleanId || !uuidPattern.test(cleanId))
      throw new ValidationError('El id debe ser un UUID válido.');

    if (!cleanName) throw new ValidationError('El nombre es obligatorio.');

    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0)
      throw new ValidationError('El precio debe ser un número mayor que 0.');

    if (!Number.isInteger(stock) || stock < 0)
      throw new ValidationError('El stock debe ser un número entero mayor o igual que 0.');

    if (!cleanImages.every((image) => imageUrlPattern.test(image)))
      throw new ValidationError('Cada imagen debe ser una URL http o https válida.');

    return new Product({
      id: cleanId,
      name: cleanName,
      amount,
      stock,
      description: description.trim(),
      category: category.trim(),
      images: cleanImages,
    });
  }

  // Pública para que los casos de uso busquen con el mismo formato que se guarda.
  static normalizeId(id: string) {
    return id?.trim().toLowerCase();
  }
}
