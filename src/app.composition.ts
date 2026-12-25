// Composición raíz de la app: crea lo compartido (base de datos y servicios) y monta el router de cada módulo.
// Sin ella, cada módulo abriría su propia conexión y nadie los reuniría en una sola app.
// Las piezas internas de cada módulo se conectan en src/<modulo>/<modulo>.composition.ts.

import { join } from 'node:path';
import Database from 'better-sqlite3';
import { Router } from 'express';
import { createPaymentsModule } from './payments/payments.composition.ts';
import { createProductsModule } from './products/products.composition.ts';
import { createExpressApp } from './server/presentation/config/express.config.ts';
import { createPublicRouter } from './server/presentation/routes/public.routes.ts';
import { CryptoIdGenerator } from './shared/infrastructure/services/crypto.id-generator.ts';
import { SystemClock } from './shared/infrastructure/services/system.clock.ts';
import { createUsersModule } from './users/users.composition.ts';

export function createApp() {
  //! Base de datos
  // Ruta relativa a este archivo: no depende del directorio desde el que se inicie la app.
  const databasePath = join(import.meta.dirname, '../data/clean-database.db');
  const db = new Database(databasePath);
  db.pragma('journal_mode = WAL'); // Para permitir concurrencia de lectura y escritura

  //! Servicios
  const idGenerator = new CryptoIdGenerator();
  const clock = new SystemClock();

  //! Rutas de la app
  const router = Router();

  router.use('/', createPublicRouter());
  router.use('/users', createUsersModule(db, idGenerator));
  router.use('/payments', createPaymentsModule(db, idGenerator, clock));
  router.use('/products', createProductsModule(db, idGenerator));

  return createExpressApp(router);
}
