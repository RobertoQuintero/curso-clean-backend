// Implementación del generador de IDs con randomUUID de node:crypto (nativo de Node, sin dependencias de terceros).
// Sin ella, el contrato IdGenerator no tendría una forma real de producir UUID en ejecución.

import { randomUUID } from 'node:crypto';
import type { IdGenerator } from '../../domain/services/id-generator.service.ts';

export class CryptoIdGenerator implements IdGenerator {
  generate(): string {
    return randomUUID();
  }
}
