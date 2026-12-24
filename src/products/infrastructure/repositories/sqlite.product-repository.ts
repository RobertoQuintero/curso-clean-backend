// Implementación del repositorio de productos con SQLite (better-sqlite3).
// Conserva los productos entre reinicios; sin ella, solo existiría el almacenamiento en memoria.
// Recibe la conexión ya abierta: quien compone la app decide el archivo y cuándo cerrarla.

import Database from 'better-sqlite3';
import { ConflictError } from '../../../shared/domain/errors/domain.errors.ts';
import { Product } from '../../domain/entities/product.entity.ts';
import type { ProductRepository } from '../../domain/repositories/product.repository.ts';

// SQLite no tiene tipo lista: las imágenes se guardan como un array JSON en texto.
interface ProductRow {
  id: string;
  name: string;
  amount: number;
  stock: number;
  description: string;
  category: string;
  images: string;
}

export class SqliteProductRepository implements ProductRepository {
  private readonly database: Database.Database;

  constructor(database: Database.Database) {
    this.database = database;
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        amount REAL NOT NULL,
        stock INTEGER NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        images TEXT NOT NULL
      )
    `);
  }

  async findById(id: string): Promise<Product | undefined> {
    const row = this.database
      .prepare<[string], ProductRow>('SELECT * FROM products WHERE id = ?')
      .get(id);

    return row ? this.toProduct(row) : undefined;
  }

  async findAll(): Promise<Product[]> {
    // rowid mantiene el orden de inserción, igual que el repositorio en memoria.
    const rows = this.database
      .prepare<[], ProductRow>('SELECT * FROM products ORDER BY rowid')
      .all();

    return rows.map((row) => this.toProduct(row));
  }

  async save(product: Product): Promise<void> {
    try {
      this.database
        .prepare(
          `INSERT INTO products (id, name, amount, stock, description, category, images)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          product.id,
          product.name,
          product.amount,
          product.stock,
          product.description,
          product.category,
          JSON.stringify(product.images)
        );
    } catch (error) {
      if (
        error instanceof Database.SqliteError &&
        error.code === 'SQLITE_CONSTRAINT_PRIMARYKEY'
      ) {
        throw new ConflictError('El producto ya está registrado');
      }
      throw error;
    }
  }

  private toProduct(row: ProductRow): Product {
    return Product.create({ ...row, images: JSON.parse(row.images) as string[] });
  }
}
