// Implementación del repositorio de pagos con SQLite (better-sqlite3).
// Conserva los pagos entre reinicios; sin ella, solo existiría el almacenamiento en memoria.
// Recibe la conexión ya abierta: quien compone la app decide el archivo y cuándo cerrarla.

import Database from 'better-sqlite3';
import { ConflictError } from '../../../shared/domain/errors/domain.errors.ts';
import { Payment, type PaymentStatus } from '../../domain/entities/payment.entity.ts';
import type { PaymentRepository } from '../../domain/repositories/payment.repository.ts';

// SQLite no tiene tipo fecha: se guardan como texto ISO 8601 (UTC).
interface PaymentRow {
  id: string;
  amount: number;
  reference: string;
  status: PaymentStatus;
  customer_id: string;
  created_at: string;
  updated_at: string;
}

export class SqlitePaymentRepository implements PaymentRepository {
  private readonly database: Database.Database;

  constructor(database: Database.Database) {
    this.database = database;
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        amount REAL NOT NULL,
        reference TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL,
        customer_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
  }

  async findById(id: string): Promise<Payment | undefined> {
    const row = this.database
      .prepare<[string], PaymentRow>('SELECT * FROM payments WHERE id = ?')
      .get(id);

    return row ? this.toPayment(row) : undefined;
  }

  async findByReference(reference: string): Promise<Payment | undefined> {
    const row = this.database
      .prepare<[string], PaymentRow>('SELECT * FROM payments WHERE reference = ?')
      .get(reference);

    return row ? this.toPayment(row) : undefined;
  }

  async findAll(): Promise<Payment[]> {
    // rowid mantiene el orden de inserción, igual que el repositorio en memoria.
    const rows = this.database
      .prepare<[], PaymentRow>('SELECT * FROM payments ORDER BY rowid')
      .all();

    return rows.map((row) => this.toPayment(row));
  }

  async save(payment: Payment): Promise<void> {
    try {
      this.database
        .prepare(
          `INSERT INTO payments (id, amount, reference, status, customer_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          payment.id,
          payment.amount,
          payment.reference,
          payment.status,
          payment.customerId,
          payment.createdAt.toISOString(),
          payment.updatedAt.toISOString()
        );
    } catch (error) {
      if (error instanceof Database.SqliteError) {
        if (error.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
          throw new ConflictError('El pago ya está registrado');
        }
        // reference es la única columna UNIQUE además de la clave primaria.
        if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
          throw new ConflictError('La referencia ya está registrada');
        }
      }
      throw error;
    }
  }

  private toPayment(row: PaymentRow): Payment {
    return Payment.create({
      id: row.id,
      amount: row.amount,
      reference: row.reference,
      status: row.status,
      customerId: row.customer_id,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    });
  }
}
